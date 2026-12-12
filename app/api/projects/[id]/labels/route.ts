import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, readJson, requiredText, toId } from '@/app/lib/server/api';
import { requireProjectAccess, requireProjectPermission } from '@/app/lib/server/access';

type Params = { id: string };

// GET /api/projects/[id]/labels
export const GET = authed<Params>(async (_request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectAccess(session.userId, projectId);
  return prisma.label.findMany({ where: { project_id: projectId }, orderBy: { name: 'asc' } });
});

// POST /api/projects/[id]/labels — yeni etiket
export const POST = authed<Params>(async (request, { session, params }) => {
  const projectId = toId(params.id, 'proje ID');
  await requireProjectPermission(session.userId, projectId, 'task.update');
  const body = await readJson(request);
  const color = typeof body.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.color) ? body.color : '#d4a72c';
  if (body.color !== undefined && color !== body.color) throw badRequest('Renk #RRGGBB biçiminde olmalı.');
  const label = await prisma.label.create({
    data: { project_id: projectId, name: requiredText(body.name, 'Etiket adı', 40), color },
  });
  return Response.json(label, { status: 201 });
});
