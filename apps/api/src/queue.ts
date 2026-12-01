import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

export type ReportQueue = {
  /** Idempotent: the job id is the order id, so BullMQ ignores a second add for the same order. */
  enqueueReport(orderId: string): Promise<void>;
  close(): Promise<void>;
};

// Completed jobs are kept (BullMQ default), so a late duplicate webhook still finds the job and is ignored.
// The M6 worker must also skip orders that already have a report.
export function createReportQueue(redisUrl: string, name = 'reports'): ReportQueue & { queue: Queue } {
  // BullMQ 6 under ESM needs a ready client instance; null retries is what BullMQ requires.
  const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
  const queue = new Queue(name, {
    connection,
    defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 10_000 } },
  });
  return {
    queue,
    async enqueueReport(orderId) {
      await queue.add('report', { orderId }, { jobId: orderId });
    },
    async close() {
      await queue.close();
      connection.disconnect();
    },
  };
}
