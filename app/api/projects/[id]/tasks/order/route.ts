import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, oneOf, readJson, toId, toIdList } from '@/app/lib/server/api';
import { requireProjectPermission } from '@/app/lib/server/access';
import { TASK_STATUSES } from '@/app/lib/roles';

type Params = { id: string };

const MAX_ITEMS = 500;

// PUT /api/projects/[id]/tasks/order — bir sütundaki üst düzey görevlerin sırası
// Gövde: { status, ids: [üstten alta görev id'leri] }
export const PUT = authed<Params>(async (request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectPermission(session.userId, projectId, 'task.update');
  const body = await readJson(request);
  const status = oneOf(body.status, TASK_STATUSES, 'durum');
  const ids = toIdList(body.ids, 'görev listesi');
  if (ids.length === 0 || ids.length > MAX_ITEMS) throw badRequest('Görev listesi geçersiz');

  const found = await prisma.task.count({
    where: { id: { in: ids }, project_id: projectId, parent_task_id: null, status, deleted_at: null },
  });
  if (found !== ids.length) throw badRequest('Liste bu sütunun görevleriyle eşleşmiyor');

  await prisma.$transaction(ids.map((id, i) => prisma.task.update({ where: { id }, data: { position: i } })));
  return { ok: true };
});
