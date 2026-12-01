import { describe, expect, it } from 'vitest';
import { users } from '../db/schema.ts';
import { sidFrom, useTestApp, validSignup } from '../test/app.ts';

const { app, db } = useTestApp();
const signup = (payload: object) => app.inject({ method: 'POST', url: '/auth/signup', payload });

describe('POST /auth/signup', () => {
  it('creates the user with an argon2id hash and starts a session', async () => {
    const res = await signup(validSignup);
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ email: 'ana@example.com', firstName: 'Ana', phone: '+393401234567' });
    expect(res.json()).not.toHaveProperty('passwordHash');

    const [row] = await db.select().from(users);
    expect(row!.passwordHash).toMatch(/^\$argon2id\$/);
    expect(row!.termsAcceptedAt).toBeInstanceOf(Date);

    const cookie = String(res.headers['set-cookie']);
    expect(sidFrom(res.headers['set-cookie'])).toBeTruthy();
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\//);
  });

  it('marks the cookie Secure in production', async () => {
    process.env.NODE_ENV = 'production';
    try {
      const res = await signup(validSignup);
      expect(String(res.headers['set-cookie'])).toMatch(/Secure/);
    } finally {
      process.env.NODE_ENV = 'test';
    }
  });

  it('returns 400 with per-field errors for invalid input', async () => {
    const res = await signup({ ...validSignup, phone: '123', passwordConfirm: 'nope' });
    expect(res.statusCode).toBe(400);
    expect(Object.keys(res.json().fields)).toEqual(expect.arrayContaining(['phone']));
    expect(await db.select().from(users)).toEqual([]);
  });

  it('returns 409 for an email already registered, in any letter case', async () => {
    await signup(validSignup);
    const res = await signup({ ...validSignup, email: 'ANA@example.com', emailConfirm: 'ana@EXAMPLE.com' });
    expect(res.statusCode).toBe(409);
  });

  it.each(['application/x-www-form-urlencoded', 'text/plain'])('rejects %s bodies with 415', async (type) => {
    const res = await app.inject({ method: 'POST', url: '/auth/signup', headers: { 'content-type': type }, payload: 'email=a' });
    expect(res.statusCode).toBe(415);
  });
});
