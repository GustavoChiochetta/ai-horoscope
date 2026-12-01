import Fastify from 'fastify';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';

export function buildApp(opts: { webOrigin: string }) {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' });

  app.register(helmet);
  app.register(cors, { origin: opts.webOrigin });

  app.get('/health', async () => ({ status: 'ok' }));

  return app;
}
