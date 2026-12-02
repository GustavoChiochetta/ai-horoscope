import type { FastifyInstance } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.ts';
import { orders } from '../db/schema.ts';
import type { ReportQueue } from '../queue.ts';
import type { Payments } from './stripe.ts';

export async function webhookRoutes(app: FastifyInstance, { db, payments, queue }: { db: Db; payments: Payments; queue: ReportQueue }) {
  // The signature covers the exact bytes, so this plugin scope keeps the JSON body raw.
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));

  app.post('/webhooks/stripe', async (req, reply) => {
    const signature = req.headers['stripe-signature'];
    let event;
    try {
      event = typeof signature === 'string' ? payments.parseWebhook(req.body as Buffer, signature) : undefined;
    } catch {
      event = undefined;
    }
    if (event === undefined) return reply.code(400).send({ error: 'Invalid signature' });

    // Signed by Stripe, but the id came from us; ignore anything that is not one of our order ids.
    if (!event || !z.uuid().safeParse(event.orderId).success) return { received: true };

    // Only a pending order changes, so replayed or out-of-order events cannot undo a payment.
    const pending = and(eq(orders.id, event.orderId), eq(orders.status, 'pending'));
    if (event.outcome === 'failed') {
      await db.update(orders).set({ status: 'failed' }).where(pending);
      return { received: true };
    }
    await db.update(orders).set({ status: 'paid', paidAt: new Date() }).where(pending);
    // Enqueue whenever the order is paid, not only on the transition: if a previous delivery crashed
    // after the update, Stripe's retry still creates the job. Duplicates are ignored (jobId = order id).
    const [order] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, event.orderId));
    if (order?.status === 'paid') await queue.enqueueReport(event.orderId);
    return { received: true };
  });
}
