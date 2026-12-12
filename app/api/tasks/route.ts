import { prisma } from '@/app/lib/server/prisma';
import { authed, optionalId, readJson, toId } from '@/app/lib/server/api';
import { requireProjectAccess, visibleProjectsWhere } from '@/app/lib/server/access';
import { taskInclude } from '@/app/lib/server/projects';
import { createTask } from '@/app/lib/server/tasks';

// GET /api/tasks[?projectId=X] — oturumdaki kullanıcıya (ya da ekibine) atanmış görevler
export const GET = authed(async (request, { session }) => {
  const projectId = optionalId(new URL(request.url).searchParams.get('projectId'), 'proje');
  const uid = session.userId;
  return prisma.task.findMany({
    where: {
      deleted_at: null,
      ...(projectId && { project_id: projectId }),
      project: visibleProjectsWhere(uid),
      OR: [
        { assignees: { some: { user_id: uid } } },
        { assigned_teams: { some: { team: { members: { some: { user_id: uid } } } } } },
      ],
    },
    include: taskInclude,
    orderBy: [{ due_date: { sort: 'asc', nulls: 'last' } }, { created_at: 'desc' }],
  });
});

// POST /api/tasks — görev oluştur (gövdede project_id ile)
export const POST = authed(async (request, { session }) => {
  const body = await readJson(request);
  const projectId = toId(body.project_id, 'proje');
  const access = await requireProjectAccess(session.userId, projectId);
  const task = await createTask(projectId, { userId: session.userId, name: session.name }, access, body);
  return Response.json(task, { status: 201 });
});
