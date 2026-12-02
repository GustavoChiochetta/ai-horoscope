import Fastify, { type FastifyServerOptions } from 'fastify';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import { z, ZodError } from 'zod';
import type { Db } from './db/client.ts';
import { authRoutes } from './auth/routes.ts';
import { placeRoutes } from './places/routes.ts';
import { orderRoutes } from './orders/routes.ts';
import type { Payments } from './payments/stripe.ts';
import { webhookRoutes } from './payments/webhook.ts';
import type { ReportQueue } from './queue.ts';

type AppOptions = {
  webOrigin: string;
  db: Db;
  payments: Payments;
  queue: ReportQueue;
  logger?: FastifyServerOptions['logger'];
  authRateLimitMax?: number; // per IP per minute on signup and login
};

export function buildApp(opts: AppOptions) {
  const app = Fastify({ logger: opts.logger ?? process.env.NODE_ENV !== 'test' });

  // JSON bodies only: a cross-site HTML form (urlencoded, multipart, text/plain) gets 415. Part of CSRF defence.
  app.removeContentTypeParser('text/plain');

  app.register(helmet);
  app.register(cors, { origin: opts.webOrigin });
  app.register(cookie);

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      return reply.code(400).send({ error: 'Invalid input', fields: z.flattenError(err).fieldErrors });
    }
    // Pass through only Fastify's own client errors (bad JSON, 415, …) and the rate limit's 429. Other libraries
    // set statusCode too (Stripe uses 401 for a bad key) and must not leak their message or status to the browser.
    const { statusCode: status, code } = err as { statusCode?: number; code?: string };
    if (status && status < 500 && (code?.startsWith('FST_') || status === 429)) return reply.send(err);
    // Never log the error itself: Drizzle query errors embed the query params (email, phone, password hash).
    const { name, cause } = err as { name?: string; cause?: { code?: string } };
    req.log.error({ errorName: name, dbCode: cause?.code }, 'unhandled error');
    return reply.code(500).send({ error: 'Internal error' });
  });

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(authRoutes, { db: opts.db, rateLimitMax: opts.authRateLimitMax ?? 10 });
  app.register(placeRoutes, { db: opts.db });
  app.register(orderRoutes, { db: opts.db, payments: opts.payments });
  app.register(webhookRoutes, { db: opts.db, payments: opts.payments, queue: opts.queue });

  return app;
}
