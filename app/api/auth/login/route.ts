import bcrypt from 'bcryptjs';
import { prisma } from '@/app/lib/server/prisma';
import { publicRoute, readJson, HttpError, badRequest } from '@/app/lib/server/api';
import { authCookie, createToken } from '@/app/lib/server/auth';
import { clearRateLimit, clientIp, hitRateLimit } from '@/app/lib/server/rate-limit';
import { normalizeEmail } from '@/app/lib/validation';
import { publicUser } from '@/app/lib/server/users';

// POST /api/auth/login
export const POST = publicRoute(async (request) => {
  const body = await readJson<{ email?: string; password?: string }>(request);
  if (typeof body.email !== 'string' || typeof body.password !== 'string' || !body.email || !body.password) {
    throw badRequest('E-posta ve şifre zorunludur.');
  }
  const email = normalizeEmail(body.email);

  const limitKey = `login:${email}:${clientIp(request)}`;
  const retryAfter = await hitRateLimit(limitKey);
  if (retryAfter !== null) {
    throw new HttpError(429, `Çok fazla başarısız deneme. ${Math.ceil(retryAfter / 60)} dakika sonra tekrar deneyin.`);
  }

  const user = await prisma.user.findFirst({ where: { email, deleted_at: null } });
  // Kullanıcı yoksa da bcrypt çalıştırılır; yanıt süresi e-postanın kayıtlı olup olmadığını ele vermesin.
  const hash = user?.password_hash ?? '$2b$10$BeM680Onc3FSAgeZCzNwnOYneZTTab99H/SIQ8keThar5ewzE8d2u';
  const valid = await bcrypt.compare(body.password, hash);
  if (!user || !valid) throw new HttpError(401, 'E-posta veya şifre hatalı.');

  await clearRateLimit(limitKey);
  await prisma.user.update({ where: { id: user.id }, data: { last_login_at: new Date() } });

  const token = await createToken({ userId: user.id, email: user.email, name: user.name });
  const response = Response.json(await publicUser(user.id));
  response.headers.set('Set-Cookie', authCookie(token));
  return response;
});
