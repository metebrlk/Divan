import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

export const dynamic = 'force-dynamic';

const prisma = new PrismaClient();

// GET: Kullanıcının dahil olduğu (kendi oluşturduğu veya katılımcı olduğu) tüm toplantıları getir
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = Number(searchParams.get('userId'));

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    const meetings = await prisma.meeting.findMany({
      where: {
        OR: [
          { created_by: userId },
          { participants: { some: { user_id: userId } } }
        ]
      },
      include: {
        project: { select: { id: true, name: true, team_id: true } },
        creator: { select: { id: true, name: true, email: true } },
        participants: {
          include: {
            user: { select: { id: true, name: true, email: true } }
          }
        },
        comments: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { created_at: 'desc' }
        },
        _count: { select: { comments: true } }
      },
      orderBy: { date: 'asc' }
    });

    return NextResponse.json(meetings);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
