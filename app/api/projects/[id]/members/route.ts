import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, forbidden, readJson, toId } from '@/app/lib/server/api';
import { getProjectAccess, requireProjectAccess, requireProjectPermission } from '@/app/lib/server/access';
import { eligibleUserIds, projectTeamIds } from '@/app/lib/server/projects';
import { assertRoleUsableInTeam } from '@/app/lib/server/team-roles';
import { notify } from '@/app/lib/server/notify';
import { canAssignRole, canManageRole, ROLE } from '@/app/lib/roles';

type Params = { id: string };

// GET /api/projects/[id]/members — projedeki ekiplerin üyeleri ve her birinin projedeki etkin rolü
export const GET = authed<Params>(async (_request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectAccess(session.userId, projectId);

  const teamIds = await projectTeamIds(projectId);
  const teamMembers = await prisma.teamMember.findMany({
    where: { team_id: { in: teamIds } },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { joined_at: 'asc' },
  });

  const seen = new Set<number>();
  const result = [];
  for (const tm of teamMembers) {
    if (seen.has(tm.user_id)) continue;
    seen.add(tm.user_id);
    const access = await getProjectAccess(tm.user_id, projectId);
    result.push({
      user: tm.user,
      team_id: tm.team_id,
      team_role_id: tm.role_id,
      project_role_id: access?.roleId ?? ROLE.RESTRICTED,
      project_role_name: access?.roleName ?? 'Erişimi yok',
      permissions: access ? Array.from(access.permissions) : [],
    });
  }
  return result;
});

// POST /api/projects/[id]/members — bir kullanıcının projedeki rolünü ayarla
// Kısıtlı (5) seçilirse doğrudan proje üyeliği kaldırılır.
export const POST = authed<Params>(async (request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  const actor = await requireProjectPermission(session.userId, projectId, 'member.role_change');
  const body = await readJson(request);
  const userId = toId(body.user_id, 'kullanıcı');
  const roleId = toId(body.role_id, 'rol');

  if (userId === session.userId) throw badRequest('Kendi rolünüzü değiştiremezsiniz.');
  if (!(await eligibleUserIds(projectId)).has(userId)) throw badRequest('Kullanıcı projedeki ekiplerin üyesi değil.');

  const current = await getProjectAccess(userId, projectId);
  if (current && !canManageRole(actor.roleId, current.roleId)) throw forbidden('Bu kişinin rolünü değiştiremezsiniz.');
  const role = await assertRoleUsableInTeam(roleId, actor.teamId);
  if (!canAssignRole(actor.roleId, roleId)) throw forbidden('Bu rolü atama yetkiniz yok.');

  if (roleId === ROLE.RESTRICTED) {
    await prisma.projectMember.deleteMany({ where: { project_id: projectId, user_id: userId } });
  } else {
    await prisma.projectMember.upsert({
      where: { project_id_user_id: { project_id: projectId, user_id: userId } },
      create: { project_id: projectId, user_id: userId, role_id: roleId },
      update: { role_id: roleId },
    });
  }

  const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true } });
  await notify([userId], {
    content: `${session.name}, "${project.name}" projesindeki rolünüzü "${role.name}" olarak değiştirdi.`,
    type: 'project_assigned',
    entityType: 'project',
    entityId: projectId,
  });
  return { success: true };
});

// DELETE /api/projects/[id]/members?target_user_id=X — kişinin doğrudan proje üyeliğini kaldır
export const DELETE = authed<Params>(async (request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  const targetUserId = toId(new URL(request.url).searchParams.get('target_user_id'), 'kullanıcı');
  const actor = await requireProjectPermission(session.userId, projectId, 'member.remove');
  const target = await getProjectAccess(targetUserId, projectId);
  if (target && !canManageRole(actor.roleId, target.roleId)) throw forbidden('Bu kişiyi projeden çıkaramazsınız.');

  await prisma.$transaction([
    prisma.projectMember.deleteMany({ where: { project_id: projectId, user_id: targetUserId } }),
    prisma.taskAssignee.deleteMany({ where: { user_id: targetUserId, task: { project_id: projectId } } }),
  ]);
  return { success: true };
});
