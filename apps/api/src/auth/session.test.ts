import { describe, expect, it } from 'vitest';
import { sessions, users } from '../db/schema.ts';
import { useTestDb } from '../test/db.ts';
import { createSession, deleteSession, findUserBySession, SESSION_TTL_MS } from './session.ts';

const db = useTestDb();

async function newUser() {
  const [u] = await db
    .insert(users)
    .values({ email: 'ana@example.com', phone: '+393401234567', firstName: 'Ana', lastName: 'Rossi', passwordHash: 'x', termsAcceptedAt: new Date() })
    .returning();
  return u!;
}

describe('session', () => {
  it('stores only a hash of the token and finds the user by token', async () => {
    const u = await newUser();
    const { token, expiresAt } = await createSession(db, u.id);
    const [row] = await db.select().from(sessions);
    expect(row!.id).not.toBe(token);
    expect(row!.id).toMatch(/^[0-9a-f]{64}$/);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now() + SESSION_TTL_MS - 5000);
    expect((await findUserBySession(db, token))?.id).toBe(u.id);
  });

  it('returns null for an unknown token', async () => {
    expect(await findUserBySession(db, 'nope')).toBeNull();
  });

  it('returns null for an expired session and deletes it', async () => {
    const u = await newUser();
    const { token } = await createSession(db, u.id, new Date(Date.now() - SESSION_TTL_MS - 1000));
    expect(await findUserBySession(db, token)).toBeNull();
    expect(await db.select().from(sessions)).toEqual([]);
  });

  it('returns null after the session is deleted', async () => {
    const u = await newUser();
    const { token } = await createSession(db, u.id);
    await deleteSession(db, token);
    expect(await findUserBySession(db, token)).toBeNull();
  });
});
