import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, notFound, optionalId, readJson } from '@/app/lib/server/api';
import { syncDeadlineNotifications } from '@/app/lib/server/notify';

// GET /api/notifications — bildirimlerim (son 100). Yaklaşan/geciken görev bildirimleri burada üretilir.
export const GET = authed(async (_request, { session }) => {
  await syncDeadlineNotifications(session.userId);
  return prisma.notification.findMany({
    where: { user_id: session.userId },
    orderBy: { created_at: 'desc' },
    take: 100,
  });
});

// PATCH /api/notifications — { notificationId } ya da { markAll: true }
export const PATCH = authed(async (request, { session }) => {
  const body = await readJson(request);
  if (body.markAll === true) {
    const result = await prisma.notification.updateMany({
      where: { user_id: session.userId, is_read: false },
      data: { is_read: true },
    });
    return { success: true, count: result.count };
  }
  const id = optionalId(body.notificationId, 'bildirim');
  if (!id) throw badRequest('notificationId ya da markAll gerekli.');
  const result = await prisma.notification.updateMany({ where: { id, user_id: session.userId }, data: { is_read: true } });
  if (result.count === 0) throw notFound('Bildirim bulunamadı');
  return { success: true };
});

// DELETE /api/notifications?id=X  |  ?read=all (okunmuşların hepsi)
export const DELETE = authed(async (request, { session }) => {
  const params = new URL(request.url).searchParams;
  if (params.get('read') === 'all') {
    const result = await prisma.notification.deleteMany({ where: { user_id: session.userId, is_read: true } });
    return { success: true, count: result.count };
  }
  const id = optionalId(params.get('id'), 'bildirim');
  if (!id) throw badRequest('id gerekli.');
  const result = await prisma.notification.deleteMany({ where: { id, user_id: session.userId } });
  if (result.count === 0) throw notFound('Bildirim bulunamadı');
  return { success: true };
});
