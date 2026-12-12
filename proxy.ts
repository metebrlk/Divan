import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is not defined');
}
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET);

const COOKIE_NAME = 'auth_token';

// Korumasız sayfalar (giriş yapmadan erişilebilir)
const PUBLIC_PATHS = ['/login', '/register', '/api/auth/login', '/api/auth/register'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public path'lere izin ver
  if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Cron endpoint'leri çerez yerine CRON_SECRET ile korunur (bkz. app/api/cron/*)
  if (pathname.startsWith('/api/cron/')) {
    return NextResponse.next();
  }

  // Statik dosyalara (_next, favicon, logo vb.) izin ver
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/logo') ||
    pathname.endsWith('.svg') ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.jpg') ||
    pathname.endsWith('.jpeg') ||
    pathname.endsWith('.ico')
  ) {
    return NextResponse.next();
  }

  // Cookie'den token al
  const token = request.cookies.get(COOKIE_NAME)?.value;

  if (!token) {
    // API isteklerinde 401 döndür
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    // Sayfa isteklerinde login'e yönlendir
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Token'ı doğrula
  try {
    await jwtVerify(token, JWT_SECRET);
    return NextResponse.next();
  } catch {
    // Geçersiz token — cookie'yi temizle ve login'e at
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
    }
    const response = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.delete(COOKIE_NAME);
    return response;
  }
}

// Hangi path'lere uygulanacağını belirle
export const config = {
  matcher: [
    /*
     * Tüm rotaları kapsa, sadece şunları hariç tut:
     * - _next/static (statik dosyalar)
     * - _next/image (resim optimizasyonu)
     * - favicon.ico
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
