import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

async function isParticipant(conversationId: number, userId: number) {
  const participant = await prisma.conversationParticipant.findFirst({
    where: { conversation_id: conversationId, user_id: userId },
  });
  return !!participant;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const conversationId = parseInt(id);

    if (isNaN(conversationId)) {
      return NextResponse.json({ error: 'Invalid conversation ID' }, { status: 400 });
    }

    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    if (!(await isParticipant(conversationId, authUser.userId))) {
      return NextResponse.json({ error: 'Bu konuşmaya erişiminiz yok' }, { status: 403 });
    }

    const messages = await prisma.message.findMany({
      where: {
        conversation_id: conversationId,
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        sent_at: 'asc',
      },
    });

    return NextResponse.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const conversationId = parseInt(id);
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const senderId = authUser.userId;

    const body = await request.json();
    const { content } = body;

    if (isNaN(conversationId) || !content) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }
    if (!(await isParticipant(conversationId, senderId))) {
      return NextResponse.json({ error: 'Bu konuşmaya erişiminiz yok' }, { status: 403 });
    }

    const newMessage = await prisma.message.create({
      data: {
        conversation_id: conversationId,
        sender_id: senderId,
        content,
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Handle Notifications (Debounced)
    const conv = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { participants: true }
    });

    if (conv) {
      for (const p of conv.participants) {
        if (p.user_id !== senderId) {
          const existingNotif = await prisma.notification.findFirst({
            where: {
              user_id: p.user_id,
              type: 'new_message',
              related_entity_id: conversationId,
              is_read: false
            }
          });

          if (!existingNotif) {
            await prisma.notification.create({
              data: {
                user_id: p.user_id,
                content: `${newMessage.sender.name} size yeni bir mesaj gönderdi.`,
                type: 'new_message',
                related_entity_type: 'conversation',
                related_entity_id: conversationId,
                email_sent: true
              }
            });
          }
        }
      }
    }

    // Update conversation's updated_at (Wait, Conversation has created_at, but we can just use the latest message sent_at for ordering)
    
    return NextResponse.json(newMessage, { status: 201 });
  } catch (error) {
    console.error('Error sending message:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
