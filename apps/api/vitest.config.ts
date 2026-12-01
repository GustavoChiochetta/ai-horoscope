import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

if (existsSync('../../.env')) process.loadEnvFile('../../.env');

// Tests use a separate database on the same server: <dev db name> → horoscope_test.
const url = new URL(process.env.DATABASE_URL ?? 'postgres://horoscope:change-me@localhost:5432/horoscope');
url.pathname = '/horoscope_test';
process.env.DATABASE_URL = url.href; // read by globalSetup and inherited by test workers

export default defineConfig({
  test: {
    env: { NODE_ENV: 'test' },
    globalSetup: ['src/test/global-setup.ts'],
    fileParallelism: false, // test files share one database
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/server.ts', 'src/test/**'], // process entrypoint and test helpers
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
