import { prisma } from '@/app/lib/server/prisma';
import { authed, toId } from '@/app/lib/server/api';
import { requireProjectAccess } from '@/app/lib/server/access';

// GET /api/projects/[id]/ai-reports — kaydedilmiş yapay zekâ sağlık raporları
export const GET = authed<{ id: string }>(async (_request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectAccess(session.userId, projectId);
  return prisma.aIReport.findMany({
    where: { project_id: projectId },
    include: { creator: { select: { name: true } } },
    orderBy: { created_at: 'desc' },
    take: 20,
  });
});
