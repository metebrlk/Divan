import { prisma } from './prisma';

// Sunucusuz ortamda bellek içi sayaç her örnekte sıfırlanacağı için
// deneme sayısı veritabanında tutulur (sabit pencere).

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

/** Pencere içindeki deneme sayısını artırır. Sınır aşıldıysa kalan bekleme süresini (sn) döner. */
export async function hitRateLimit(
  key: string,
  { windowMs = WINDOW_MS, max = MAX_ATTEMPTS }: { windowMs?: number; max?: number } = {},
): Promise<number | null> {
  const now = new Date();
  const existing = await prisma.loginAttempt.findUnique({ where: { key } });

  if (!existing || now.getTime() - existing.window_start.getTime() > windowMs) {
    await prisma.loginAttempt.upsert({
      where: { key },
      create: { key, count: 1, window_start: now },
      update: { count: 1, window_start: now },
    });
    return null;
  }

  if (existing.count >= max) {
    return Math.ceil((existing.window_start.getTime() + windowMs - now.getTime()) / 1000);
  }

  await prisma.loginAttempt.update({ where: { key }, data: { count: { increment: 1 } } });
  return null;
}

export async function clearRateLimit(key: string): Promise<void> {
  await prisma.loginAttempt.deleteMany({ where: { key } });
}

/** Sayacı artırmadan penceredeki kullanım sayısını döner. */
export async function rateLimitUsage(key: string, windowMs = WINDOW_MS): Promise<number> {
  const existing = await prisma.loginAttempt.findUnique({ where: { key } });
  if (!existing || Date.now() - existing.window_start.getTime() > windowMs) return 0;
  return existing.count;
}

/** Başarısız (ör. zaman aşımına uğrayan) bir isteğin hakkını geri verir. */
export async function refundRateLimit(key: string): Promise<void> {
  await prisma.loginAttempt.updateMany({ where: { key, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}
