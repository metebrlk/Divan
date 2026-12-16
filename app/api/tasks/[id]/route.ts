import type { Prisma } from '@prisma/client';
import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, conflict, forbidden, oneOf, readJson, requiredText, text, toDate, toId, toIdList } from '@/app/lib/server/api';
import { requireTaskAccess } from '@/app/lib/server/access';
import { assertAssignable, logActivity, taskInclude } from '@/app/lib/server/projects';
import { notify } from '@/app/lib/server/notify';
import { parseRecurrence, spawnNextOccurrence, STATUS_LABEL } from '@/app/lib/server/tasks';
import { TASK_PRIORITIES, TASK_STATUSES } from '@/app/lib/roles';

type Params = { id: string };

// GET /api/tasks/[id]
export const GET = authed<Params>(async (_request, { session, params }) => {
  const { task } = await requireTaskAccess(session.userId, toId(params.id, 'görev ID'));
  return prisma.task.findUniqueOrThrow({ where: { id: task.id }, include: taskInclude });
});

// PATCH /api/tasks/[id] — yalnızca gönderilen alanları günceller
export const PATCH = authed<Params>(async (request, { session, params }) => {
  const { task, access } = await requireTaskAccess(session.userId, toId(params.id, 'görev ID'));
  const body = await readJson(request);
  const actorId = session.userId;

  const isAssignee = await prisma.taskAssignee.findUnique({
    where: { task_id_user_id: { task_id: task.id, user_id: actorId } },
  });
  // Görev üzerinde düzenleme yetkisi olmayan kişi, kendisine atanmış görevin yalnızca durumunu değiştirebilir
  const onlyStatus = Object.keys(body).every((k) => k === 'status');
  if (!access.permissions.has('task.update') && !(isAssignee && onlyStatus)) {
    throw forbidden('Bu görevi düzenleme yetkiniz yok.');
  }

  const data: Prisma.TaskUpdateInput = {};
  if (body.title !== undefined) data.title = requiredText(body.title, 'Başlık', 200);
  if (body.description !== undefined) data.description = text(body.description, { max: 5000, field: 'Açıklama' });
  if (body.priority !== undefined) data.priority = oneOf(body.priority, TASK_PRIORITIES, 'öncelik');
  if (body.due_date !== undefined) data.due_date = toDate(body.due_date, 'bitiş tarihi');
  if (body.recurrence !== undefined) {
    const recurrence = parseRecurrence(body.recurrence);
    if (recurrence && task.parent_task_id) throw badRequest('Alt görev tekrarlanamaz.');
    data.recurrence = recurrence;
  }

  const newStatus = body.status === undefined ? undefined : oneOf(body.status, TASK_STATUSES, 'durum');
  if (newStatus && newStatus !== task.status) {
    // Bağımlılık: bekleyen görev, önündekiler bitmeden başlatılamaz
    if (task.status === 'todo' && newStatus !== 'todo') {
      const open = await prisma.taskDependency.findMany({
        where: { task_id: task.id, depends_on: { deleted_at: null, status: { not: 'done' } } },
        select: { depends_on: { select: { title: true } } },
      });
      if (open.length) throw conflict(`Önce bitmesi gereken görevler var: ${open.map((o) => `"${o.depends_on.title}"`).join(', ')}`);
    }
    data.status = newStatus;
    if (newStatus === 'in_progress' && !task.started_at) data.started_at = new Date();
    data.completed_at = newStatus === 'done' ? new Date() : null;
    data.position = null; // yeni sütunda sona düşer; pano ardından sırayı ayrıca kaydeder
  }

  let addedAssignees: number[] = [];
  if (body.assignees !== undefined || body.assigned_teams !== undefined) {
    if (!access.permissions.has('task.assign')) throw forbidden('Görev atama yetkiniz yok.');
    const current = await prisma.taskAssignee.findMany({ where: { task_id: task.id }, select: { user_id: true } });
    if (body.assignees !== undefined) {
      const assignees = toIdList(body.assignees, 'atanan kişiler');
      await assertAssignable(task.project_id, assignees, []);
      addedAssignees = assignees.filter((id) => !current.some((c) => c.user_id === id));
      data.assignees = { deleteMany: {}, create: assignees.map((user_id) => ({ user_id })) };
    }
    if (body.assigned_teams !== undefined) {
      const teams = toIdList(body.assigned_teams, 'atanan ekipler');
      await assertAssignable(task.project_id, [], teams);
      data.assigned_teams = { deleteMany: {}, create: teams.map((team_id) => ({ team_id })) };
    }
  }

  const updated = await prisma.task.update({ where: { id: task.id }, data, include: taskInclude });

  if (addedAssignees.length > 0) {
    await notify(
      addedAssignees,
      {
        content: `${session.name}, size "${updated.project.name}" projesinde "${updated.title}" görevini atadı.`,
        type: 'task_assigned',
        entityType: 'task',
        entityId: task.id,
      },
      actorId,
    );
    const names = updated.assignees.filter((a) => addedAssignees.includes(a.user_id)).map((a) => a.user.name);
    await logActivity(task.project_id, actorId, 'TASK_ASSIGNED', `${session.name}, "${updated.title}" görevini ${names.join(', ')} kişisine atadı.`);
  }

  // Tekrarlayan görev bitince sıradaki açılır; istemci listeyi tazelesin diye yanıtta döner
  const nextTask = newStatus === 'done' && newStatus !== task.status && updated.recurrence ? await spawnNextOccurrence(task.id, { userId: actorId, name: session.name }) : null;

  if (newStatus && newStatus !== task.status) {
    if (newStatus === 'done') {
      const start = task.started_at ?? task.created_at;
      const hours = (Date.now() - start.getTime()) / 36e5;
      await logActivity(task.project_id, actorId, 'TASK_COMPLETED', `${session.name}, "${updated.title}" görevini tamamladı (${hours.toFixed(1)} saatte).`);
    } else {
      await logActivity(task.project_id, actorId, 'TASK_UPDATED', `${session.name}, "${updated.title}" görevini "${STATUS_LABEL[newStatus]}" durumuna taşıdı.`);
    }
  }

  return nextTask ? { ...updated, next_task: nextTask } : updated;
});

// DELETE /api/tasks/[id] — görevi ve alt görevlerini yumuşak siler
export const DELETE = authed<Params>(async (_request, { session, params }) => {
  const { task, access } = await requireTaskAccess(session.userId, toId(params.id, 'görev ID'));
  if (!access.permissions.has('task.delete')) throw forbidden('Görevi silme yetkiniz yok.');
  const now = new Date();
  await prisma.task.updateMany({
    where: { OR: [{ id: task.id }, { parent_task_id: task.id }], deleted_at: null },
    data: { deleted_at: now },
  });
  await logActivity(task.project_id, session.userId, 'TASK_DELETED', `${session.name}, "${task.title}" görevini sildi.`);
  return { success: true };
});
