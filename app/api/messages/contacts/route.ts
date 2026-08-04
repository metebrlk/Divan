import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = Number(searchParams.get('userId'));
    const searchEmail = searchParams.get('email');

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    if (searchEmail) {
      // Find user by exact email
      const targetUser = await prisma.user.findUnique({
        where: { email: searchEmail }
      });

      if (!targetUser) {
        return NextResponse.json({ error: 'Bu e-posta adresine sahip bir kullanıcı bulunamadı.' }, { status: 404 });
      }

      if (targetUser.id === userId) {
        return NextResponse.json({ error: 'Kendinize mesaj gönderemezsiniz.' }, { status: 400 });
      }

      // Check if conversation exists
      let conversation = await prisma.conversationParticipant.findFirst({
        where: {
          user_id: userId,
          conversation: {
            participants: { some: { user_id: targetUser.id } },
            is_group: false
          }
        },
        include: { conversation: true }
      });

      if (!conversation) {
        // Create new conversation (unlocking them)
        const newConv = await prisma.conversation.create({
          data: {
            is_group: false,
            participants: {
              create: [
                { user_id: userId },
                { user_id: targetUser.id }
              ]
            }
          }
        });
        return NextResponse.json({ success: true, user: { id: targetUser.id, name: targetUser.name, email: targetUser.email }, conversationId: newConv.id });
      } else {
        return NextResponse.json({ success: true, user: { id: targetUser.id, name: targetUser.name, email: targetUser.email }, conversationId: conversation.conversation_id });
      }
    }

    // NORMAL FETCH: Get all unlocked users
    const unlockedUsers = new Map();

    // 1. Get from mutual teams (where current user is NOT Kısıtlı, so role_id <= 4)
    const myTeams = await prisma.teamMember.findMany({
      where: { user_id: userId, role_id: { lte: 4 } },
      select: { team_id: true }
    });

    if (myTeams.length > 0) {
      const teamIds = myTeams.map(t => t.team_id);
      const teamMembers = await prisma.teamMember.findMany({
        where: { team_id: { in: teamIds }, user_id: { not: userId } },
        include: { user: { select: { id: true, name: true, email: true } } }
      });
      teamMembers.forEach(tm => {
        unlockedUsers.set(tm.user.id, tm.user);
      });
    }

    // 2. Get from existing conversations
    const myConversations = await prisma.conversationParticipant.findMany({
      where: { user_id: userId },
      select: { conversation_id: true }
    });

    if (myConversations.length > 0) {
      const convIds = myConversations.map(c => c.conversation_id);
      const otherParticipants = await prisma.conversationParticipant.findMany({
        where: { conversation_id: { in: convIds }, user_id: { not: userId } },
        include: { user: { select: { id: true, name: true, email: true } } }
      });
      otherParticipants.forEach(op => {
        if (!unlockedUsers.has(op.user.id)) {
          unlockedUsers.set(op.user.id, op.user);
        }
      });
    }

    return NextResponse.json(Array.from(unlockedUsers.values()));

  } catch (error) {
    console.error('Contacts GET error:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
