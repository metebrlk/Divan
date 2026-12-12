import { prisma } from './prisma';
import { badRequest, forbidden, oneOf, optionalId, requiredText, text, toDate, toIdList } from './api';
import type { AccessInfo } from './access';
import { assertAssignable, logActivity, taskInclude } from './projects';
import { notify } from './notify';
import { TASK_PRIORITIES, TASK_STATUSES } from '@/app/lib/roles';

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
