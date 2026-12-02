import type { Db } from '../db/client.ts';
import { orders, users, type OrderStatus } from '../db/schema.ts';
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

/** Inserts an order for a new user: Milan, 1990-07-15 14:30 local (12:30 UTC). */
export async function insertOrder(db: Db, status: OrderStatus = 'pending') {
  const user = await insertUser(db, { email: `${crypto.randomUUID()}@example.com` });
  const [order] = await db
    .insert(orders)
    .values({
      userId: user.id, status, currency: 'eur', amountCents: 500, birthDate: '1990-07-15', birthTime: '14:30', birthTimezone: 'Europe/Rome',
      birthUtc: new Date('1990-07-15T12:30:00Z'), placeId: MILAN_ID, placeLabel: 'Milan, Lombardy, Italy', lat: 45.46427, lon: 9.18951,
    })
    .returning();
  return order!;
}
