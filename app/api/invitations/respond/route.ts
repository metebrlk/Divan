import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, notFound, oneOf, optionalId, readJson, toId } from '@/app/lib/server/api';
import { joinFromInvitation } from '@/app/lib/server/invitations';

// POST /api/invitations/respond — uygulama içi daveti kabul et / reddet
export const POST = authed(async (request, { session }) => {
  const body = await readJson(request);
  const invitationId = toId(body.invitationId, 'davet');
  const notifId = optionalId(body.notifId, 'bildirim');
  const action = oneOf(body.action, ['accept', 'reject'] as const, 'işlem');

  const invitation = await prisma.invitation.findFirst({
    where: { id: invitationId, invited_user_id: session.userId },
  });
  if (!invitation) throw notFound('Davet bulunamadı');
  if (invitation.status !== 'pending') throw badRequest('Bu davet zaten yanıtlanmış.');
  if (invitation.expires_at < new Date()) {
    await prisma.invitation.update({ where: { id: invitation.id }, data: { status: 'expired' } });
    throw badRequest('Bu davetin süresi dolmuş.');
  }

  let result = null;
  if (action === 'accept') {
    result = await joinFromInvitation(invitation, { id: session.userId, name: session.name });
  }
  await prisma.invitation.update({
    where: { id: invitation.id },
    data: { status: action === 'accept' ? 'accepted' : 'rejected', uses: { increment: action === 'accept' ? 1 : 0 } },
  });
  if (notifId) {
    await prisma.notification.updateMany({ where: { id: notifId, user_id: session.userId }, data: { is_read: true } });
  }
  return { success: true, teamId: result?.teamId ?? invitation.team_id };
});
