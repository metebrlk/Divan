import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getSession, type Session } from './auth';

/** Route handler'larından fırlatılıp tek bir yerde JSON yanıta çevrilen hata. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const badRequest = (message = 'Geçersiz istek') => new HttpError(400, message);
export const forbidden = (message = 'Bu işlem için yetkiniz yok') => new HttpError(403, message);
export const notFound = (message = 'Kayıt bulunamadı') => new HttpError(404, message);
export const conflict = (message: string) => new HttpError(409, message);

export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 });
    if (error.code === 'P2002') return NextResponse.json({ error: 'Bu kayıt zaten mevcut' }, { status: 409 });
    if (error.code === 'P2003') return NextResponse.json({ error: 'İlişkili kayıt bulunamadı' }, { status: 400 });
  }
  console.error('[api]', error);
  return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
}

type RouteContext<P> = { params: Promise<P> };
type Handler<P> = (request: Request, ctx: { session: Session; params: P }) => Promise<unknown>;
type PublicHandler<P> = (request: Request, ctx: { params: P }) => Promise<unknown>;

function toResponse(result: unknown): Response {
  return result instanceof Response ? result : NextResponse.json(result ?? { success: true });
}

/**
 * Oturum zorunlu route handler. Oturum yoksa 401 döner; fırlatılan HttpError'lar
 * ve Prisma hataları standart JSON hata yanıtına çevrilir.
 */
export function authed<P = Record<string, never>>(handler: Handler<P>) {
  return async (request: Request, ctx: RouteContext<P>): Promise<Response> => {
    try {
      const session = await getSession(request);
      if (!session) {
        return NextResponse.json({ error: 'Oturum açmanız gerekiyor' }, { status: 401 });
      }
      const params = (ctx?.params ? await ctx.params : {}) as P;
      return toResponse(await handler(request, { session, params }));
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** Oturum gerektirmeyen route handler (login, register vb.). */
export function publicRoute<P = Record<string, never>>(handler: PublicHandler<P>) {
  return async (request: Request, ctx: RouteContext<P>): Promise<Response> => {
    try {
      const params = (ctx?.params ? await ctx.params : {}) as P;
      return toResponse(await handler(request, { params }));
    } catch (error) {
      return errorResponse(error);
    }
  };
}

// ─── Girdi doğrulama yardımcıları ─────────────────────────

/** Pozitif tam sayı ID'yi doğrular; geçersizse 400 fırlatır. */
export function toId(value: unknown, field = 'id'): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(n) || n <= 0) throw badRequest(`Geçersiz ${field}`);
  return n;
}

export function optionalId(value: unknown, field = 'id'): number | null {
  if (value === undefined || value === null || value === '') return null;
  return toId(value, field);
}

export function toIdList(value: unknown, field = 'id listesi'): number[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw badRequest(`Geçersiz ${field}`);
  return Array.from(new Set(value.map((v) => toId(v, field))));
}

export async function readJson<T = Record<string, unknown>>(request: Request): Promise<T> {
  try {
    const data = await request.json();
    if (!data || typeof data !== 'object') throw new Error();
    return data as T;
  } catch {
    throw badRequest('İstek gövdesi geçerli bir JSON değil');
  }
}

interface TextOptions {
  required?: boolean;
  max?: number;
  field?: string;
}

/** Metni kırpar, uzunluk sınırını uygular. Boş ve zorunlu değilse null döner. */
export function text(value: unknown, { required = false, max = 2000, field = 'alan' }: TextOptions = {}): string | null {
  if (value === undefined || value === null) {
    if (required) throw badRequest(`${field} zorunludur`);
    return null;
  }
  if (typeof value !== 'string') throw badRequest(`${field} metin olmalıdır`);
  const trimmed = value.trim();
  if (!trimmed) {
    if (required) throw badRequest(`${field} zorunludur`);
    return null;
  }
  if (trimmed.length > max) throw badRequest(`${field} en fazla ${max} karakter olabilir`);
  return trimmed;
}

export function requiredText(value: unknown, field: string, max = 2000): string {
  return text(value, { required: true, max, field }) as string;
}

export function toDate(value: unknown, field = 'tarih'): Date | null {
  if (value === undefined || value === null || value === '') return null;
  const date = new Date(value as string);
  if (Number.isNaN(date.getTime())) throw badRequest(`Geçersiz ${field}`);
  const year = date.getUTCFullYear();
  if (year < 2000 || year > 2100) throw badRequest(`Geçersiz ${field}`);
  return date;
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw badRequest(`Geçersiz ${field}`);
  }
  return value as T;
}
