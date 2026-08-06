import { NextResponse } from 'next/server';
import { prisma } from '@/app/lib/prisma';
import { sendTaskAssignmentEmail } from '@/app/lib/email';
import { hasProjectPermission } from '@/app/lib/permissions';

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
    if (body.status !== undefined) {
      updateData.status = body.status;
      if (body.status === 'in_progress') updateData.started_at = new Date();
      if (body.status === 'done') updateData.completed_at = new Date();
    }
    if (body.priority !== undefined) updateData.priority = body.priority;
    if (body.due_date !== undefined) updateData.due_date = body.due_date ? new Date(body.due_date) : null;
    if (body.assignees !== undefined) {
      updateData.assignees = {
        deleteMany: {},
        create: body.assignees.map((id: number) => ({ user_id: id }))
      };
    }
    if (body.assigned_teams !== undefined) {
      updateData.assigned_teams = {
        deleteMany: {},
        create: body.assigned_teams.map((id: number) => ({ team_id: id }))
      };
    }

    // Fetch current task to compare assignees if we want to send notifications
    const currentTask = await prisma.task.findUnique({ where: { id: taskId }, include: { project: true, assignees: true } });
    if (!currentTask) return NextResponse.json({ error: 'Görev bulunamadı' }, { status: 404 });

    if (body.current_user_id) {
      const hasPerm = await hasProjectPermission(Number(body.current_user_id), currentTask.project_id, 'task.update');
      if (!hasPerm) return NextResponse.json({ error: 'Görevi güncelleme yetkiniz yok' }, { status: 403 });
    }

    const updatedTask = await prisma.task.update({
      where: { id: taskId },
      data: updateData,
      include: {
        assignees: { include: { user: { select: { id: true, name: true, email: true } } } },
        assigned_teams: { include: { team: { select: { id: true, name: true } } } },
        labels: { include: { label: true } },
      }
    });

    // If assignees were changed
    if (body.assignees !== undefined) {
      const currentAssigneeIds = currentTask.assignees.map(a => a.user_id);
      const newAssigneeIds = body.assignees.filter((id: number) => !currentAssigneeIds.includes(id));
      
      let assignerNameStr = 'Bir yönetici';
      if (body.current_user_id) {
        const creator = await prisma.user.findUnique({ where: { id: Number(body.current_user_id) } });
        if (creator) {
          let roleName = 'Yönetici';
          if (currentTask.project_id) {
            const projMem = await prisma.projectMember.findFirst({
              where: { project_id: currentTask.project_id, user_id: creator.id },
              include: { role: true }
            });
            if (projMem) {
              roleName = projMem.role.name;
            } else if (currentTask.project?.team_id) {
              const teamMem = await prisma.teamMember.findFirst({
                where: { team_id: currentTask.project.team_id, user_id: creator.id },
                include: { role: true }
              });
              if (teamMem) roleName = teamMem.role.name;
            }
          }
          assignerNameStr = `${creator.name} (${roleName})`;
        }
      }

      const priorityMap: any = { urgent: 'Acil', high: 'Yüksek', medium: 'Orta', low: 'Düşük' };
      const priorityText = updatedTask.priority ? ` [${priorityMap[updatedTask.priority] || updatedTask.priority}] öncelikle` : '';

      for (const uId of newAssigneeIds) {
        const userObj = updatedTask.assignees.find(a => a.user_id === uId)?.user;
        if (userObj && uId !== Number(body.current_user_id)) {
          await prisma.notification.create({
            data: {
              user_id: uId,
              content: `${assignerNameStr} size ${currentTask.project?.name || 'bir'} projesinde "${updatedTask.title}" görevini${priorityText} atadı.`,
              type: 'task_assigned',
              related_entity_type: 'task',
              related_entity_id: updatedTask.id,
              email_sent: true
            }
          });

          sendTaskAssignmentEmail(
            userObj.email,
            updatedTask.title,
            currentTask.project?.name || 'Proje',
            assignerNameStr
          ).catch(e => console.error("Görev atama maili başarısız:", e));
        }

        // Aktivite Kaydı: Görev Atama
        if (userObj) {
          let assignerName = 'Bir kullanıcı';
          if (body.current_user_id) {
            const assignerObj = await prisma.user.findUnique({ where: { id: Number(body.current_user_id) } });
            if (assignerObj) assignerName = assignerObj.name;
          }

          await prisma.activityLog.create({
            data: {
              project_id: updatedTask.project_id,
              user_id: body.current_user_id ? Number(body.current_user_id) : null,
              action_type: 'TASK_ASSIGNED',
              details: `${assignerName}, "${updatedTask.title}" görevini ${userObj.name} adlı kullanıcıya atadı.`
            }
          });
        }
      }
    }

    // Aktivite Kaydı: Durum Değişikliği
    if (body.status !== undefined && body.status !== currentTask.status) {
      let actionType = 'TASK_UPDATED';
      let userName = 'Bir kullanıcı';
      
      if (body.current_user_id) {
        const userObj = await prisma.user.findUnique({ where: { id: Number(body.current_user_id) } });
        if (userObj) userName = userObj.name;
      }
      
      let details = `${userName}, "${updatedTask.title}" görevini "${body.status}" durumuna getirdi.`;
      
      if (body.status === 'done') {
        actionType = 'TASK_COMPLETED';
        let timeStr = '';
        if (currentTask.started_at || updateData.started_at) {
          const start = currentTask.started_at || updateData.started_at;
          const end = new Date();
          const diffHours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
          timeStr = ` (${diffHours.toFixed(1)} saatte)`;
        }

        details = `${userName}, "${updatedTask.title}" görevini tamamladı${timeStr}.`;
      }

      await prisma.activityLog.create({
        data: {
          project_id: updatedTask.project_id,
          user_id: body.current_user_id ? Number(body.current_user_id) : null,
          action_type: actionType,
          details: details
        }
      });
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

    const currentTask = await prisma.task.findUnique({ where: { id: taskId } });
    if (!currentTask) return NextResponse.json({ error: 'Görev bulunamadı' }, { status: 404 });

    const { searchParams } = new URL(request.url);
    const current_user_id = searchParams.get('current_user_id');
    
    if (current_user_id) {
      const hasPerm = await hasProjectPermission(Number(current_user_id), currentTask.project_id, 'task.delete');
      if (!hasPerm) return NextResponse.json({ error: 'Görevi silme yetkiniz yok' }, { status: 403 });
    }
    
    await prisma.task.delete({
      where: { id: taskId }
    });

    if (currentTask) {
      const { searchParams } = new URL(request.url);
      const current_user_id = searchParams.get('current_user_id');
      let userName = 'Bir kullanıcı';
      let userId = null;

      if (current_user_id) {
        userId = Number(current_user_id);
        const userObj = await prisma.user.findUnique({ where: { id: userId } });
        if (userObj) userName = userObj.name;
      }

      await prisma.activityLog.create({
        data: {
          project_id: currentTask.project_id,
          user_id: userId,
          action_type: 'TASK_DELETED',
          details: `${userName}, "${currentTask.title}" görevini sildi.`
        }
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Görev silinirken hata:', error);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}
