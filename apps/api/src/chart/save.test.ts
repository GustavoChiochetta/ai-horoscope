import { readFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { chartSchema } from '@ai-horoscope/shared';
import { charts, orders } from '../db/schema.ts';
import { useTestDb } from '../test/db.ts';
import { insertOrder, seedPlaces } from '../test/seed.ts';
import { CHART_ENGINE_VERSION, saveChartForOrder } from './save.ts';

const db = useTestDb();

const newOrderId = async (status: 'pending' | 'paid' | 'failed' = 'paid') => (await insertOrder(db, status)).id;

beforeEach(() => seedPlaces(db));

describe('saveChartForOrder', () => {
  it('stores a schema-valid chart for a paid order', async () => {
    const orderId = await newOrderId();
    const chart = await saveChartForOrder(db, orderId);
    const [row] = await db.select().from(charts).where(eq(charts.orderId, orderId));
    expect(row!.engineVersion).toBe(CHART_ENGINE_VERSION);
    expect(chartSchema.parse(row!.data)).toEqual(chart);
    expect(chart.bodies.find((b) => b.body === 'sun')).toMatchObject({ sign: 'cancer', house: 9 });
  });

  it('refuses pending and failed orders without storing anything', async () => {
    await expect(saveChartForOrder(db, await newOrderId('pending'))).rejects.toThrow('is pending, not paid');
    await expect(saveChartForOrder(db, await newOrderId('failed'))).rejects.toThrow('is failed, not paid');
    expect(await db.select().from(charts)).toEqual([]);
  });

  it('records the installed astronomy-engine version', () => {
    const installed = JSON.parse(readFileSync(new URL('../../../../node_modules/astronomy-engine/package.json', import.meta.url), 'utf8'));
    expect(CHART_ENGINE_VERSION).toContain(`astronomy-engine@${installed.version}/`);
  });

  it('refuses an unknown order', async () => {
    await expect(saveChartForOrder(db, '01a23303-e392-7257-a17c-5a127990f82e')).rejects.toThrow('not found');
  });

  it('replaces the chart when run again, and is deleted with its order', async () => {
    const orderId = await newOrderId();
    await saveChartForOrder(db, orderId);
    await saveChartForOrder(db, orderId);
    expect(await db.select().from(charts)).toHaveLength(1);
    await db.delete(orders).where(eq(orders.id, orderId));
    expect(await db.select().from(charts)).toEqual([]);
  });
});
