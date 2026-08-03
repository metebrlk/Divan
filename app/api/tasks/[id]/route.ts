import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { sendTaskAssignmentEmail } from '@/app/lib/email';

// PATCH /api/tasks/[id] — Update task status, assignee, etc.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const taskId = Number(id);
    if (!taskId) return NextResponse.json({ error: 'Geçersiz görev ID' }, { status: 400 });

    const body = await request.json();
    
    // Yalnızca gelen alanları güncellemek için dinamik obje oluşturuyoruz
    const updateData: any = {};
    if (body.title !== undefined) updateData.title = body.title;
    if (body.description !== undefined) updateData.description = body.description;
    if (body.status !== undefined) updateData.status = body.status;
    if (body.priority !== undefined) updateData.priority = body.priority;
    if (body.assigned_to !== undefined) updateData.assigned_to = body.assigned_to ? Number(body.assigned_to) : null;
    if (body.due_date !== undefined) updateData.due_date = body.due_date ? new Date(body.due_date) : null;

    // Fetch current task to compare assigned_to
    const currentTask = await prisma.task.findUnique({ where: { id: taskId }, include: { project: true } });
    if (!currentTask) return NextResponse.json({ error: 'Görev bulunamadı' }, { status: 404 });

    const updatedTask = await prisma.task.update({
      where: { id: taskId },
      data: updateData,
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        labels: { include: { label: true } },
      }
    });

    // If assignee was changed to a new user
    if (updateData.assigned_to !== undefined && updateData.assigned_to !== null && updateData.assigned_to !== currentTask.assigned_to) {
      if (updatedTask.assignee) {
        // Try to get currentUser from request headers if possible, otherwise fallback
        const assignerName = 'Bir yönetici'; 
        
        // 1. In-App Notification
        await prisma.notification.create({
          data: {
            user_id: updatedTask.assigned_to!,
            content: `${assignerName} size ${currentTask.project?.name || 'bir'} projesinde "${updatedTask.title}" görevini atadı.`,
            type: 'task_assigned',
            related_entity_type: 'task',
            related_entity_id: updatedTask.id,
            email_sent: true
          }
        });

        // 2. Email
        await sendTaskAssignmentEmail(
          updatedTask.assignee.email,
          updatedTask.title,
          currentTask.project?.name || 'Proje',
          assignerName
        );
      }
    }

    return NextResponse.json(updatedTask);
  } catch (error) {
    console.error('Görev güncellenirken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

// DELETE /api/tasks/[id] — Soft delete or hard delete task
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const taskId = Number(id);
    if (!taskId) return NextResponse.json({ error: 'Geçersiz görev ID' }, { status: 400 });

    await prisma.task.delete({
      where: { id: taskId }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Görev silinirken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
