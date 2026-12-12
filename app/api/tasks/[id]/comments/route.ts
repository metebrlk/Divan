import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { getUserFromRequest, unauthorizedResponse } from '@/app/lib/auth';
import { hasProjectPermission } from '@/app/lib/permissions';

// POST /api/tasks/[id]/comments — Add a comment to a task
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const taskId = Number(id);
    if (!taskId) return NextResponse.json({ error: 'Geçersiz görev ID' }, { status: 400 });

    const authUser = await getUserFromRequest(request);
    if (!authUser) return unauthorizedResponse();

    const body = await request.json();
    const { content } = body;

    if (!content) {
      return NextResponse.json({ error: 'Yorum içeriği zorunludur' }, { status: 400 });
    }

    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task) return NextResponse.json({ error: 'Görev bulunamadı' }, { status: 404 });
    if (!(await hasProjectPermission(authUser.userId, task.project_id, 'comment.create'))) {
      return NextResponse.json({ error: 'Bu göreve yorum yazma yetkiniz yok' }, { status: 403 });
    }

    const comment = await prisma.taskComment.create({
      data: {
        task_id: taskId,
        user_id: authUser.userId,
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
