import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { orders, users } from '../db/schema.ts';
import { ADMIN1, CITIES, COUNTRIES } from '../places/fixtures.ts';
import { parseAdmin1, parseCities, parseCountries } from '../places/geonames.ts';
import { savePlaces } from '../places/import.ts';
import { sidFrom, useTestApp, validSignup } from '../test/app.ts';

const { app, db, checkouts, payments } = useTestApp();

// Simulates Stripe rejecting the request the way the SDK does (an error that carries an HTTP status).
function useFailingCheckout() {
  const original = payments.createCheckout;
  payments.createCheckout = async () => {
    throw Object.assign(new Error('Invalid API Key provided: sk_test_****'), { name: 'StripeAuthenticationError', statusCode: 401 });
  };
  return { restore: () => (payments.createCheckout = original) };
}
const MILAN = 3173435;
const birth = { birthDate: '1990-07-15', birthTime: '14:30', placeId: MILAN };

beforeEach(async () => {
  checkouts.length = 0;
  await savePlaces(db, parseCities(CITIES, parseAdmin1(ADMIN1)), parseCountries(COUNTRIES));
});

async function signup(patch: object = {}) {
  const res = await app.inject({ method: 'POST', url: '/auth/signup', payload: { ...validSignup, ...patch } });
  return sidFrom(res.headers['set-cookie'])!;
}
const createOrder = (sid: string | undefined, payload: object) =>
  app.inject({ method: 'POST', url: '/orders', payload, cookies: sid ? { sid } : {} });

describe('POST /orders', () => {
  it('creates a pending EUR order with a birth snapshot and UTC time, and returns the checkout URL', async () => {
    const res = await createOrder(await signup(), birth);
    expect(res.statusCode).toBe(201);
    const { orderId, checkoutUrl } = res.json();
    expect(checkoutUrl).toBe(`https://checkout.stripe.test/${orderId}`);

    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    expect(order).toMatchObject({
      status: 'pending',
      currency: 'eur',
      amountCents: 500,
      birthDate: '1990-07-15',
      birthTime: '14:30:00',
      birthTimezone: 'Europe/Rome',
      placeLabel: 'Milan, Lombardy, Italy',
      lat: 45.46427,
      stripeSessionId: 'cs_test_1',
    });
    expect(order!.birthUtc.toISOString()).toBe('1990-07-15T12:30:00.000Z');
    expect(checkouts).toEqual([{ orderId, currency: 'eur', amountCents: 500, email: 'ana@example.com' }]);
  });

  it('charges R$29,90 to a Brazilian phone number', async () => {
    await createOrder(await signup({ phone: '+5511987654321' }), birth);
    expect(checkouts[0]).toMatchObject({ currency: 'brl', amountCents: 2990 });
  });

  it('answers 502 without leaking the provider error when Stripe fails', async () => {
    const sid = await signup();
    const failing = useFailingCheckout();
    const res = await createOrder(sid, birth);
    failing.restore();
    expect(res.statusCode).toBe(502);
    expect(res.body).not.toContain('Invalid API Key');
    expect((await db.select().from(orders))[0]!.status).toBe('pending');
  });

  it('requires a session', async () => {
    expect((await createOrder(undefined, birth)).statusCode).toBe(401);
  });

  it('rejects invalid input and unknown places', async () => {
    const sid = await signup();
    expect((await createOrder(sid, { ...birth, birthDate: '2999-01-01' })).statusCode).toBe(400);
    const unknown = await createOrder(sid, { ...birth, placeId: 42 });
    expect(unknown.statusCode).toBe(400);
    expect(unknown.json().fields).toHaveProperty('placeId');
    expect(checkouts).toEqual([]);
  });

  it('deletes orders with their user', async () => {
    await createOrder(await signup(), birth);
    await db.delete(users);
    expect(await db.select().from(orders)).toEqual([]);
  });
});

describe('GET /orders/:id', () => {
  it('returns the status to its owner only', async () => {
    const sid = await signup();
    const { orderId } = (await createOrder(sid, birth)).json();
    const get = (s: string, id = orderId) => app.inject({ method: 'GET', url: `/orders/${id}`, cookies: { sid: s } });

    const own = await get(sid);
    expect(own.statusCode).toBe(200);
    expect(own.json()).toMatchObject({ id: orderId, status: 'pending', placeLabel: 'Milan, Lombardy, Italy' });

    const other = await signup({ email: 'bob@example.com', emailConfirm: 'bob@example.com' });
    expect((await get(other)).statusCode).toBe(404);
    expect((await get(sid, randomUUID())).statusCode).toBe(404);
    expect((await get(sid, 'not-a-uuid')).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: `/orders/${orderId}` })).statusCode).toBe(401);
  });
});
