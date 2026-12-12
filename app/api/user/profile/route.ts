import bcrypt from 'bcryptjs';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/app/lib/server/prisma';
import { authed, badRequest, conflict, forbidden, readJson, requiredText, text } from '@/app/lib/server/api';
import { publicUser } from '@/app/lib/server/users';
import { EMAIL_RE, normalizeEmail, passwordProblem } from '@/app/lib/validation';

// GET /api/user/profile
export const GET = authed(async (_request, { session }) => publicUser(session.userId));

// PUT /api/user/profile — ad, e-posta, telefon, biyografi ve (mevcut şifreyle) şifre değişikliği
export const PUT = authed(async (request, { session }) => {
  const body = await readJson(request);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.userId } });
  const data: Prisma.UserUpdateInput = {};

  if (body.name !== undefined) data.name = requiredText(body.name, 'Ad soyad', 100);
  if (body.bio !== undefined) data.bio = text(body.bio, { max: 500, field: 'Biyografi' });
  if (body.phone !== undefined) data.phone = text(body.phone, { max: 30, field: 'Telefon' });

  if (body.email !== undefined) {
    const email = normalizeEmail(requiredText(body.email, 'E-posta', 254));
    if (email !== user.email) {
      if (user.is_demo) throw forbidden('Demo hesabının e-postası değiştirilemez.');
      if (!EMAIL_RE.test(email)) throw badRequest('Geçerli bir e-posta adresi girin.');
      if (await prisma.user.findUnique({ where: { email } })) throw conflict('Bu e-posta adresi kullanımda.');
      data.email = email;
    }
  }

  if (body.newPassword !== undefined && body.newPassword !== '') {
    if (user.is_demo) throw forbidden('Demo hesabının şifresi değiştirilemez.');
    if (typeof body.currentPassword !== 'string' || !(await bcrypt.compare(body.currentPassword, user.password_hash))) {
      throw badRequest('Mevcut şifre hatalı.');
    }
    const problem = passwordProblem(String(body.newPassword));
    if (problem) throw badRequest(problem);
    data.password_hash = await bcrypt.hash(String(body.newPassword), 10);
  }

  await prisma.user.update({ where: { id: session.userId }, data });
  return { success: true, user: await publicUser(session.userId) };
});
