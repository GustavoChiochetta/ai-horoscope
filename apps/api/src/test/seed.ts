import type { Db } from '../db/client.ts';
import { users } from '../db/schema.ts';
import { ADMIN1, CITIES, COUNTRIES } from '../places/fixtures.ts';
import { parseAdmin1, parseCities, parseCountries } from '../places/geonames.ts';
import { savePlaces } from '../places/import.ts';

export const MILAN_ID = 3173435;

/** Loads the small GeoNames fixture (Milan, São Paulo, …) through the real parser and import. */
export const seedPlaces = (db: Db) => savePlaces(db, parseCities(CITIES, parseAdmin1(ADMIN1)), parseCountries(COUNTRIES));

/** Inserts a user directly (no password hashing), for tests that do not go through signup. */
export async function insertUser(db: Db, patch: Partial<typeof users.$inferInsert> = {}) {
  const [user] = await db
    .insert(users)
    .values({ email: 'ana@example.com', phone: '+393401234567', firstName: 'Ana', lastName: 'Rossi', passwordHash: 'x', termsAcceptedAt: new Date(), ...patch })
    .returning();
  return user!;
}
