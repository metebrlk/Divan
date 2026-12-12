import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const conversationId = parseInt(id);
    if (isNaN(conversationId)) {
      return NextResponse.json({ error: 'Geçersiz konuşma ID' }, { status: 400 });
    }

    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();
    const participant = await prisma.conversationParticipant.findFirst({
      where: { conversation_id: conversationId, user_id: authUser.userId },
    });
    if (!participant) {
      return NextResponse.json({ error: 'Bu konuşmaya erişiminiz yok' }, { status: 403 });
    }

    // First delete all messages in the conversation to avoid foreign key constraints
    await prisma.message.deleteMany({
      where: { conversation_id: conversationId }
    });

    // Delete participants
    await prisma.conversationParticipant.deleteMany({
      where: { conversation_id: conversationId }
    });

    // Delete conversation
    await prisma.conversation.delete({
      where: { id: conversationId }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE conversation error:', error);
    return NextResponse.json({ error: 'Konuşma silinirken bir hata oluştu.' }, { status: 500 });
  }
}
