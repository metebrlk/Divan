import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, forbidden, readJson, toId } from '@/app/lib/server/api';
import { requireTaskAccess } from '@/app/lib/server/access';
import { logActivity, taskInclude } from '@/app/lib/server/projects';
import { MAX_DEPENDENCIES, wouldCreateCycle, type DependencyEdge } from '@/app/lib/dependencies';

type Params = { id: string };

async function editable(userId: number, id: string) {
  const { task, access } = await requireTaskAccess(userId, toId(id, 'görev ID'));
  if (!access.permissions.has('task.update')) throw forbidden('Bağımlılıkları düzenleme yetkiniz yok.');
  return task;
}

// POST /api/tasks/[id]/dependencies — { depends_on_id }: bu görev, o görev bitmeden başlayamaz
export const POST = authed<Params>(async (request, { session, params }) => {
  const task = await editable(session.userId, params.id);
  const body = await readJson(request);
  const dependsOnId = toId(body.depends_on_id, 'bağımlı görev');

  const blocker = await prisma.task.findFirst({ where: { id: dependsOnId, project_id: task.project_id, deleted_at: null } });
  if (!blocker) throw badRequest('Görev bu projede bulunamadı.');

  const edges = await prisma.taskDependency.findMany({
    where: { task: { project_id: task.project_id } },
    select: { task_id: true, depends_on_id: true },
  });
  if (edges.some((e) => e.task_id === task.id && e.depends_on_id === dependsOnId)) throw badRequest('Bu bağımlılık zaten var.');
  if (edges.filter((e) => e.task_id === task.id).length >= MAX_DEPENDENCIES) throw badRequest(`En fazla ${MAX_DEPENDENCIES} bağımlılık eklenebilir.`);
  const pairs: DependencyEdge[] = edges.map((e) => [e.task_id, e.depends_on_id]);
  if (wouldCreateCycle(pairs, task.id, dependsOnId)) throw badRequest('Bu bağımlılık bir döngü oluşturur.');

  await prisma.taskDependency.create({ data: { task_id: task.id, depends_on_id: dependsOnId } });
  await logActivity(task.project_id, session.userId, 'TASK_UPDATED', `${session.name}, "${task.title}" görevini "${blocker.title}" görevine bağladı.`);
  return Response.json(await prisma.task.findUniqueOrThrow({ where: { id: task.id }, include: taskInclude }), { status: 201 });
});

// DELETE /api/tasks/[id]/dependencies?depends_on_id=… — bağımlılığı kaldır
export const DELETE = authed<Params>(async (request, { session, params }) => {
  const task = await editable(session.userId, params.id);
  const dependsOnId = toId(new URL(request.url).searchParams.get('depends_on_id'), 'bağımlı görev');
  await prisma.taskDependency.deleteMany({ where: { task_id: task.id, depends_on_id: dependsOnId } });
  return prisma.task.findUniqueOrThrow({ where: { id: task.id }, include: taskInclude });
});
