import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { hasProjectPermission } from '@/app/lib/permissions';

export const dynamic = 'force-dynamic';

// GET: Projeye ait tüm toplantıları getir
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    const meetings = await prisma.meeting.findMany({
      where: { project_id: projectId },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        participants: {
          include: {
            user: { select: { id: true, name: true, email: true } }
          }
        },
        _count: { select: { comments: true } }
      },
      orderBy: { date: 'asc' }
    });

    return NextResponse.json(meetings);
  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Sunucu hatası oluştu' }, { status: 500 });
  }
}

// POST: Yeni toplantı oluştur
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const projectId = Number(id);
    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    if (!(await hasProjectPermission(authUser.userId, projectId, 'meeting.create'))) {
      return NextResponse.json({ error: 'Bu projede toplantı oluşturma yetkiniz yok' }, { status: 403 });
    }

    const data = await request.json();

    const meeting = await prisma.meeting.create({
      data: {
        project_id: projectId,
        title: data.title,
        description: data.description,
        date: new Date(data.date),
        created_by: authUser.userId,
      }
    });

    // Otomatik olarak oluşturan kişiyi katılımcı olarak ekle
    await prisma.meetingParticipant.create({
      data: {
        meeting_id: meeting.id,
        user_id: authUser.userId,
        attended: true
      }
    });

    return NextResponse.json(meeting, { status: 201 });
  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json({ error: 'Sunucu hatası oluştu' }, { status: 500 });
  }
}
