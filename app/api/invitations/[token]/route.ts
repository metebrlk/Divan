import { prisma } from '@/app/lib/server/prisma';
import { authed, notFound } from '@/app/lib/server/api';

// GET /api/invitations/[token] — davet önizlemesi (ekip, proje, rol, geçerlilik)
export const GET = authed<{ token: string }>(async (_request, { params }) => {
  const invitation = await prisma.invitation.findUnique({
    where: { token: params.token },
    select: {
      status: true,
      uses: true,
      max_uses: true,
      expires_at: true,
      invited_user_id: true,
      team: { select: { id: true, name: true, deleted_at: true } },
      project: { select: { id: true, name: true } },
      role: { select: { name: true } },
      inviter: { select: { name: true } },
    },
  });
  if (!invitation || invitation.team.deleted_at) throw notFound('Davet bulunamadı');
  const valid =
    invitation.invited_user_id === null &&
    invitation.status === 'pending' &&
    invitation.uses < invitation.max_uses &&
    invitation.expires_at > new Date();
  return {
    valid,
    team: { id: invitation.team.id, name: invitation.team.name },
    project: invitation.project,
    role: invitation.role.name,
    inviter: invitation.inviter.name,
    expires_at: invitation.expires_at,
  };
});
