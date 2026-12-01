import { afterAll, describe, expect, it } from 'vitest';
import { createReportQueue } from './queue.ts';

// Real BullMQ against the Docker Redis, on database 1 and a test-only queue name.
const url = new URL(process.env.REDIS_URL ?? 'redis://localhost:6379');
url.pathname = '/1';
const reports = createReportQueue(url.href, 'reports-test');

afterAll(async () => {
  await reports.queue.obliterate({ force: true });
  await reports.close();
});

describe('report queue', () => {
  it('keeps a single job when the same order is enqueued twice', async () => {
    await reports.enqueueReport('order-1');
    await reports.enqueueReport('order-1');
    const counts = await reports.queue.getJobCounts('waiting', 'delayed', 'active', 'completed');
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(1);
    expect((await reports.queue.getJob('order-1'))!.data).toEqual({ orderId: 'order-1' });
  });
});
