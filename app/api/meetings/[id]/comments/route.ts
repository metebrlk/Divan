import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';

// POST: Toplantıya yorum/not ekle
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const meetingId = Number(id);
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const data = await request.json();

    // Yalnızca toplantının sahibi veya katılımcıları yorum yazabilir
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
      include: { participants: { where: { user_id: authUser.userId } } }
    });
    if (!meeting) {
      return NextResponse.json({ error: 'Toplantı bulunamadı' }, { status: 404 });
    }
    if (meeting.created_by !== authUser.userId && meeting.participants.length === 0) {
      return NextResponse.json({ error: 'Bu toplantıya yorum yazma yetkiniz yok' }, { status: 403 });
    }

    const comment = await prisma.meetingComment.create({
      data: {
        meeting_id: meetingId,
        user_id: authUser.userId,
        content: data.content
      }
    });

    return NextResponse.json(comment, { status: 201 });
  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Sunucu hatası oluştu' }, { status: 500 });
  }
}
