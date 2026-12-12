import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, forbidden, notFound, readJson, toId } from '@/app/lib/server/api';
import { requireTeamMember, requireTeamPermission } from '@/app/lib/server/access';
import { notify, teamAdminIds } from '@/app/lib/server/notify';
import { assertRoleUsableInTeam } from '@/app/lib/server/team-roles';
import { canAssignRole, canManageRole, ROLE } from '@/app/lib/roles';

type Params = { id: string };

// PUT /api/teams/[id]/members — üyenin ekip rolünü değiştir
export const PUT = authed<Params>(async (request, { session, params }) => {
  const teamId = toId(params.id, 'ekip ID');
  const actor = await requireTeamPermission(session.userId, teamId, 'member.role_change');
  const body = await readJson(request);
  const targetUserId = toId(body.target_user_id, 'kullanıcı');
  const newRoleId = toId(body.new_role_id, 'rol');

  if (targetUserId === session.userId) throw badRequest('Kendi rolünüzü değiştiremezsiniz.');
  const target = await prisma.teamMember.findUnique({
    where: { team_id_user_id: { team_id: teamId, user_id: targetUserId } },
  });
  if (!target) throw notFound('Kullanıcı ekipte bulunamadı');
  if (!canManageRole(actor.roleId, target.role_id)) throw forbidden('Bu kişinin rolünü değiştiremezsiniz.');
  const role = await assertRoleUsableInTeam(newRoleId, teamId);
  if (!canAssignRole(actor.roleId, newRoleId)) throw forbidden('Bu rolü atama yetkiniz yok.');

  const updated = await prisma.teamMember.update({
    where: { team_id_user_id: { team_id: teamId, user_id: targetUserId } },
    data: { role_id: newRoleId },
  });

  const team = await prisma.team.findUniqueOrThrow({ where: { id: teamId }, select: { name: true } });
  await notify([targetUserId], {
    content: `${session.name}, "${team.name}" ekibindeki rolünüzü "${role.name}" olarak değiştirdi.`,
    type: 'team_assigned',
    entityType: 'team',
    entityId: teamId,
  });
  return { success: true, member: updated };
});

// DELETE /api/teams/[id]/members?target_user_id=X — üyeyi çıkar ya da ekipten ayrıl
export const DELETE = authed<Params>(async (request, { session, params }) => {
  const teamId = toId(params.id, 'ekip ID');
  const targetUserId = toId(new URL(request.url).searchParams.get('target_user_id'), 'kullanıcı');
  const leaving = targetUserId === session.userId;

  const actor = await requireTeamMember(session.userId, teamId);
  const target = await prisma.teamMember.findUnique({
    where: { team_id_user_id: { team_id: teamId, user_id: targetUserId } },
  });
  if (!target) throw notFound('Kullanıcı ekipte bulunamadı');

  if (leaving) {
    if (target.role_id === ROLE.ADMIN) {
      const adminCount = await prisma.teamMember.count({ where: { team_id: teamId, role_id: ROLE.ADMIN } });
      if (adminCount <= 1) throw badRequest('Ekibin tek yöneticisi olduğunuz için ayrılamazsınız. Önce başka birini yönetici yapın.');
    }
  } else {
    if (!actor.permissions.has('member.remove')) throw forbidden();
    if (!canManageRole(actor.roleId, target.role_id)) throw forbidden('Bu kişiyi ekipten çıkaramazsınız.');
  }

  // Kişi ekibin projelerinden, görev atamalarından ve proje toplantılarından da çıkarılır
  await prisma.$transaction([
    prisma.projectMember.deleteMany({ where: { user_id: targetUserId, project: { team_id: teamId } } }),
    prisma.taskAssignee.deleteMany({ where: { user_id: targetUserId, task: { project: { team_id: teamId } } } }),
    prisma.meetingParticipant.deleteMany({ where: { user_id: targetUserId, meeting: { project: { team_id: teamId } } } }),
    prisma.teamMember.delete({ where: { team_id_user_id: { team_id: teamId, user_id: targetUserId } } }),
  ]);

  const [team, user] = await Promise.all([
    prisma.team.findUniqueOrThrow({ where: { id: teamId }, select: { name: true } }),
    prisma.user.findUniqueOrThrow({ where: { id: targetUserId }, select: { name: true } }),
  ]);
  await notify(
    await teamAdminIds(teamId),
    {
      content: `${user.name}, "${team.name}" ekibinden ${leaving ? 'ayrıldı' : 'çıkarıldı'}.`,
      type: 'team_member_left',
      entityType: 'team',
      entityId: teamId,
    },
    session.userId,
  );
  if (!leaving) {
    await notify([targetUserId], {
      content: `"${team.name}" ekibinden çıkarıldınız.`,
      type: 'team_member_left',
      entityType: 'team',
      entityId: teamId,
    });
  }
  return { success: true };
});
