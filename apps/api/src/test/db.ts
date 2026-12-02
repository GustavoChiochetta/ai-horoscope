import { afterAll, beforeEach } from 'vitest';
import { createDb } from '../db/client.ts';

// One connection per test file, empty tables before every test.
export function useTestDb() {
  const db = createDb(process.env.DATABASE_URL!);
  beforeEach(async () => {
    await db.execute('truncate table users, sessions, orders, charts, places, countries cascade');
  });
  afterAll(async () => {
    await db.$client.end();
  });
  return db;
}
