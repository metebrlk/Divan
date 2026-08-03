import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

export const dynamic = 'force-dynamic';
const prisma = new PrismaClient();

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const resolvedParams = await params;
    const meetingId = Number(resolvedParams.id);
    
    // Check searchParams for userId to authorize deletion
    const { searchParams } = new URL(request.url);
    const userId = Number(searchParams.get('userId'));

    if (!meetingId || !userId) {
      return NextResponse.json({ error: 'Missing meeting id or userId' }, { status: 400 });
    }

    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId }
    });

    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    if (meeting.created_by !== userId) {
      return NextResponse.json({ error: 'Not authorized to delete this meeting' }, { status: 403 });
    }

    // Delete meeting (cascade delete will handle participants and comments if configured, otherwise we delete them first)
    // To be safe, we delete participants and comments first
    await prisma.meetingParticipant.deleteMany({
      where: { meeting_id: meetingId }
    });

    await prisma.meetingComment.deleteMany({
      where: { meeting_id: meetingId }
    });

    await prisma.meeting.delete({
      where: { id: meetingId }
    });

    return NextResponse.json({ message: 'Meeting deleted successfully' });
  } catch (error: any) {
    console.error('Delete meeting error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
