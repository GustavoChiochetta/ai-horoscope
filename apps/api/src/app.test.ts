import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { buildApp } from './app.ts';
import { fakePayments, fakeQueue, useTestApp, WEB_ORIGIN } from './test/app.ts';

describe('api', () => {
  const { app, db } = useTestApp();

  it('GET /health returns ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('sets security headers and restricts CORS to the web origin', async () => {
    const res = await app.inject({ method: 'GET', url: '/health', headers: { origin: WEB_ORIGIN } });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['access-control-allow-origin']).toBe(WEB_ORIGIN);
  });

  it('hides internal errors behind a generic 500 and keeps their details out of logs', async () => {
    const logs: string[] = [];
    const stream = new Writable({ write: (chunk, _enc, done) => (logs.push(String(chunk)), done()) });
    const other = buildApp({ webOrigin: WEB_ORIGIN, db, payments: fakePayments().payments, queue: fakeQueue().queue, logger: { stream } });
    other.get('/boom', async () => {
      throw new Error('ana@example.com $argon2id$');
    });
    const res = await other.inject({ method: 'GET', url: '/boom' });
    await other.close();
    expect(res.statusCode).toBe(500);
    expect(res.body).not.toContain('ana@example.com');
    expect(logs.join('')).toContain('unhandled error');
    expect(logs.join('')).not.toContain('ana@example.com');
  });

  it('turns errors from libraries that carry an HTTP status into a generic 500', async () => {
    const other = buildApp({ webOrigin: WEB_ORIGIN, db, payments: fakePayments().payments, queue: fakeQueue().queue, logger: false });
    other.get('/lib', async () => {
      throw Object.assign(new Error('provider detail'), { statusCode: 401 });
    });
    const res = await other.inject({ method: 'GET', url: '/lib' });
    await other.close();
    expect(res.statusCode).toBe(500);
    expect(res.body).not.toContain('provider detail');
  });
});
