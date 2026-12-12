import { clearAuthCookie } from '@/app/lib/server/auth';

// POST /api/auth/logout
export async function POST() {
  const response = Response.json({ success: true });
  response.headers.set('Set-Cookie', clearAuthCookie());
  return response;
}
