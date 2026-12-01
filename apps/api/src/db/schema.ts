import { sql } from 'drizzle-orm';
import { char, doublePrecision, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

// Column names are snake_case in SQL via the `casing: 'snake_case'` option.

const createdAt = timestamp({ withTimezone: true }).notNull().defaultNow();

export const users = pgTable('users', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  email: text().notNull().unique(), // always stored lowercased (shared schema normalizes)
  phone: text().notNull(),
  firstName: text().notNull(),
  lastName: text().notNull(),
  passwordHash: text().notNull(),
  termsAcceptedAt: timestamp({ withTimezone: true }).notNull(),
  createdAt,
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const sessions = pgTable(
  'sessions',
  {
    id: text().primaryKey(), // SHA-256 hex of the cookie token; the raw token is never stored
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt,
  },
  (t) => [index().on(t.userId)],
);

// Imported from GeoNames (cities1000 + admin1 + countryInfo) by `npm run places:import`.
export const countries = pgTable('countries', {
  code: char({ length: 2 }).primaryKey(),
  name: text().notNull(),
  dialCode: text().notNull(), // without "+", e.g. "39"
});

export const places = pgTable(
  'places',
  {
    id: integer().primaryKey(), // GeoNames id
    name: text().notNull(),
    asciiName: text().notNull(),
    searchNames: text().notNull(), // lowercased, accent-free: name + ascii name + alternate names
    region: text(),
    countryCode: char({ length: 2 }).notNull(),
    lat: doublePrecision().notNull(),
    lon: doublePrecision().notNull(),
    timezone: text().notNull(), // IANA id
    population: integer().notNull(),
  },
  (t) => [index('places_search_names_trgm').using('gin', t.searchNames.op('gin_trgm_ops'))],
);

export type User = typeof users.$inferSelect;
export type Place = typeof places.$inferSelect;
