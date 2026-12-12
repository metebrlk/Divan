import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, conflict, notFound, readJson, toId } from '@/app/lib/server/api';
import { requireTeamPermission } from '@/app/lib/server/access';
import { assertInvitableRole, inviteExpiry, newInviteToken } from '@/app/lib/server/invitations';
import { notify } from '@/app/lib/server/notify';

// POST /api/teams/[id]/invitations — kayıtlı bir kullanıcıyı uygulama içinden davet et
export const POST = authed<{ id: string }>(async (request, { session, params }) => {
  const teamId = toId(params.id, 'ekip ID');
  const actor = await requireTeamPermission(session.userId, teamId, 'member.invite');
  const body = await readJson(request);
  const invitedUserId = toId(body.invitedUserId, 'kullanıcı');
  const roleId = toId(body.roleId, 'rol');
  if (invitedUserId === session.userId) throw badRequest('Kendinizi davet edemezsiniz.');

  await assertInvitableRole(actor, roleId, teamId);

  const [team, invitee] = await Promise.all([
    prisma.team.findUniqueOrThrow({ where: { id: teamId } }),
    prisma.user.findFirst({ where: { id: invitedUserId, deleted_at: null } }),
  ]);
  if (!invitee) throw notFound('Kullanıcı bulunamadı');

  const [member, pending] = await Promise.all([
    prisma.teamMember.findUnique({ where: { team_id_user_id: { team_id: teamId, user_id: invitedUserId } } }),
    prisma.invitation.findFirst({
      where: { team_id: teamId, invited_user_id: invitedUserId, status: 'pending', expires_at: { gt: new Date() } },
    }),
  ]);
  if (member) throw conflict('Bu kullanıcı zaten ekipte.');
  if (pending) throw conflict('Bu kullanıcının bekleyen bir daveti var.');

  const invitation = await prisma.invitation.create({
    data: {
      team_id: teamId,
      invited_user_id: invitedUserId,
      invited_email: invitee.email,
      invited_by: session.userId,
      role_id: roleId,
      token: newInviteToken(),
      expires_at: inviteExpiry(),
    },
    select: { id: true, team_id: true, role_id: true, status: true, expires_at: true },
  });

  await notify([invitedUserId], {
    content: `${session.name}, sizi "${team.name}" ekibine davet etti.`,
    type: 'team_invite',
    entityType: 'invitation',
    entityId: invitation.id,
  });

  return Response.json({ success: true, invitation }, { status: 201 });
});
