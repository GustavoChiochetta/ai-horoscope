import { sql } from 'drizzle-orm';
import { char, check, date, doublePrecision, index, integer, jsonb, pgTable, text, time, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { Chart } from '@ai-horoscope/shared';

// Column names are snake_case in SQL via the `casing: 'snake_case'` option.

const createdAt = timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp({ withTimezone: true })
  .notNull()
  .defaultNow()
  .$onUpdate(() => new Date());

export const users = pgTable('users', {
  id: uuid().primaryKey().default(sql`uuidv7()`),
  email: text().notNull().unique(), // always stored lowercased (shared schema normalizes)
  phone: text().notNull(),
  firstName: text().notNull(),
  lastName: text().notNull(),
  passwordHash: text().notNull(),
  termsAcceptedAt: timestamp({ withTimezone: true }).notNull(),
  createdAt,
  updatedAt,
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

export const ORDER_STATUSES = ['pending', 'paid', 'failed'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

// One chart per order. Birth data is a snapshot, so later place re-imports never change a paid order.
export const orders = pgTable(
  'orders',
  {
    id: uuid().primaryKey().default(sql`uuidv7()`),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: text({ enum: ORDER_STATUSES }).notNull().default('pending'),
    currency: text({ enum: ['eur', 'brl'] }).notNull(),
    amountCents: integer().notNull(),
    birthDate: date({ mode: 'string' }).notNull(),
    birthTime: time().notNull(),
    birthTimezone: text().notNull(),
    birthUtc: timestamp({ withTimezone: true }).notNull(),
    placeId: integer()
      .notNull()
      .references(() => places.id),
    placeLabel: text().notNull(),
    lat: doublePrecision().notNull(),
    lon: doublePrecision().notNull(),
    stripeSessionId: text().unique(),
    paidAt: timestamp({ withTimezone: true }),
    createdAt,
    updatedAt,
  },
  (t) => [
    index().on(t.userId),
    check('orders_status_check', sql`${t.status} in ('pending', 'paid', 'failed')`),
    check('orders_currency_check', sql`${t.currency} in ('eur', 'brl')`),
  ],
);

// One natal chart per paid order. engine_version lets a later maths fix recompute old charts on purpose.
export const charts = pgTable('charts', {
  orderId: uuid()
    .primaryKey()
    .references(() => orders.id, { onDelete: 'cascade' }),
  data: jsonb().$type<Chart>().notNull(),
  engineVersion: text().notNull(),
  createdAt,
});

export type User = typeof users.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Place = typeof places.$inferSelect;
