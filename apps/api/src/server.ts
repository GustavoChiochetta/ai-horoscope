import { buildApp } from './app.ts';

const app = buildApp({ webOrigin: process.env.WEB_ORIGIN ?? 'http://localhost:5173' });

await app.listen({
  port: Number(process.env.API_PORT ?? 3001),
  host: process.env.API_HOST ?? '127.0.0.1',
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.close());
}
