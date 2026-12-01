import { describe, expect, it } from 'vitest';
import { sessions } from '../db/schema.ts';
import { sidFrom, useTestApp, validSignup } from '../test/app.ts';

const { app, db } = useTestApp();

const login = (payload: object) => app.inject({ method: 'POST', url: '/auth/login', payload });
const me = (sid?: string) => app.inject({ method: 'GET', url: '/me', cookies: sid ? { sid } : {} });
const signupSid = async () =>
  sidFrom((await app.inject({ method: 'POST', url: '/auth/signup', payload: validSignup })).headers['set-cookie'])!;

describe('POST /auth/login', () => {
  it('logs in with the right password (email in any case) and issues a new session', async () => {
    const first = await signupSid();
    const res = await login({ email: 'ANA@example.com', password: 'correct horse' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ email: 'ana@example.com' });
    const sid = sidFrom(res.headers['set-cookie']);
    expect(sid).toBeTruthy();
    expect(sid).not.toBe(first);
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    await signupSid();
    const wrong = await login({ email: 'ana@example.com', password: 'wrong password' });
    const unknown = await login({ email: 'nobody@example.com', password: 'correct horse' });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.body).toBe(unknown.body);
    expect(wrong.headers['set-cookie']).toBeUndefined();
  });

  it('returns 400 for a malformed body', async () => {
    expect((await login({ email: 'x' })).statusCode).toBe(400);
  });
});

describe('GET /me', () => {
  it('returns the user for a valid session, without the password hash', async () => {
    const res = await me(await signupSid());
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ email: 'ana@example.com', lastName: 'Rossi' });
    expect(res.json()).not.toHaveProperty('passwordHash');
  });

  it('returns 401 without a cookie, with an unknown one, or after expiry', async () => {
    expect((await me()).statusCode).toBe(401);
    expect((await me('made-up')).statusCode).toBe(401);
    const sid = await signupSid();
    await db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) });
    expect((await me(sid)).statusCode).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  it('deletes the session server-side and clears the cookie', async () => {
    const sid = await signupSid();
    const res = await app.inject({ method: 'POST', url: '/auth/logout', cookies: { sid } });
    expect(res.statusCode).toBe(204);
    expect(String(res.headers['set-cookie'])).toMatch(/sid=;/);
    expect((await me(sid)).statusCode).toBe(401);
    expect(await db.select().from(sessions)).toEqual([]);
  });

  it('returns 204 without a session', async () => {
    expect((await app.inject({ method: 'POST', url: '/auth/logout' })).statusCode).toBe(204);
  });
});
