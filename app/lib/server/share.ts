import { prisma } from './prisma';

const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;

/** "Deniz Yılmaz" → "Deniz Y.": paylaşılan sayfada tam ad gösterilmez. */
export function shortName(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0]!.toLocaleUpperCase('tr-TR')}.` : first;
}

/**
 * Paylaşım bağlantısıyla görülecek veri. Bilerek dar tutulur: açıklama, yorum, e-posta,
 * bağlantı ve ekip bilgisi yok; kişiler kısaltılmış adla gelir.
 */
export async function getSharedProject(token: string) {
  if (!TOKEN_RE.test(token)) return null;
  const share = await prisma.projectShare.findUnique({
    where: { token },
    select: { project: { select: { id: true, name: true, description: true, deleted_at: true } } },
  });
  const project = share?.project;
  if (!project || project.deleted_at) return null;

  const tasks = await prisma.task.findMany({
    where: { project_id: project.id, deleted_at: null },
    orderBy: [{ position: { sort: 'asc', nulls: 'last' } }, { created_at: 'asc' }],
    select: {
      id: true,
      parent_task_id: true,
      title: true,
      status: true,
      priority: true,
      due_date: true,
      recurrence: true,
      labels: { select: { label: { select: { id: true, name: true, color: true } } } },
      assignees: { select: { user: { select: { id: true, name: true } } } },
    },
  });

  return {
    name: project.name,
    description: project.description,
    tasks: tasks.map((t) => ({
      ...t,
      due_date: t.due_date?.toISOString() ?? null,
      assignees: t.assignees.map((a) => ({ user_id: a.user.id, user: { id: a.user.id, name: shortName(a.user.name) } })),
    })),
  };
}
