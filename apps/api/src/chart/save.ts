import { eq, sql } from 'drizzle-orm';
import type { Chart } from '@ai-horoscope/shared';
import type { Db } from '../db/client.ts';
import { charts, orders } from '../db/schema.ts';
import { computeChart } from './compute.ts';

// Bump when the chart maths change, so stored charts can be told apart and recomputed.
export const CHART_ENGINE_VERSION = 'astronomy-engine@2.1.19/chart-v1';

/** Computes and stores the chart of a paid order. Re-running replaces it. Throws for missing or unpaid orders. */
export async function saveChartForOrder(db: Db, orderId: string): Promise<Chart> {
  const [order] = await db
    .select({ status: orders.status, utc: orders.birthUtc, lat: orders.lat, lon: orders.lon })
    .from(orders)
    .where(eq(orders.id, orderId));
  if (!order) throw new Error(`Order ${orderId} not found`);
  if (order.status !== 'paid') throw new Error(`Order ${orderId} is ${order.status}, not paid`);

  const chart = computeChart(order);
  await db
    .insert(charts)
    .values({ orderId, data: chart, engineVersion: CHART_ENGINE_VERSION })
    .onConflictDoUpdate({ target: charts.orderId, set: { data: chart, engineVersion: CHART_ENGINE_VERSION, createdAt: sql`now()` } });
  return chart;
}
