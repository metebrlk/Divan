import { prisma } from '@/app/lib/server/prisma';
import { HttpError, publicRoute } from '@/app/lib/server/api';
import { authCookie, createToken } from '@/app/lib/server/auth';
import { DEMO_EMAIL } from '@/app/lib/server/demo';
import { publicUser } from '@/app/lib/server/users';

// POST /api/auth/demo — şifre yazmadan demo hesabıyla giriş
export const POST = publicRoute(async () => {
  const user = await prisma.user.findFirst({ where: { email: DEMO_EMAIL, is_demo: true, deleted_at: null } });
  if (!user) throw new HttpError(503, 'Demo hesabı henüz hazır değil.');
  const token = await createToken({ userId: user.id, email: user.email, name: user.name });
  const response = Response.json(await publicUser(user.id));
  response.headers.set('Set-Cookie', authCookie(token));
  return response;
});
