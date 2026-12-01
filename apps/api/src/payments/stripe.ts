import Stripe from 'stripe';
import type { Currency } from '@ai-horoscope/shared';

export type CheckoutInput = { orderId: string; currency: Currency; amountCents: number; email: string };

/** What a webhook means for one order. `null` = nothing to do (other event, or payment still pending). */
export type PaymentEvent = { orderId: string; outcome: 'paid' | 'failed' } | null;

/** The app only sees this interface, so tests pass a fake and never call Stripe. */
export type Payments = {
  createCheckout(input: CheckoutInput): Promise<{ sessionId: string; url: string }>;
  /** Throws if the signature does not match the exact raw body. */
  parseWebhook(rawBody: Buffer, signature: string): PaymentEvent;
};

export function createStripePayments(stripe: Stripe, opts: { webhookSecret: string; webOrigin: string }): Payments {
  return {
    async createCheckout({ orderId, currency, amountCents, email }) {
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        client_reference_id: orderId,
        customer_email: email,
        // Cards only: Pix is not enabled in the Stripe account. The webhook already handles delayed methods.
        allowed_payment_method_types: ['card'],
        line_items: [
          { quantity: 1, price_data: { currency, unit_amount: amountCents, product_data: { name: 'Birth chart report' } } },
        ],
        success_url: `${opts.webOrigin}/checkout/success?order=${orderId}`,
        cancel_url: `${opts.webOrigin}/checkout/cancel?order=${orderId}`,
      });
      return { sessionId: session.id, url: session.url! };
    },

    parseWebhook(rawBody, signature) {
      return paymentEventOf(stripe.webhooks.constructEvent(rawBody, signature, opts.webhookSecret));
    },
  };
}

// Cards: `completed` arrives already paid. Delayed methods (Pix): `completed` unpaid, then `async_payment_*`.
export function paymentEventOf(event: Stripe.Event): PaymentEvent {
  if (!event.type.startsWith('checkout.session.')) return null;
  const session = event.data.object as Stripe.Checkout.Session;
  const orderId = session.client_reference_id;
  if (!orderId) return null;
  switch (event.type) {
    case 'checkout.session.completed':
      return session.payment_status === 'paid' ? { orderId, outcome: 'paid' } : null;
    case 'checkout.session.async_payment_succeeded':
      return { orderId, outcome: 'paid' };
    case 'checkout.session.async_payment_failed':
      return { orderId, outcome: 'failed' };
    default:
      return null;
  }
}
