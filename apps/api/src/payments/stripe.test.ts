import Stripe from 'stripe';
import { describe, expect, it } from 'vitest';
import { createStripePayments, paymentEventOf } from './stripe.ts';

const WEBHOOK_SECRET = 'whsec_test_secret';

function fakeStripe() {
  const created: Stripe.Checkout.SessionCreateParams[] = [];
  const real = new Stripe('sk_test_fake'); // only its offline webhook helpers are used
  const stripe = {
    webhooks: real.webhooks,
    checkout: {
      sessions: {
        create: async (params: Stripe.Checkout.SessionCreateParams) => {
          created.push(params);
          return { id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' };
        },
      },
    },
  } as unknown as Stripe;
  return { stripe, created, real };
}

const event = (type: string, session: object) => ({ id: 'evt_1', object: 'event', type, data: { object: session } }) as unknown as Stripe.Event;

describe('createCheckout', () => {
  it('creates a card-only payment session for the order amount and currency', async () => {
    const { stripe, created } = fakeStripe();
    const payments = createStripePayments(stripe, { webhookSecret: WEBHOOK_SECRET, webOrigin: 'http://localhost:5173' });
    const res = await payments.createCheckout({ orderId: 'o1', currency: 'brl', amountCents: 2990, email: 'ana@example.com' });

    expect(res).toEqual({ sessionId: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    expect(created[0]).toMatchObject({
      mode: 'payment',
      client_reference_id: 'o1',
      customer_email: 'ana@example.com',
      allowed_payment_method_types: ['card'],
      line_items: [{ quantity: 1, price_data: { currency: 'brl', unit_amount: 2990 } }],
      success_url: 'http://localhost:5173/checkout/success?order=o1',
      cancel_url: 'http://localhost:5173/checkout/cancel?order=o1',
    });
  });
});

describe('parseWebhook', () => {
  const { stripe, real } = fakeStripe();
  const payments = createStripePayments(stripe, { webhookSecret: WEBHOOK_SECRET, webOrigin: '' });
  const body = JSON.stringify(event('checkout.session.completed', { client_reference_id: 'o1', payment_status: 'paid' }));

  it('accepts a correctly signed body', () => {
    const signature = real.webhooks.generateTestHeaderString({ payload: body, secret: WEBHOOK_SECRET });
    expect(payments.parseWebhook(Buffer.from(body), signature)).toEqual({ orderId: 'o1', outcome: 'paid' });
  });

  it('throws on a wrong signature or a modified body', () => {
    const signature = real.webhooks.generateTestHeaderString({ payload: body, secret: 'whsec_other' });
    expect(() => payments.parseWebhook(Buffer.from(body), signature)).toThrow();
    const good = real.webhooks.generateTestHeaderString({ payload: body, secret: WEBHOOK_SECRET });
    expect(() => payments.parseWebhook(Buffer.from(body.replace('o1', 'o2')), good)).toThrow();
  });
});

describe('paymentEventOf', () => {
  it.each([
    ['card paid at completion', 'checkout.session.completed', { client_reference_id: 'o1', payment_status: 'paid' }, { orderId: 'o1', outcome: 'paid' }],
    ['delayed method still unpaid', 'checkout.session.completed', { client_reference_id: 'o1', payment_status: 'unpaid' }, null],
    ['delayed method succeeded', 'checkout.session.async_payment_succeeded', { client_reference_id: 'o1' }, { orderId: 'o1', outcome: 'paid' }],
    ['delayed method failed', 'checkout.session.async_payment_failed', { client_reference_id: 'o1' }, { orderId: 'o1', outcome: 'failed' }],
    ['session without an order id', 'checkout.session.completed', { payment_status: 'paid' }, null],
    ['other checkout event', 'checkout.session.expired', { client_reference_id: 'o1' }, null],
    ['unrelated event', 'customer.created', { id: 'cus_1' }, null],
  ])('%s', (_name, type, session, expected) => {
    expect(paymentEventOf(event(type, session))).toEqual(expected);
  });
});
