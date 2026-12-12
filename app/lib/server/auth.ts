import { SignJWT, jwtVerify } from 'jose';

export const AUTH_COOKIE = 'auth_token';
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 gün

export interface Session {
  userId: number;
  email: string;
  name: string;
}

function secretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET tanımlı değil ya da 32 karakterden kısa.');
  }
  return new TextEncoder().encode(secret);
}

export async function createToken(session: Session): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_TTL_SECONDS}s`)
    .sign(secretKey());
}

export async function verifyToken(token: string): Promise<Session | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (typeof payload.userId !== 'number') return null;
    return { userId: payload.userId, email: String(payload.email), name: String(payload.name) };
  } catch {
    return null;
  }
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return undefined;
}

/** İstekteki HttpOnly çerezden oturumu çözer. Kimlik her zaman buradan alınır, istek gövdesinden asla. */
export async function getSession(request: Request): Promise<Session | null> {
  const token = readCookie(request, AUTH_COOKIE);
  return token ? verifyToken(token) : null;
}

export function authCookie(token: string): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${AUTH_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TOKEN_TTL_SECONDS}${secure}`;
}

export function clearAuthCookie(): string {
  return `${AUTH_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
