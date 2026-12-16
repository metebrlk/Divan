import { prisma } from '@/app/lib/server/prisma';
import { authed, readJson, toId } from '@/app/lib/server/api';
import { requireProjectAccess } from '@/app/lib/server/access';
import { taskInclude } from '@/app/lib/server/projects';
import { createTask } from '@/app/lib/server/tasks';

type Params = { id: string };

// GET /api/projects/[id]/tasks — projedeki tüm görevler
export const GET = authed<Params>(async (_request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectAccess(session.userId, projectId);
  return prisma.task.findMany({
    where: { project_id: projectId, deleted_at: null },
    include: taskInclude,
    orderBy: [{ position: { sort: 'asc', nulls: 'last' } }, { created_at: 'asc' }],
  });
});

// POST /api/projects/[id]/tasks — görev oluştur
export const POST = authed<Params>(async (request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  const access = await requireProjectAccess(session.userId, projectId);
  const task = await createTask(projectId, { userId: session.userId, name: session.name }, access, await readJson(request));
  return Response.json(task, { status: 201 });
});
