import { prisma } from '@/app/lib/server/prisma';
import { authed, toId } from '@/app/lib/server/api';
import { requireParticipant } from '@/app/lib/server/conversations';

// DELETE /api/conversations/[id] — sohbeti yalnızca kendi tarafımda temizle
export const DELETE = authed<{ id: string }>(async (_request, { session, params }) => {
  const conversationId = toId(params.id, 'konuşma ID');
  await requireParticipant(conversationId, session.userId);
  await prisma.conversationParticipant.update({
    where: { conversation_id_user_id: { conversation_id: conversationId, user_id: session.userId } },
    data: { cleared_at: new Date() },
  });
  return { success: true };
});
