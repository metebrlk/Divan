import { timingSafeEqual } from 'crypto';
import { prisma } from '@/app/lib/server/prisma';
import { DEMO_EMAIL, resetDemo } from '@/app/lib/server/demo';

export const maxDuration = 60;

// En sık bu aralıkta bir sıfırlama yapılır (gizli anahtar tanımlı değilse).
const MIN_INTERVAL_MS = 20 * 60 * 60 * 1000;

function hasValidSecret(request: Request, secret: string) {
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get('authorization') ?? '');
  return expected.length === received.length && timingSafeEqual(expected, received);
}

// GET /api/cron/reset-demo — Vercel Cron her gece çağırır.
// CRON_SECRET tanımlıysa yalnızca `Authorization: Bearer CRON_SECRET` kabul edilir.
// Tanımlı değilse uç nokta açıktır ama yalnızca demo verisine dokunduğu ve
// 20 saatte en fazla bir kez çalıştığı için kötüye kullanılamaz.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    if (!hasValidSecret(request, secret)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  } else {
    const demo = await prisma.user.findUnique({ where: { email: DEMO_EMAIL }, select: { created_at: true } });
    if (demo && Date.now() - demo.created_at.getTime() < MIN_INTERVAL_MS) {
      return Response.json({ success: true, skipped: true, lastResetAt: demo.created_at.toISOString() });
    }
  }
  await resetDemo(prisma);
  return Response.json({ success: true, resetAt: new Date().toISOString() });
}
