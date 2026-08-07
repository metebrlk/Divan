import { NextResponse } from 'next/server';
import { getClearAuthCookieHeader } from '@/app/lib/auth';

// POST /api/auth/logout
export async function POST() {
  const response = NextResponse.json({ success: true });
  response.headers.set('Set-Cookie', getClearAuthCookieHeader());
  return response;
}
