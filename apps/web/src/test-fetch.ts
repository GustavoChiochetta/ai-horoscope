import { vi } from 'vitest';

type Reply = { status?: number; body?: unknown };
type Route = (body: unknown) => Reply | Promise<Reply>;

/** Replaces global fetch with a table of "METHOD /path" → reply. Returns the list of calls made. */
export function mockApi(routes: Record<string, Route | Reply>) {
  const calls: { key: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const path = url.replace(/^\/api/, '');
      const key = `${init.method ?? 'GET'} ${path.split('?')[0]}`;
      const body = init.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ key: `${init.method ?? 'GET'} ${path}`, body });
      const route = routes[key];
      const reply = typeof route === 'function' ? await route(body) : (route ?? { status: 404, body: { error: 'Not found' } });
      return new Response(reply.status === 204 ? null : JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 });
    }),
  );
  return calls;
}

export const COUNTRIES = [
  { code: 'BR', name: 'Brazil', dialCode: '55' },
  { code: 'IT', name: 'Italy', dialCode: '39' },
];

export const MILAN = { id: 3173435, name: 'Milan', region: 'Lombardy', country: 'Italy', lat: 45.46, lon: 9.19, timezone: 'Europe/Rome' };
