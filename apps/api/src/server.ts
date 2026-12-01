import Stripe from 'stripe';
import { buildApp } from './app.ts';
import { createDb } from './db/client.ts';
import { createStripePayments } from './payments/stripe.ts';
import { createReportQueue } from './queue.ts';

const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required (see .env.example)`);
  return value;
};

const webOrigin = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
const db = createDb(env('DATABASE_URL'));
const payments = createStripePayments(new Stripe(env('STRIPE_SECRET_KEY')), {
  webhookSecret: env('STRIPE_WEBHOOK_SECRET'),
  webOrigin,
});
const queue = createReportQueue(env('REDIS_URL'));
const app = buildApp({ webOrigin, db, payments, queue });

await app.listen({
  port: Number(process.env.API_PORT ?? 3001),
  host: process.env.API_HOST ?? '127.0.0.1',
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await queue.close();
    await db.$client.end();
  });
}
