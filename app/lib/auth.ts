import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is not defined');
}
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET);

const COOKIE_NAME = 'auth_token';
const TOKEN_EXPIRY = '7d'; // 7 gün

export interface AuthPayload {
  userId: number;
  email: string;
  name: string;
}

/**
 * JWT token oluştur
 */
export async function createToken(payload: AuthPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(TOKEN_EXPIRY)
    .sign(JWT_SECRET);
}

/**
 * JWT token doğrula ve payload döndür
 */
export async function verifyToken(token: string): Promise<AuthPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as unknown as AuthPayload;
  } catch {
    return null;
  }
}

/**
 * Cookie'den mevcut kullanıcıyı al (Server Component / API Route)
 */
export async function getCurrentUser(): Promise<AuthPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

/**
 * Request header'ından token al ve doğrula (API Route için)
 */
export async function getUserFromRequest(request: NextRequest | Request): Promise<AuthPayload | null> {
  // Önce cookie'den dene
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
  const token = match?.[1];
  
  if (!token) return null;
  return verifyToken(token);
}

/**
 * Auth cookie set etmek için Set-Cookie header'ı oluştur
 */
export function getAuthCookieHeader(token: string): string {
  const isProduction = process.env.NODE_ENV === 'production';
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}${isProduction ? '; Secure' : ''}`;
}

/**
 * Auth cookie silmek için Set-Cookie header'ı oluştur
 */
export function getClearAuthCookieHeader(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

/**
 * Oturum yoksa döndürülecek standart 401 yanıtı
 */
export function unauthorizedResponse() {
  return Response.json({ error: 'Oturum açmanız gerekiyor' }, { status: 401 });
}
