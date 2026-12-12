import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, notFound, readJson, toId } from '@/app/lib/server/api';
import { shareATeam } from '@/app/lib/server/access';
import { findOrCreateDirectConversation } from '@/app/lib/server/conversations';

// GET /api/conversations — konuşmalarım, son mesaja göre sıralı, okunmamış sayısıyla
export const GET = authed(async (_request, { session }) => {
  const uid = session.userId;
  const mine = await prisma.conversationParticipant.findMany({
    where: { user_id: uid },
    select: {
      cleared_at: true,
      conversation: {
        select: {
          id: true,
          is_group: true,
          created_at: true,
          participants: { select: { user: { select: { id: true, name: true, email: true } } } },
          messages: { orderBy: { sent_at: 'desc' }, take: 1 },
        },
      },
    },
  });

  const rows = await Promise.all(
    mine.map(async ({ cleared_at, conversation }) => {
      const last = conversation.messages[0];
      if (cleared_at && (!last || last.sent_at <= cleared_at)) return null; // kullanıcı bu sohbeti silmiş
      const unread = await prisma.message.count({
        where: {
          conversation_id: conversation.id,
          sender_id: { not: uid },
          is_read: false,
          ...(cleared_at && { sent_at: { gt: cleared_at } }),
        },
      });
      return { ...conversation, unread_count: unread, last_activity: last?.sent_at ?? conversation.created_at };
    }),
  );

  return rows
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => b.last_activity.getTime() - a.last_activity.getTime());
});

// POST /api/conversations — bir kullanıcıyla konuşma başlat (ortak ekip gerekir)
export const POST = authed(async (request, { session }) => {
  const targetUserId = toId((await readJson(request)).targetUserId, 'kullanıcı');
  if (targetUserId === session.userId) throw badRequest('Kendinizle konuşma başlatamazsınız.');
  const target = await prisma.user.findFirst({ where: { id: targetUserId, deleted_at: null } });
  if (!target || !(await shareATeam(session.userId, targetUserId))) throw notFound('Kullanıcı bulunamadı');

  const id = await findOrCreateDirectConversation(session.userId, targetUserId);
  // Daha önce silinmiş olsa bile yeniden görünür olsun
  await prisma.conversationParticipant.update({
    where: { conversation_id_user_id: { conversation_id: id, user_id: session.userId } },
    data: { cleared_at: null },
  }).catch(() => undefined);
  return prisma.conversation.findUniqueOrThrow({
    where: { id },
    include: { participants: { select: { user: { select: { id: true, name: true, email: true } } } } },
  });
});
