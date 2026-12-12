import { prisma } from '@/app/lib/server/prisma';
import { authed } from '@/app/lib/server/api';
import { visibleProjectsWhere } from '@/app/lib/server/access';
import { STATUS_LABEL } from '@/app/lib/server/tasks';
import { EMAIL_RE, normalizeEmail } from '@/app/lib/validation';

// GET /api/search?q=...&type=user — proje, görev ve kişi araması.
// Kişiler: ortak ekipte olunanlar, ya da tam e-posta adresi yazılırsa herhangi bir kullanıcı (davet için).
export const GET = authed(async (request, { session }) => {
  const params = new URL(request.url).searchParams;
  const q = (params.get('q') ?? '').trim();
  const onlyUsers = params.get('type') === 'user';
  if (q.length < 2 || q.length > 100) return [];
  const uid = session.userId;
  const contains = { contains: q, mode: 'insensitive' as const };
  const visible = visibleProjectsWhere(uid);

  const [projects, tasks, users] = await Promise.all([
    onlyUsers
      ? []
      : prisma.project.findMany({
          where: { AND: [visible, { OR: [{ name: contains }, { description: contains }] }] },
          select: { id: true, name: true, description: true },
          take: 5,
        }),
    onlyUsers
      ? []
      : prisma.task.findMany({
          where: { deleted_at: null, project: visible, OR: [{ title: contains }, { description: contains }] },
          select: { id: true, title: true, status: true, project_id: true, project: { select: { name: true } } },
          take: 5,
        }),
    prisma.user.findMany({
      where: {
        id: { not: uid },
        deleted_at: null,
        OR: [
          {
            AND: [
              { OR: [{ name: contains }, { email: contains }] },
              { team_memberships: { some: { team: { deleted_at: null, members: { some: { user_id: uid } } } } } },
            ],
          },
          ...(EMAIL_RE.test(q) ? [{ email: normalizeEmail(q) }] : []),
        ],
      },
      select: { id: true, name: true, email: true },
      take: 8,
    }),
  ]);

  return [
    ...projects.map((p) => ({ type: 'project', id: p.id, title: p.name, subtitle: p.description || 'Proje', url: `/projects/${p.id}` })),
    ...tasks.map((t) => ({
      type: 'task',
      id: t.id,
      title: t.title,
      subtitle: `${t.project.name} · ${STATUS_LABEL[t.status] ?? t.status}`,
      url: `/projects/${t.project_id}?taskId=${t.id}`,
    })),
    ...users.map((u) => ({ type: 'user', id: u.id, title: u.name, subtitle: u.email, url: `/users/${u.id}` })),
  ];
});
