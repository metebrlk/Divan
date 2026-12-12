import { timingSafeEqual } from 'crypto';
import { prisma } from '@/app/lib/server/prisma';
import { resetDemo } from '@/app/lib/server/demo';

export const maxDuration = 60;

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // tanımlı değilse uç nokta kapalı
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get('authorization') ?? '');
  return expected.length === received.length && timingSafeEqual(expected, received);
}

// GET /api/cron/reset-demo — Vercel Cron her gece çağırır (Authorization: Bearer CRON_SECRET)
export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  await resetDemo(prisma);
  return Response.json({ success: true, resetAt: new Date().toISOString() });
}
