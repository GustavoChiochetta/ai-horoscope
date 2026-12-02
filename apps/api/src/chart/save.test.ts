import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { chartSchema } from '@ai-horoscope/shared';
import { charts, orders } from '../db/schema.ts';
import { useTestDb } from '../test/db.ts';
import { insertUser, MILAN_ID, seedPlaces } from '../test/seed.ts';
import { CHART_ENGINE_VERSION, saveChartForOrder } from './save.ts';

const db = useTestDb();

async function insertOrder(status: 'pending' | 'paid' | 'failed') {
  const user = await insertUser(db, { email: `${randomUUID()}@example.com` });
  const [order] = await db
    .insert(orders)
    .values({
      userId: user.id, status, currency: 'eur', amountCents: 500, birthDate: '1990-07-15', birthTime: '14:30', birthTimezone: 'Europe/Rome',
      birthUtc: new Date('1990-07-15T12:30:00Z'), placeId: MILAN_ID, placeLabel: 'Milan, Lombardy, Italy', lat: 45.46427, lon: 9.18951,
    })
    .returning();
  return order!.id;
}

beforeEach(() => seedPlaces(db));

describe('saveChartForOrder', () => {
  it('stores a schema-valid chart for a paid order', async () => {
    const orderId = await insertOrder('paid');
    const chart = await saveChartForOrder(db, orderId);
    const [row] = await db.select().from(charts).where(eq(charts.orderId, orderId));
    expect(row!.engineVersion).toBe(CHART_ENGINE_VERSION);
    expect(chartSchema.parse(row!.data)).toEqual(chart);
    expect(chart.bodies.find((b) => b.body === 'sun')).toMatchObject({ sign: 'cancer', house: 9 });
  });

  it('refuses pending and failed orders without storing anything', async () => {
    await expect(saveChartForOrder(db, await insertOrder('pending'))).rejects.toThrow('is pending, not paid');
    await expect(saveChartForOrder(db, await insertOrder('failed'))).rejects.toThrow('is failed, not paid');
    expect(await db.select().from(charts)).toEqual([]);
  });

  it('refuses an unknown order', async () => {
    await expect(saveChartForOrder(db, '01a23303-e392-7257-a17c-5a127990f82e')).rejects.toThrow('not found');
  });

  it('replaces the chart when run again, and is deleted with its order', async () => {
    const orderId = await insertOrder('paid');
    await saveChartForOrder(db, orderId);
    await saveChartForOrder(db, orderId);
    expect(await db.select().from(charts)).toHaveLength(1);
    await db.delete(orders).where(eq(orders.id, orderId));
    expect(await db.select().from(charts)).toEqual([]);
  });
});
