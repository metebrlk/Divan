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
export async function hitRateLimit(key: string): Promise<number | null> {
  const now = new Date();
  const existing = await prisma.loginAttempt.findUnique({ where: { key } });

  if (!existing || now.getTime() - existing.window_start.getTime() > WINDOW_MS) {
    await prisma.loginAttempt.upsert({
      where: { key },
      create: { key, count: 1, window_start: now },
      update: { count: 1, window_start: now },
    });
    return null;
  }

  if (existing.count >= MAX_ATTEMPTS) {
    return Math.ceil((existing.window_start.getTime() + WINDOW_MS - now.getTime()) / 1000);
  }

  await prisma.loginAttempt.update({ where: { key }, data: { count: { increment: 1 } } });
  return null;
}

export async function clearRateLimit(key: string): Promise<void> {
  await prisma.loginAttempt.deleteMany({ where: { key } });
}
