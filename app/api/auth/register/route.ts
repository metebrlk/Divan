import bcrypt from 'bcryptjs';
import { prisma } from '@/app/lib/server/prisma';
import { publicRoute, readJson, requiredText, text, badRequest, conflict, HttpError } from '@/app/lib/server/api';
import { authCookie, createToken } from '@/app/lib/server/auth';
import { clientIp, hitRateLimit } from '@/app/lib/server/rate-limit';
import { EMAIL_RE, normalizeEmail, passwordProblem } from '@/app/lib/validation';
import { publicUser } from '@/app/lib/server/users';

// POST /api/auth/register — hesap oluşturur ve doğrudan oturum açar
export const POST = publicRoute(async (request) => {
  const body = await readJson(request);
  const name = requiredText(body.name, 'Ad soyad', 100);
  const email = normalizeEmail(requiredText(body.email, 'E-posta', 254));
  const phone = text(body.phone, { max: 30, field: 'Telefon' });
  const password = typeof body.password === 'string' ? body.password : '';

  if (!EMAIL_RE.test(email)) throw badRequest('Geçerli bir e-posta adresi girin.');
  const problem = passwordProblem(password);
  if (problem) throw badRequest(problem);

  if ((await hitRateLimit(`register:${clientIp(request)}`)) !== null) {
    throw new HttpError(429, 'Çok fazla kayıt denemesi. Biraz sonra tekrar deneyin.');
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw conflict('Bu e-posta adresi zaten kayıtlı.');

  const user = await prisma.user.create({
    data: { name, email, phone, password_hash: await bcrypt.hash(password, 10) },
  });

  const token = await createToken({ userId: user.id, email: user.email, name: user.name });
  const response = Response.json(await publicUser(user.id), { status: 201 });
  response.headers.set('Set-Cookie', authCookie(token));
  return response;
});
