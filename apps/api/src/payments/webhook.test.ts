import { randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { orders, users } from '../db/schema.ts';
import { ADMIN1, CITIES, COUNTRIES } from '../places/fixtures.ts';
import { parseAdmin1, parseCities, parseCountries } from '../places/geonames.ts';
import { savePlaces } from '../places/import.ts';
import { useTestApp } from '../test/app.ts';
import { createStripePayments } from './stripe.ts';

// Real signature checking with Stripe's offline helpers; no network calls.
const SECRET = 'whsec_test_secret';
const stripe = new Stripe('sk_test_fake');
const { app, db, jobs } = useTestApp({ payments: createStripePayments(stripe, { webhookSecret: SECRET, webOrigin: '' }) });

let orderId: string;
beforeEach(async () => {
  jobs.clear();
  await savePlaces(db, parseCities(CITIES, parseAdmin1(ADMIN1)), parseCountries(COUNTRIES));
  const [user] = await db
    .insert(users)
    .values({ email: 'ana@example.com', phone: '+393401234567', firstName: 'Ana', lastName: 'Rossi', passwordHash: 'x', termsAcceptedAt: new Date() })
    .returning();
  const [order] = await db
    .insert(orders)
    .values({
      userId: user!.id, currency: 'eur', amountCents: 500, birthDate: '1990-07-15', birthTime: '14:30', birthTimezone: 'Europe/Rome',
      birthUtc: new Date('1990-07-15T12:30:00Z'), placeId: 3173435, placeLabel: 'Milan, Lombardy, Italy', lat: 45.46, lon: 9.19,
    })
    .returning();
  orderId = order!.id;
});

function send(type: string, session: object, secret = SECRET) {
  const payload = JSON.stringify({ id: `evt_${randomUUID()}`, object: 'event', type, data: { object: session } });
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
  return app.inject({ method: 'POST', url: '/webhooks/stripe', headers: { 'content-type': 'application/json', 'stripe-signature': signature }, payload });
}
const statusOf = async () => (await db.select().from(orders).where(eq(orders.id, orderId)))[0]!;

describe('POST /webhooks/stripe', () => {
  it('rejects a missing or wrong signature and leaves the order alone', async () => {
    const missing = await app.inject({ method: 'POST', url: '/webhooks/stripe', headers: { 'content-type': 'application/json' }, payload: '{}' });
    expect(missing.statusCode).toBe(400);
    const wrong = await send('checkout.session.completed', { client_reference_id: orderId, payment_status: 'paid' }, 'whsec_other');
    expect(wrong.statusCode).toBe(400);
    expect((await statusOf()).status).toBe('pending');
    expect(jobs.size).toBe(0);
  });

  it('marks a card payment paid and queues exactly one job, even when Stripe sends it 3 times', async () => {
    for (let i = 0; i < 3; i++) {
      const res = await send('checkout.session.completed', { client_reference_id: orderId, payment_status: 'paid' });
      expect(res.statusCode).toBe(200);
    }
    const order = await statusOf();
    expect(order.status).toBe('paid');
    expect(order.paidAt).toBeInstanceOf(Date);
    expect([...jobs]).toEqual([orderId]);
  });

  it('waits for a delayed payment, then marks it paid', async () => {
    await send('checkout.session.completed', { client_reference_id: orderId, payment_status: 'unpaid' });
    expect((await statusOf()).status).toBe('pending');
    expect(jobs.size).toBe(0);
    await send('checkout.session.async_payment_succeeded', { client_reference_id: orderId });
    expect((await statusOf()).status).toBe('paid');
    expect([...jobs]).toEqual([orderId]);
  });

  it('marks a failed delayed payment as failed without a job, and a later failure cannot undo a payment', async () => {
    await send('checkout.session.async_payment_failed', { client_reference_id: orderId });
    expect((await statusOf()).status).toBe('failed');
    expect(jobs.size).toBe(0);

    await db.update(orders).set({ status: 'paid' }).where(eq(orders.id, orderId));
    await send('checkout.session.async_payment_failed', { client_reference_id: orderId });
    expect((await statusOf()).status).toBe('paid');
  });

  it('acknowledges unrelated events and unknown order ids without changes', async () => {
    expect((await send('customer.created', { id: 'cus_1' })).statusCode).toBe(200);
    expect((await send('checkout.session.completed', { client_reference_id: 'not-a-uuid', payment_status: 'paid' })).statusCode).toBe(200);
    expect((await send('checkout.session.completed', { client_reference_id: randomUUID(), payment_status: 'paid' })).statusCode).toBe(200);
    expect(jobs.size).toBe(0);
  });

  it('keeps normal JSON parsing on other routes', async () => {
    const res = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: 'x' } });
    expect(res.statusCode).toBe(400);
  });
});
