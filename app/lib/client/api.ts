// İstemci tarafı fetch yardımcıları. Hata yanıtlarında sunucunun Türkçe mesajını taşıyan ApiError fırlatır.

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface RequestOptions {
  /** Bu süre (ms) dolunca istek iptal edilir ve anlaşılır bir hata fırlatılır. */
  timeoutMs?: number;
}

async function request<T>(method: string, url: string, body?: unknown, { timeoutMs }: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      cache: 'no-store',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined,
    });
  } catch (error) {
    if (error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new ApiError(408, 'Sunucu zamanında yanıt vermedi. Biraz sonra tekrar deneyin.');
    }
    throw new ApiError(0, 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.');
  }
  if (res.status === 401 && typeof window !== 'undefined' && !url.startsWith('/api/auth/')) {
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const fallback = res.status === 504 ? 'Sunucu zamanında yanıt vermedi. Biraz sonra tekrar deneyin.' : 'Beklenmeyen bir hata oluştu';
    throw new ApiError(res.status, (data && data.error) || fallback);
  }
  return data as T;
}

// Sayfalar arası gidip gelirken son yanıtı hemen göstermek için bellek içi önbellek
// (stale-while-revalidate): sayfa açılır açılmaz önbellekteki veri çizilir, taze veri
// arkadan gelir. Yalnızca tarayıcıda tutulur; sunucuda istekler arası paylaşılmaz.
const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();
const isBrowser = typeof window !== 'undefined';

function get<T>(url: string): Promise<T> {
  const pending = inflight.get(url);
  if (pending) return pending as Promise<T>;
  const promise = request<T>('GET', url)
    .then((data) => {
      if (isBrowser) cache.set(url, data);
      return data;
    })
    .finally(() => inflight.delete(url));
  if (isBrowser) inflight.set(url, promise);
  return promise;
}

export const api = {
  get: <T = unknown>(url: string) => get<T>(url),
  /** Önbellekteki son yanıt (yoksa undefined). İlk çizimde bekletmeden göstermek için. */
  peek: <T = unknown>(url: string): T | undefined => cache.get(url) as T | undefined,
  /** Yerelde güncellenen veriyi önbelleğe yazar; geri dönüldüğünde eski hâli görünmesin. */
  prime: (url: string, data: unknown) => {
    if (isBrowser) cache.set(url, data);
  },
  /** Bağlantının üstüne gelince veriyi önceden ısıtır; hata sessizce yutulur. */
  prefetch: (...urls: string[]) => {
    for (const url of urls) if (!cache.has(url)) get(url).catch(() => undefined);
  },
  clearCache: () => cache.clear(),
  post: <T = unknown>(url: string, body?: unknown, options?: RequestOptions) => request<T>('POST', url, body ?? {}, options),
  put: <T = unknown>(url: string, body?: unknown) => request<T>('PUT', url, body ?? {}),
  patch: <T = unknown>(url: string, body?: unknown) => request<T>('PATCH', url, body ?? {}),
  delete: <T = unknown>(url: string) => request<T>('DELETE', url),
};

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu';
}
