import { afterAll } from 'vitest';
import { buildApp } from '../app.ts';
import { useTestDb } from './db.ts';

export const WEB_ORIGIN = 'http://localhost:5173';

export const validSignup = {
  email: 'Ana@Example.com',
  emailConfirm: 'ana@example.com',
  phone: '+393401234567',
  firstName: 'Ana',
  lastName: 'Rossi',
  password: 'correct horse',
  passwordConfirm: 'correct horse',
  acceptTerms: true,
};

/** App wired to the test database; tables are emptied before every test. */
export function useTestApp(opts: Partial<Parameters<typeof buildApp>[0]> = {}) {
  const db = useTestDb();
  const app = buildApp({ webOrigin: WEB_ORIGIN, db, authRateLimitMax: 1000, ...opts });
  afterAll(() => app.close());
  return { app, db };
}

export const sidFrom = (setCookie: string | string[] | undefined) =>
  /sid=([^;]+)/.exec(([] as string[]).concat(setCookie ?? []).join('\n'))?.[1];
