import { prisma } from '@/app/lib/server/prisma';
import { authed, toId } from '@/app/lib/server/api';
import { requireTeamPermission } from '@/app/lib/server/access';
import { ROLE } from '@/app/lib/roles';

// POST /api/teams/[id]/roles/reset — ekibe özel rolleri siler, sahiplerini "Üye" yapar
export const POST = authed<{ id: string }>(async (_request, { session, params }) => {
  const teamId = toId(params.id, 'ekip ID');
  await requireTeamPermission(session.userId, teamId, 'member.role_change');

  const customRoleIds = (await prisma.role.findMany({ where: { team_id: teamId }, select: { id: true } })).map((r) => r.id);
  if (customRoleIds.length > 0) {
    await prisma.$transaction([
      prisma.teamMember.updateMany({ where: { role_id: { in: customRoleIds } }, data: { role_id: ROLE.MEMBER } }),
      prisma.projectMember.updateMany({ where: { role_id: { in: customRoleIds } }, data: { role_id: ROLE.MEMBER } }),
      prisma.invitation.deleteMany({ where: { role_id: { in: customRoleIds } } }),
      prisma.role.deleteMany({ where: { id: { in: customRoleIds } } }),
    ]);
  }
  return { success: true, removed: customRoleIds.length };
});
