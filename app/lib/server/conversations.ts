import { prisma } from './prisma';
import { notFound } from './api';

export async function requireParticipant(conversationId: number, userId: number) {
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversation_id_user_id: { conversation_id: conversationId, user_id: userId } },
  });
  if (!participant) throw notFound('Konuşma bulunamadı');
  return participant;
}

/** İki kullanıcı arasındaki birebir konuşmayı bulur, yoksa oluşturur. */
export async function findOrCreateDirectConversation(userId: number, otherUserId: number) {
  const existing = await prisma.conversation.findFirst({
    where: {
      is_group: false,
      AND: [{ participants: { some: { user_id: userId } } }, { participants: { some: { user_id: otherUserId } } }],
    },
    select: { id: true },
  });
  if (existing) return existing.id;
  const created = await prisma.conversation.create({
    data: { is_group: false, participants: { create: [{ user_id: userId }, { user_id: otherUserId }] } },
    select: { id: true },
  });
  return created.id;
}
