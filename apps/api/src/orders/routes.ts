import type { FastifyInstance } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { createOrderSchema, currencyForPhone, PRICES } from '@ai-horoscope/shared';
import type { Db } from '../db/client.ts';
import { countries, orders, places } from '../db/schema.ts';
import { currentUser } from '../auth/session.ts';
import type { Payments } from '../payments/stripe.ts';
import { toUtc } from './birth-time.ts';

const orderParams = z.object({ id: z.uuid() });

export async function orderRoutes(app: FastifyInstance, { db, payments }: { db: Db; payments: Payments }) {
  app.post('/orders', async (req, reply) => {
    const user = await currentUser(db, req);
    if (!user) return reply.code(401).send({ error: 'Not logged in' });
    const input = createOrderSchema.parse(req.body);

    const [place] = await db
      .select({ place: places, country: countries.name })
      .from(places)
      .leftJoin(countries, eq(countries.code, places.countryCode))
      .where(eq(places.id, input.placeId));
    if (!place) return reply.code(400).send({ error: 'Invalid input', fields: { placeId: ['Pick a place from the list'] } });

    const { id, name, region, timezone, lat, lon } = place.place;
    const currency = currencyForPhone(user.phone);
    const [order] = await db
      .insert(orders)
      .values({
        userId: user.id,
        currency,
        amountCents: PRICES[currency],
        birthDate: input.birthDate,
        birthTime: input.birthTime,
        birthTimezone: timezone,
        birthUtc: toUtc(input.birthDate, input.birthTime, timezone),
        placeId: id,
        placeLabel: [name, region, place.country].filter(Boolean).join(', '),
        lat,
        lon,
      })
      .returning();

    let checkout;
    try {
      checkout = await payments.createCheckout({ orderId: order!.id, currency, amountCents: order!.amountCents, email: user.email });
    } catch (err) {
      // The order stays pending and unpaid; the person can simply try again.
      req.log.error({ errorName: (err as Error).name }, 'checkout creation failed');
      return reply.code(502).send({ error: 'Payment is unavailable right now. Please try again in a moment.' });
    }
    await db.update(orders).set({ stripeSessionId: checkout.sessionId }).where(eq(orders.id, order!.id));
    return reply.code(201).send({ orderId: order!.id, checkoutUrl: checkout.url });
  });

  app.get('/orders/:id', async (req, reply) => {
    const user = await currentUser(db, req);
    if (!user) return reply.code(401).send({ error: 'Not logged in' });
    const parsed = orderParams.safeParse(req.params);
    const [order] = parsed.success
      ? await db
          .select({ id: orders.id, status: orders.status, placeLabel: orders.placeLabel, createdAt: orders.createdAt })
          .from(orders)
          .where(and(eq(orders.id, parsed.data.id), eq(orders.userId, user.id)))
      : [];
    // Another user's order looks exactly like a missing one.
    if (!order) return reply.code(404).send({ error: 'Order not found' });
    return order;
  });
}
