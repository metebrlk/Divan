import { prisma } from '@/app/lib/server/prisma';
import { authed, toId } from '@/app/lib/server/api';
import { requireProjectPermission } from '@/app/lib/server/access';

// GET /api/projects/[id]/activities?days=7 — proje aktivite akışı (proje düzenleme yetkisi gerekir)
export const GET = authed<{ id: string }>(async (request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectPermission(session.userId, projectId, 'project.update');
  const days = Math.min(Math.max(Number(new URL(request.url).searchParams.get('days')) || 7, 1), 365);
  return prisma.activityLog.findMany({
    where: { project_id: projectId, created_at: { gte: new Date(Date.now() - days * 864e5) } },
    include: { user: { select: { id: true, name: true } } },
    orderBy: { created_at: 'desc' },
    take: 500,
  });
});
