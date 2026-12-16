import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE, verifyToken } from '@/app/lib/server/auth';

// İyimser oturum kontrolü: oturumsuz sayfa isteklerini /login'e yönlendirir, API'ye 401 döner.
// Asıl yetkilendirme her route handler'da (app/lib/server/access.ts) yapılır.

const PUBLIC_PAGES = ['/login', '/register'];
// Giriş gerektirmeyen sayfalar (oturum açıkken de olduğu gibi gösterilir)
const OPEN_PAGES = ['/share/'];
const PUBLIC_API = ['/api/auth/login', '/api/auth/register', '/api/auth/demo', '/api/cron/'];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname.startsWith('/api/');

  if (PUBLIC_API.some((p) => pathname.startsWith(p)) || OPEN_PAGES.some((p) => pathname.startsWith(p))) return NextResponse.next();

  const token = request.cookies.get(AUTH_COOKIE)?.value;
  const session = token ? await verifyToken(token) : null;

  if (PUBLIC_PAGES.includes(pathname)) {
    // Oturumu açık kullanıcı giriş sayfasına gelirse doğrudan uygulamaya
    return session ? NextResponse.redirect(new URL('/dashboard', request.url)) : NextResponse.next();
  }

  if (session) return NextResponse.next();

  if (isApi) return NextResponse.json({ error: 'Oturum açmanız gerekiyor' }, { status: 401 });
  const login = new URL('/login', request.url);
  if (pathname !== '/' && pathname !== '/dashboard') login.searchParams.set('next', pathname + search);
  const response = NextResponse.redirect(login);
  if (token) response.cookies.delete(AUTH_COOKIE);
  return response;
}

export const config = {
  // Statik dosyalar, PWA dosyaları ve ikonlar proxy'den geçmez
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|icons/|brand/|robots.txt).*)'],
};
