import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, notFound } from '@/app/lib/server/api';
import { findOrCreateDirectConversation } from '@/app/lib/server/conversations';
import { normalizeEmail } from '@/app/lib/validation';

// GET /api/messages/contacts?email=X — e-posta adresiyle kişi bulup konuşma başlat
export const GET = authed(async (request, { session }) => {
  const emailParam = new URL(request.url).searchParams.get('email');
  if (!emailParam) throw badRequest('E-posta adresi gerekli.');
  const target = await prisma.user.findFirst({
    where: { email: normalizeEmail(emailParam), deleted_at: null },
    select: { id: true, name: true, email: true },
  });
  if (!target) throw notFound('Bu e-posta adresine sahip bir kullanıcı bulunamadı.');
  if (target.id === session.userId) throw badRequest('Kendinize mesaj gönderemezsiniz.');

  const conversationId = await findOrCreateDirectConversation(session.userId, target.id);
  await prisma.conversationParticipant.update({
    where: { conversation_id_user_id: { conversation_id: conversationId, user_id: session.userId } },
    data: { cleared_at: null },
  });
  return { success: true, user: target, conversationId };
});
