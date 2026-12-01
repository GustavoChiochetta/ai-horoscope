import { buildApp } from './app.ts';
import { createDb } from './db/client.ts';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');

const db = createDb(process.env.DATABASE_URL);
const app = buildApp({ webOrigin: process.env.WEB_ORIGIN ?? 'http://localhost:5173', db });

await app.listen({
  port: Number(process.env.API_PORT ?? 3001),
  host: process.env.API_HOST ?? '127.0.0.1',
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await db.$client.end();
  });
}
