import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { sidFrom, useTestApp, validSignup } from '../test/app.ts';

const logs: string[] = [];
const stream = new Writable({
  write(chunk, _enc, done) {
    logs.push(String(chunk));
    done();
  },
});

const { app } = useTestApp({ authRateLimitMax: 10, logger: { level: 'trace', stream } });

describe('auth security', () => {
  it('never returns the password hash and never logs passwords or tokens', async () => {
    const signup = await app.inject({ method: 'POST', url: '/auth/signup', payload: validSignup });
    const login = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: validSignup.email, password: validSignup.password } });
    const sid = sidFrom(login.headers['set-cookie'])!;
    const me = await app.inject({ method: 'GET', url: '/me', cookies: { sid } });

    for (const res of [signup, login, me]) {
      expect(res.body).not.toContain('$argon2id$');
      expect(res.body).not.toContain('passwordHash');
    }
    const logged = logs.join('');
    expect(logged.length).toBeGreaterThan(0);
    expect(logged).not.toContain(validSignup.password);
    expect(logged).not.toContain(sid);
  });

  it('returns 429 on the 11th auth request in a minute', async () => {
    // The first test already used 2 of the 10 allowed requests from this IP.
    const statuses: number[] = [];
    for (let i = 0; i < 9; i++) {
      const res = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: 'x@example.com', password: 'nope' } });
      statuses.push(res.statusCode);
    }
    expect(statuses.slice(0, 8).every((s) => s === 401)).toBe(true);
    expect(statuses[8]).toBe(429);
  });
});
