import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const conversationId = parseInt(params.id);
    if (isNaN(conversationId)) {
      return NextResponse.json({ error: 'Geçersiz konuşma ID' }, { status: 400 });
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
