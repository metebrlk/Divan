import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, forbidden, readJson, toId } from '@/app/lib/server/api';
import { requireTaskAccess } from '@/app/lib/server/access';

type Params = { id: string };

async function loadLabel(taskProjectId: number, labelId: number) {
  const label = await prisma.label.findFirst({ where: { id: labelId, project_id: taskProjectId } });
  if (!label) throw badRequest('Etiket bu projeye ait değil.');
  return label;
}

// POST /api/tasks/[id]/labels — göreve etiket ekle
export const POST = authed<Params>(async (request, { session, params }) => {
  const { task, access } = await requireTaskAccess(session.userId, toId(params.id, 'görev ID'));
  if (!access.permissions.has('task.update')) throw forbidden();
  const label = await loadLabel(task.project_id, toId((await readJson(request)).label_id, 'etiket'));
  const taskLabel = await prisma.taskLabel.upsert({
    where: { task_id_label_id: { task_id: task.id, label_id: label.id } },
    create: { task_id: task.id, label_id: label.id },
    update: {},
    include: { label: true },
  });
  return Response.json(taskLabel, { status: 201 });
});

// DELETE /api/tasks/[id]/labels?label_id=X — etiketi görevden kaldır
export const DELETE = authed<Params>(async (request, { session, params }) => {
  const { task, access } = await requireTaskAccess(session.userId, toId(params.id, 'görev ID'));
  if (!access.permissions.has('task.update')) throw forbidden();
  const labelId = toId(new URL(request.url).searchParams.get('label_id'), 'etiket');
  await prisma.taskLabel.deleteMany({ where: { task_id: task.id, label_id: labelId } });
  return { success: true };
});
