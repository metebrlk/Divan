import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const conversations = await prisma.conversation.findMany({
      where: {
        participants: {
          some: {
            user_id: parseInt(userId),
          },
        },
      },
      include: {
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        messages: {
          orderBy: {
            sent_at: 'desc',
          },
          take: 1, // Sadece son mesajı getir
        },
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return NextResponse.json(conversations);
  } catch (error) {
    console.error('Error fetching conversations:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { currentUserId, targetUserId } = body;

    if (!currentUserId || !targetUserId) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    // Check if conversation already exists between these two users
    const existingConversations = await prisma.conversation.findMany({
      where: {
        is_group: false,
        AND: [
          {
            participants: {
              some: { user_id: currentUserId },
            },
          },
          {
            participants: {
              some: { user_id: targetUserId },
            },
          },
        ],
      },
      include: {
        participants: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
        },
      },
    });

    if (existingConversations.length > 0) {
      return NextResponse.json(existingConversations[0], { status: 200 });
    }

    // Create new conversation
    const newConversation = await prisma.conversation.create({
      data: {
        is_group: false,
        participants: {
          create: [
            { user_id: currentUserId },
            { user_id: targetUserId },
          ],
        },
      },
      include: {
        participants: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
        },
      },
    });

    return NextResponse.json(newConversation, { status: 201 });
  } catch (error) {
    console.error('Error creating conversation:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
