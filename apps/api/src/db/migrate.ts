import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

const MIGRATIONS = new URL('../../drizzle', import.meta.url).pathname;

/** Applies pending SQL migrations from apps/api/drizzle. Safe to run repeatedly. */
export async function runMigrations(url: string) {
  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle({ client }), { migrationsFolder: MIGRATIONS });
  } finally {
    await client.end();
  }
}

// CLI: `node src/db/migrate.ts` (used by `npm run db:migrate` and the Docker image).
if (import.meta.main) {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  await runMigrations(process.env.DATABASE_URL);
  console.log('migrations applied');
}
