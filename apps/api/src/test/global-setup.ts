import postgres from 'postgres';
import { runMigrations } from '../db/migrate.ts';

// Creates (if missing) and migrates the test database before any test file runs.
export default async function setup() {
  const url = new URL(process.env.DATABASE_URL!);
  const testDb = url.pathname.slice(1);

  const adminUrl = new URL(url);
  adminUrl.pathname = '/postgres';
  const admin = postgres(adminUrl.href, { max: 1, onnotice: () => {} });
  const [exists] = await admin`select 1 from pg_database where datname = ${testDb}`;
  if (!exists) await admin.unsafe(`create database "${testDb}"`);
  await admin.end();

  await runMigrations(url.href);
}
