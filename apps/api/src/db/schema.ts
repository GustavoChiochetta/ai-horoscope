import { sql } from 'drizzle-orm';
import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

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

export type User = typeof users.$inferSelect;
