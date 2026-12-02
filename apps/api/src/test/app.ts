import { afterAll } from 'vitest';
import { buildApp } from '../app.ts';
import type { CheckoutInput, Payments } from '../payments/stripe.ts';
import type { ReportQueue } from '../queue.ts';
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

/** Records checkouts instead of calling Stripe. Webhook tests replace `parseWebhook`. */
export function fakePayments() {
  const checkouts: CheckoutInput[] = [];
  const payments: Payments = {
    async createCheckout(input) {
      checkouts.push(input);
      return { sessionId: `cs_test_${checkouts.length}`, url: `https://checkout.stripe.test/${input.orderId}` };
    },
    parseWebhook() {
      throw new Error('fake payments: parseWebhook not configured');
    },
  };
  return { payments, checkouts };
}

/** Behaves like BullMQ with jobId = order id: a second add for the same order is ignored. */
export function fakeQueue() {
  const jobs = new Set<string>();
  const queue: ReportQueue = {
    async enqueueReport(orderId) {
      jobs.add(orderId);
    },
    async close() {},
  };
  return { queue, jobs };
}

/** App wired to the test database; tables are emptied before every test. */
export function useTestApp(opts: Partial<Parameters<typeof buildApp>[0]> = {}) {
  const db = useTestDb();
  const fake = fakePayments();
  const { queue, jobs } = fakeQueue();
  const app = buildApp({ webOrigin: WEB_ORIGIN, db, payments: fake.payments, queue, authRateLimitMax: 1000, ...opts });
  afterAll(() => app.close());
  return { app, db, checkouts: fake.checkouts, payments: fake.payments, jobs };
}

export const sidFrom = (setCookie: string | string[] | undefined) =>
  /sid=([^;]+)/.exec(([] as string[]).concat(setCookie ?? []).join('\n'))?.[1];
