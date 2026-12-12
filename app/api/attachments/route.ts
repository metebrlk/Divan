import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, forbidden, notFound, oneOf, readJson, requiredText, toId } from '@/app/lib/server/api';
import { requireTaskAccess } from '@/app/lib/server/access';

// Ekler dosya değil bağlantıdır (Drive, Figma, GitHub vb.); depolama gerektirmez.
// Şimdilik yalnızca görevlere eklenebilir.

function parseUrl(value: unknown) {
  const raw = requiredText(value, 'Bağlantı', 2000);
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error();
    return url.toString();
  } catch {
    throw badRequest('Bağlantı http:// ya da https:// ile başlayan geçerli bir adres olmalı.');
  }
}

// GET /api/attachments?entity_type=task&entity_id=X
export const GET = authed(async (request, { session }) => {
  const params = new URL(request.url).searchParams;
  oneOf(params.get('entity_type'), ['task'] as const, 'ek türü');
  const { task } = await requireTaskAccess(session.userId, toId(params.get('entity_id'), 'görev'));
  return prisma.attachment.findMany({
    where: { entity_type: 'task', entity_id: task.id },
    include: { uploader: { select: { id: true, name: true } } },
    orderBy: { uploaded_at: 'desc' },
  });
});

// POST /api/attachments — { entity_type: 'task', entity_id, file_url }
export const POST = authed(async (request, { session }) => {
  const body = await readJson(request);
  oneOf(body.entity_type, ['task'] as const, 'ek türü');
  const { task, access } = await requireTaskAccess(session.userId, toId(body.entity_id, 'görev'));
  if (!access.permissions.has('attachment.upload')) throw forbidden('Bu göreve bağlantı ekleme yetkiniz yok.');

  const attachment = await prisma.attachment.create({
    data: { entity_type: 'task', entity_id: task.id, file_url: parseUrl(body.file_url), uploaded_by: session.userId },
    include: { uploader: { select: { id: true, name: true } } },
  });
  return Response.json(attachment, { status: 201 });
});

// DELETE /api/attachments?id=X — ekleyen kişi ya da görev düzenleme yetkisi olan
export const DELETE = authed(async (request, { session }) => {
  const id = toId(new URL(request.url).searchParams.get('id'), 'ek');
  const attachment = await prisma.attachment.findUnique({ where: { id } });
  if (!attachment || attachment.entity_type !== 'task') throw notFound('Ek bulunamadı');
  const { access } = await requireTaskAccess(session.userId, attachment.entity_id);
  if (attachment.uploaded_by !== session.userId && !access.permissions.has('task.update')) throw forbidden();
  await prisma.attachment.delete({ where: { id } });
  return { success: true };
});
