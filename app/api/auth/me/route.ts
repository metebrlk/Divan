import { authed, notFound } from '@/app/lib/server/api';
import { publicUser } from '@/app/lib/server/users';

// GET /api/auth/me — oturumdaki kullanıcı
export const GET = authed(async (_request, { session }) => {
  const user = await publicUser(session.userId);
  if (!user) throw notFound('Kullanıcı bulunamadı');
  return user;
});
