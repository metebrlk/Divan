import { expect, request as pwRequest, type APIRequestContext } from '@playwright/test';

/** Her test kullanıcısı için ayrı çerez kavanozu ve ayrı IP (kayıt hız sınırına takılmamak için). */
export async function newClient(baseURL: string): Promise<APIRequestContext> {
  const ip = `10.${rand(255)}.${rand(255)}.${rand(255)}`;
  return pwRequest.newContext({ baseURL, extraHTTPHeaders: { 'x-forwarded-for': ip } });
}

function rand(n: number) {
  return Math.floor(Math.random() * n);
}

export const PASSWORD = 'Test1234!';

export async function register(api: APIRequestContext, name: string) {
  const email = `${name.toLowerCase().replace(/\s+/g, '.')}.${Date.now()}${rand(1000)}@test.divan`;
  const res = await api.post('/api/auth/register', { data: { name, email, password: PASSWORD } });
  expect(res.status(), await res.text()).toBe(201);
  const user = await res.json();
  return { ...user, email } as { id: number; name: string; email: string };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- testlerde yanıt gövdeleri serbest okunur
export async function json<T = any>(res: Awaited<ReturnType<APIRequestContext['get']>>, status = 200): Promise<T> {
  const body = await res.text();
  expect(res.status(), body).toBe(status);
  return JSON.parse(body) as T;
}
