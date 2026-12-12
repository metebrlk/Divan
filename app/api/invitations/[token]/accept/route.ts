import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, notFound } from '@/app/lib/server/api';
import { joinFromInvitation } from '@/app/lib/server/invitations';

// POST /api/invitations/[token]/accept — davet bağlantısıyla ekibe katıl
export const POST = authed<{ token: string }>(async (_request, { session, params }) => {
  const invitation = await prisma.invitation.findUnique({ where: { token: params.token } });
  // Kişiye özel (uygulama içi) davetler bağlantıyla kullanılamaz
  if (!invitation || invitation.invited_user_id !== null) throw notFound('Davet bulunamadı');

  if (invitation.status !== 'pending' || invitation.uses >= invitation.max_uses) {
    throw badRequest('Bu davet bağlantısının kullanım sınırı dolmuş.');
  }
  if (invitation.expires_at < new Date()) {
    await prisma.invitation.update({ where: { id: invitation.id }, data: { status: 'expired' } });
    throw badRequest('Bu davet bağlantısının süresi dolmuş.');
  }

  // Zaten üye olan biri bağlantıyı açarsa kullanım hakkı harcanmaz
  const [teamMember, projectMember] = await Promise.all([
    prisma.teamMember.findUnique({ where: { team_id_user_id: { team_id: invitation.team_id, user_id: session.userId } } }),
    invitation.project_id
      ? prisma.projectMember.findUnique({
          where: { project_id_user_id: { project_id: invitation.project_id, user_id: session.userId } },
        })
      : Promise.resolve(true),
  ]);
  if (teamMember && projectMember) {
    return { success: true, teamId: invitation.team_id, projectId: invitation.project_id, alreadyMember: true };
  }

  // Kullanım sayısını yarışa dayanıklı biçimde artır: yalnızca hâlâ sınırın altındaysa
  const claimed = await prisma.invitation.updateMany({
    where: { id: invitation.id, status: 'pending', uses: { lt: invitation.max_uses } },
    data: { uses: { increment: 1 } },
  });
  if (claimed.count === 0) throw badRequest('Bu davet bağlantısının kullanım sınırı dolmuş.');
  if (invitation.uses + 1 >= invitation.max_uses) {
    await prisma.invitation.update({ where: { id: invitation.id }, data: { status: 'accepted' } });
  }

  return { success: true, ...(await joinFromInvitation(invitation, { id: session.userId, name: session.name })) };
});
