import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const conversationId = parseInt(id);

    if (isNaN(conversationId)) {
      return NextResponse.json({ error: 'Invalid conversation ID' }, { status: 400 });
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
    const body = await request.json();
    const { senderId, content } = body;

    if (isNaN(conversationId) || !senderId || !content) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    const newMessage = await prisma.message.create({
      data: {
        conversation_id: conversationId,
        sender_id: parseInt(senderId),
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
        if (p.user_id !== parseInt(senderId)) {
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
