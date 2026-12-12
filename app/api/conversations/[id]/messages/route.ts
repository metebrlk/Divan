import { prisma } from '@/app/lib/server/prisma';
import { authed, optionalId, readJson, requiredText, toId } from '@/app/lib/server/api';
import { requireParticipant } from '@/app/lib/server/conversations';
import { notify } from '@/app/lib/server/notify';

type Params = { id: string };
const senderSelect = { select: { id: true, name: true, email: true } } as const;

// GET /api/conversations/[id]/messages[?after=ID] — mesajlar; `after` ile yalnızca yeniler (polling)
export const GET = authed<Params>(async (request, { session, params }) => {
  const conversationId = toId(params.id, 'konuşma ID');
  const me = await requireParticipant(conversationId, session.userId);
  const after = optionalId(new URL(request.url).searchParams.get('after'), 'mesaj');

  const messages = await prisma.message.findMany({
    where: {
      conversation_id: conversationId,
      ...(after && { id: { gt: after } }),
      ...(me.cleared_at && { sent_at: { gt: me.cleared_at } }),
    },
    include: { sender: senderSelect },
    orderBy: { sent_at: 'asc' },
    take: after ? undefined : 500,
  });

  await prisma.message.updateMany({
    where: { conversation_id: conversationId, sender_id: { not: session.userId }, is_read: false },
    data: { is_read: true },
  });
  // Bu sohbete ait okunmamış "yeni mesaj" bildirimleri de okunmuş sayılır
  await prisma.notification.updateMany({
    where: { user_id: session.userId, type: 'new_message', related_entity_id: conversationId, is_read: false },
    data: { is_read: true },
  });
  return messages;
});

// POST /api/conversations/[id]/messages — mesaj gönder
export const POST = authed<Params>(async (request, { session, params }) => {
  const conversationId = toId(params.id, 'konuşma ID');
  await requireParticipant(conversationId, session.userId);
  const content = requiredText((await readJson(request)).content, 'Mesaj', 4000);

  const message = await prisma.message.create({
    data: { conversation_id: conversationId, sender_id: session.userId, content },
    include: { sender: senderSelect },
  });

  const others = await prisma.conversationParticipant.findMany({
    where: { conversation_id: conversationId, user_id: { not: session.userId } },
    select: { user_id: true },
  });
  // Aynı sohbet için okunmamış bir bildirim zaten varsa yenisi oluşturulmaz
  for (const { user_id } of others) {
    const pending = await prisma.notification.findFirst({
      where: { user_id, type: 'new_message', related_entity_id: conversationId, is_read: false },
    });
    if (!pending) {
      await notify([user_id], {
        content: `${session.name} size yeni bir mesaj gönderdi.`,
        type: 'new_message',
        entityType: 'conversation',
        entityId: conversationId,
      });
    }
  }
  return Response.json(message, { status: 201 });
});
