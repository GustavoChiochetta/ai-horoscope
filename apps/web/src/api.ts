// All API calls go through Vite's /api proxy (same origin), so the session cookie is sent automatically.

export type FieldErrors = Record<string, string[] | undefined>;

export class ApiError extends Error {
  status: number;
  fields: FieldErrors;
  constructor(status: number, message: string, fields: FieldErrors = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Something went wrong', data?.fields);
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
};

// Response shapes of the endpoints the web uses.
export type User = { id: string; email: string; phone: string; firstName: string; lastName: string };
export type Place = { id: number; name: string; region: string | null; country: string | null; timezone: string };
export type Country = { code: string; name: string; dialCode: string };
export type OrderStatus = { id: string; status: 'pending' | 'paid' | 'failed'; placeLabel: string };
