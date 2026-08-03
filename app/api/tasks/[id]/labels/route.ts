import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';

// POST /api/tasks/[id]/labels — Assign a label to a task
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const taskId = Number(id);
    if (!taskId) return NextResponse.json({ error: 'Geçersiz görev ID' }, { status: 400 });

    const body = await request.json();
    const { label_id } = body;

    if (!label_id) {
      return NextResponse.json({ error: 'Etiket ID zorunludur' }, { status: 400 });
    }

    const taskLabel = await prisma.taskLabel.create({
      data: {
        task_id: taskId,
        label_id: Number(label_id),
      },
      include: {
        label: true
      }
    });

    return NextResponse.json(taskLabel, { status: 201 });
  } catch (error) {
    console.error('Etiket atanırken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası veya etiket zaten atanmış' }, { status: 500 });
  }
}
