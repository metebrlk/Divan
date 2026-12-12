import { prisma } from '@/app/lib/server/prisma';
import { authed, notFound, toId } from '@/app/lib/server/api';

// GET /api/users/[userId] — profil; yalnızca ortak ekipte olunan ya da yazışılan kişiler görülebilir
export const GET = authed<{ userId: string }>(async (_request, { session, params }) => {
  const targetId = toId(params.userId, 'kullanıcı ID');
  const uid = session.userId;

  const user = await prisma.user.findFirst({
    where: { id: targetId, deleted_at: null },
    select: { id: true, name: true, email: true, bio: true, created_at: true },
  });
  if (!user) throw notFound('Kullanıcı bulunamadı');

  const mutual = await prisma.teamMember.findMany({
    where: { user_id: targetId, team: { deleted_at: null, members: { some: { user_id: uid } } } },
    select: { team: { select: { id: true, name: true } }, role: { select: { name: true } } },
  });
  const talked = await prisma.conversation.count({
    where: { AND: [{ participants: { some: { user_id: uid } } }, { participants: { some: { user_id: targetId } } }] },
  });
  if (targetId !== uid && mutual.length === 0 && talked === 0) throw notFound('Kullanıcı bulunamadı');

  return { user, mutualTeams: mutual.map((m) => ({ id: m.team.id, name: m.team.name, role: m.role.name })) };
});
