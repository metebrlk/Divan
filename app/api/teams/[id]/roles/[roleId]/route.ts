import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, conflict, forbidden, notFound, readJson, requiredText, toId } from '@/app/lib/server/api';
import { requireTeamPermission } from '@/app/lib/server/access';
import { parsePermissionKeys, permissionIds, roleWithPermissionKeys, serializeRole } from '@/app/lib/server/team-roles';
import { ROLE } from '@/app/lib/roles';

type Params = { id: string; roleId: string };

async function loadCustomRole(teamId: number, roleId: number) {
  const role = await prisma.role.findFirst({ where: { id: roleId, team_id: teamId } });
  if (!role) throw notFound('Rol bulunamadı (sistem rolleri düzenlenemez)');
  return role;
}

// PUT /api/teams/[id]/roles/[roleId] — özel rolün adını / yetkilerini güncelle
export const PUT = authed<Params>(async (request, { session, params }) => {
  const teamId = toId(params.id, 'ekip ID');
  const roleId = toId(params.roleId, 'rol ID');
  const actor = await requireTeamPermission(session.userId, teamId, 'member.role_change');
  await loadCustomRole(teamId, roleId);

  const body = await readJson(request);
  const name = requiredText(body.name, 'Rol adı', 40);
  const keys = parsePermissionKeys(body.permissions);
  if (actor.roleId !== ROLE.ADMIN && keys.some((k) => !actor.permissions.has(k))) {
    throw forbidden('Sahip olmadığınız yetkileri bir role veremezsiniz.');
  }
  const duplicate = await prisma.role.findFirst({
    where: { id: { not: roleId }, name: { equals: name, mode: 'insensitive' }, OR: [{ team_id: null }, { team_id: teamId }] },
  });
  if (duplicate) throw conflict('Bu isimde bir rol zaten var.');

  const role = await prisma.role.update({
    where: { id: roleId },
    data: {
      name,
      role_permissions: {
        deleteMany: {},
        create: (await permissionIds(keys)).map((permission_id) => ({ permission_id })),
      },
    },
    ...roleWithPermissionKeys,
  });
  return serializeRole(role);
});

// DELETE /api/teams/[id]/roles/[roleId] — kullanılmayan özel rolü sil
export const DELETE = authed<Params>(async (_request, { session, params }) => {
  const teamId = toId(params.id, 'ekip ID');
  const roleId = toId(params.roleId, 'rol ID');
  await requireTeamPermission(session.userId, teamId, 'member.role_change');
  await loadCustomRole(teamId, roleId);

  const [teamUsers, projectUsers] = await Promise.all([
    prisma.teamMember.count({ where: { role_id: roleId } }),
    prisma.projectMember.count({ where: { role_id: roleId } }),
  ]);
  if (teamUsers + projectUsers > 0) {
    throw badRequest('Bu role atanmış kullanıcılar var. Önce onların rolünü değiştirin.');
  }
  await prisma.$transaction([
    prisma.invitation.deleteMany({ where: { role_id: roleId } }),
    prisma.role.delete({ where: { id: roleId } }),
  ]);
  return { success: true };
});
