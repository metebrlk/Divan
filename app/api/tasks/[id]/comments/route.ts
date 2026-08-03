import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// POST /api/tasks/[id]/comments — Add a comment to a task
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const taskId = Number(id);
    if (!taskId) return NextResponse.json({ error: 'Geçersiz görev ID' }, { status: 400 });

    const body = await request.json();
    const { user_id, content } = body;

    if (!user_id || !content) {
      return NextResponse.json({ error: 'Kullanıcı ve yorum içeriği zorunludur' }, { status: 400 });
    }

    const comment = await prisma.taskComment.create({
      data: {
        task_id: taskId,
        user_id: Number(user_id),
        content,
      },
      include: {
        user: { select: { id: true, name: true } },
      }
    });

    return NextResponse.json(comment, { status: 201 });
  } catch (error) {
    console.error('Yorum eklenirken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
