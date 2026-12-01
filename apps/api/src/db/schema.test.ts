import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../test/db.ts';
import { sessions, users } from './schema.ts';

const db = useTestDb();

const user = {
  email: 'ana@example.com',
  phone: '+393401234567',
  firstName: 'Ana',
  lastName: 'Rossi',
  passwordHash: 'x',
  termsAcceptedAt: new Date(),
};

describe('schema', () => {
  it('inserts a user with a generated uuidv7 id and timestamps', async () => {
    const [row] = await db.insert(users).values(user).returning();
    expect(row!.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
    expect(row!.createdAt).toBeInstanceOf(Date);
  });

  it('refreshes updatedAt on update', async () => {
    const [row] = await db.insert(users).values(user).returning();
    const [updated] = await db.update(users).set({ firstName: 'Anna' }).where(eq(users.id, row!.id)).returning();
    expect(updated!.updatedAt.getTime()).toBeGreaterThanOrEqual(row!.updatedAt.getTime());
    expect(updated!.firstName).toBe('Anna');
  });

  it('rejects a duplicate email', async () => {
    await db.insert(users).values(user);
    await expect(db.insert(users).values(user)).rejects.toThrow();
  });

  it('deletes sessions when their user is deleted', async () => {
    const [u] = await db.insert(users).values(user).returning();
    await db.insert(sessions).values({ id: 'h', userId: u!.id, expiresAt: new Date() });
    await db.delete(users).where(eq(users.id, u!.id));
    expect(await db.select().from(sessions)).toEqual([]);
  });
});
