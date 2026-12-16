import { prisma } from './prisma';
import { visibleProjectsWhere } from './access';

export type NotificationType =
  | 'task_assigned'
  | 'task_due_soon'
  | 'task_overdue'
  | 'task_comment'
  | 'task_mention'
  | 'meeting_invite'
  | 'team_invite'
  | 'team_assigned'
  | 'team_member_joined'
  | 'team_member_left'
  | 'project_assigned'
  | 'new_message';

interface NotifyInput {
  content: string;
  type: NotificationType;
  entityType?: string;
  entityId?: number;
}

/** Aynı bildirimi birden çok kullanıcıya gönderir; `exceptUserId` (genelde işlemi yapan) atlanır. */
export async function notify(userIds: Iterable<number>, input: NotifyInput, exceptUserId?: number) {
  const recipients = Array.from(new Set(userIds)).filter((id) => id !== exceptUserId);
  if (recipients.length === 0) return;
  await prisma.notification.createMany({
    data: recipients.map((user_id) => ({
      user_id,
      content: input.content,
      type: input.type,
      related_entity_type: input.entityType ?? null,
      related_entity_id: input.entityId ?? null,
    })),
  });
}

export async function teamAdminIds(teamId: number): Promise<number[]> {
  const admins = await prisma.teamMember.findMany({ where: { team_id: teamId, role_id: 1 }, select: { user_id: true } });
  return admins.map((a) => a.user_id);
}

const DUE_SOON_MS = 24 * 60 * 60 * 1000;

/**
 * Cron yerine: kullanıcı bildirimlerini çektiğinde, kendisine atanmış ve
 * 24 saat içinde bitecek ya da süresi geçmiş görevler için bildirim üretir.
 * Her görev ve tür için yalnızca bir kez oluşturulur.
 */
export async function syncDeadlineNotifications(userId: number) {
  const now = new Date();
  const tasks = await prisma.task.findMany({
    where: {
      deleted_at: null,
      status: { not: 'done' },
      due_date: { not: null, lte: new Date(now.getTime() + DUE_SOON_MS) },
      assignees: { some: { user_id: userId } },
      project: visibleProjectsWhere(userId),
    },
    select: { id: true, title: true, due_date: true, project: { select: { name: true } } },
    take: 50,
  });
  if (tasks.length === 0) return;

  const existing = await prisma.notification.findMany({
    where: {
      user_id: userId,
      type: { in: ['task_due_soon', 'task_overdue'] },
      related_entity_type: 'task',
      related_entity_id: { in: tasks.map((t) => t.id) },
    },
    select: { type: true, related_entity_id: true },
  });
  const seen = new Set(existing.map((n) => `${n.type}:${n.related_entity_id}`));

  const toCreate = tasks
    .map((task) => {
      const overdue = task.due_date! < now;
      const type = overdue ? 'task_overdue' : 'task_due_soon';
      if (seen.has(`${type}:${task.id}`)) return null;
      const content = overdue
        ? `"${task.title}" görevinin (${task.project.name}) süresi geçti.`
        : `"${task.title}" görevinin (${task.project.name}) bitiş tarihine 24 saatten az kaldı.`;
      return { user_id: userId, type, content, related_entity_type: 'task', related_entity_id: task.id };
    })
    .filter((n): n is NonNullable<typeof n> => n !== null);

  // Kısmi benzersiz indeks (notifications_deadline_once) eşzamanlı isteklerde ikinci kaydı engeller.
  if (toCreate.length > 0) await prisma.notification.createMany({ data: toCreate, skipDuplicates: true });
}
