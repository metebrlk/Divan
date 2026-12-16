import { prisma } from './prisma';
import { badRequest, forbidden, oneOf, optionalId, requiredText, text, toDate, toIdList } from './api';
import type { AccessInfo } from './access';
import { assertAssignable, logActivity, taskInclude } from './projects';
import { notify } from './notify';
import { TASK_PRIORITIES, TASK_RECURRENCES, TASK_STATUSES, type TaskRecurrence } from '@/app/lib/roles';
import { nextDueDate } from '@/app/lib/recurrence';

const PRIORITY_LABEL: Record<string, string> = { urgent: 'Acil', high: 'Yüksek', medium: 'Orta', low: 'Düşük' };
export const STATUS_LABEL: Record<string, string> = {
  todo: 'Yapılacak',
  in_progress: 'Devam Ediyor',
  review: 'İncelemede',
  done: 'Tamamlandı',
};

/** Yeni görev oluşturur, atananlara bildirim gönderir, aktivite kaydı düşer. */
export async function createTask(
  projectId: number,
  actor: { userId: number; name: string },
  access: AccessInfo,
  body: Record<string, unknown>,
) {
  if (!access.permissions.has('task.create')) throw forbidden('Bu projede görev oluşturma yetkiniz yok.');

  const assignees = toIdList(body.assignees, 'atanan kişiler');
  const assignedTeams = toIdList(body.assigned_teams, 'atanan ekipler');
  const assigningOthers = assignees.some((id) => id !== actor.userId) || assignedTeams.length > 0;
  if (assigningOthers && !access.permissions.has('task.assign')) {
    throw forbidden('Başkasına görev atama yetkiniz yok.');
  }
  await assertAssignable(projectId, assignees, assignedTeams);

  const parentId = optionalId(body.parent_task_id, 'üst görev');
  if (parentId) {
    const parent = await prisma.task.findFirst({ where: { id: parentId, project_id: projectId, deleted_at: null } });
    if (!parent) throw badRequest('Üst görev bulunamadı.');
  }

  const status = body.status === undefined ? 'todo' : oneOf(body.status, TASK_STATUSES, 'durum');
  const recurrence = parseRecurrence(body.recurrence);
  if (recurrence && parentId) throw badRequest('Alt görev tekrarlanamaz.');
  const task = await prisma.task.create({
    data: {
      project_id: projectId,
      parent_task_id: parentId,
      title: requiredText(body.title, 'Başlık', 200),
      description: text(body.description, { max: 5000, field: 'Açıklama' }),
      status,
      priority: body.priority ? oneOf(body.priority, TASK_PRIORITIES, 'öncelik') : 'medium',
      due_date: toDate(body.due_date, 'bitiş tarihi'),
      started_at: status === 'in_progress' ? new Date() : null,
      completed_at: status === 'done' ? new Date() : null,
      recurrence,
      created_by: actor.userId,
      assignees: { create: assignees.map((user_id) => ({ user_id })) },
      assigned_teams: { create: assignedTeams.map((team_id) => ({ team_id })) },
    },
    include: taskInclude,
  });

  await notify(
    assignees,
    {
      content: `${actor.name}, size "${task.project.name}" projesinde "${task.title}" görevini [${PRIORITY_LABEL[task.priority ?? 'medium']}] öncelikle atadı.`,
      type: 'task_assigned',
      entityType: 'task',
      entityId: task.id,
    },
    actor.userId,
  );
  await logActivity(projectId, actor.userId, 'TASK_CREATED', `${actor.name}, "${task.title}" görevini oluşturdu.`);
  return task;
}

/** Gövdedeki tekrar değeri: boş/null kapatır, geçersiz değer 400. */
export function parseRecurrence(value: unknown): TaskRecurrence | null {
  if (value === undefined || value === null || value === '') return null;
  return oneOf(value, TASK_RECURRENCES, 'tekrar');
}

/**
 * Tekrarlayan görev tamamlanınca bir sonrakini açar: başlık, açıklama, öncelik, atananlar,
 * etiketler ve alt görev başlıkları kopyalanır; teslim tarihi bir periyot ilerler.
 * Aynı görevden ikinci kopya açılmaz (next_task_id). Açılan görev ya da null döner.
 */
export async function spawnNextOccurrence(taskId: number, actor: { userId: number; name: string }) {
  const src = await prisma.task.findFirst({
    where: { id: taskId, deleted_at: null, parent_task_id: null, next_task_id: null, recurrence: { not: null } },
    include: {
      assignees: true,
      assigned_teams: true,
      labels: true,
      subtasks: { where: { deleted_at: null }, orderBy: { created_at: 'asc' } },
    },
  });
  if (!src?.recurrence || !(TASK_RECURRENCES as readonly string[]).includes(src.recurrence)) return null;

  const next = await prisma.$transaction(async (tx) => {
    const created = await tx.task.create({
      data: {
        project_id: src.project_id,
        title: src.title,
        description: src.description,
        status: 'todo',
        priority: src.priority,
        due_date: nextDueDate(src.due_date, src.recurrence as TaskRecurrence, new Date()),
        recurrence: src.recurrence,
        created_by: src.created_by,
        assignees: { create: src.assignees.map((a) => ({ user_id: a.user_id })) },
        assigned_teams: { create: src.assigned_teams.map((t) => ({ team_id: t.team_id })) },
        labels: { create: src.labels.map((l) => ({ label_id: l.label_id })) },
      },
    });
    if (src.subtasks.length) {
      await tx.task.createMany({
        data: src.subtasks.map((s) => ({
          project_id: src.project_id,
          parent_task_id: created.id,
          title: s.title,
          description: s.description,
          status: 'todo',
          priority: s.priority,
          created_by: src.created_by,
        })),
      });
    }
    // Aynı anda iki tamamlama gelirse yalnızca biri kazanır, diğeri geri alınır
    const claimed = await tx.task.updateMany({ where: { id: src.id, next_task_id: null }, data: { next_task_id: created.id } });
    if (claimed.count === 0) throw new Error('ALREADY_SPAWNED');
    return created;
  }).catch((err) => {
    if (err instanceof Error && err.message === 'ALREADY_SPAWNED') return null;
    throw err;
  });
  if (!next) return null;

  await logActivity(src.project_id, actor.userId, 'TASK_CREATED', `"${src.title}" tekrarlayan görevinin bir sonraki kopyası açıldı.`);
  return prisma.task.findUniqueOrThrow({ where: { id: next.id }, include: taskInclude });
}
