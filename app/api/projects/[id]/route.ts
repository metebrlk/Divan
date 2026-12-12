import { prisma } from '@/app/lib/server/prisma';
import { authed, oneOf, readJson, requiredText, text, toId } from '@/app/lib/server/api';
import { requireProjectAccess, requireProjectPermission, serializeAccess } from '@/app/lib/server/access';

type Params = { id: string };

// GET /api/projects/[id] — proje bilgisi ve oturumdaki kullanıcının projedeki yetkileri
export const GET = authed<Params>(async (_request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  const access = await requireProjectAccess(session.userId, projectId);
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    include: {
      team: { select: { id: true, name: true } },
      creator: { select: { id: true, name: true } },
    },
  });
  return { ...project, access: serializeAccess(access) };
});

// PUT /api/projects/[id] — ad, açıklama, görünürlük
export const PUT = authed<Params>(async (request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectPermission(session.userId, projectId, 'project.update');
  const body = await readJson(request);
  return prisma.project.update({
    where: { id: projectId },
    data: {
      name: requiredText(body.name, 'Proje adı', 100),
      description: text(body.description, { max: 2000, field: 'Açıklama' }),
      ...(body.visibility !== undefined && {
        visibility: oneOf(body.visibility, ['public', 'private'] as const, 'görünürlük'),
      }),
    },
  });
});

// DELETE /api/projects/[id] — projeyi ve görevlerini yumuşak siler
export const DELETE = authed<Params>(async (_request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectPermission(session.userId, projectId, 'project.delete');
  const now = new Date();
  await prisma.$transaction([
    prisma.task.updateMany({ where: { project_id: projectId, deleted_at: null }, data: { deleted_at: now } }),
    prisma.project.update({ where: { id: projectId }, data: { deleted_at: now } }),
  ]);
  return { success: true };
});
