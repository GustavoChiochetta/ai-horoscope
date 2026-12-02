import { createHash, randomBytes } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { sessions, users, type User } from '../db/schema.ts';

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const SESSION_COOKIE = 'sid';

// The database stores only the SHA-256 of the token, so a database leak does not leak sessions.
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(db: Db, userId: string, now = new Date()) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await db.insert(sessions).values({ id: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

/** The session's user, or null if the token is unknown or expired (an expired session is deleted). */
export async function findUserBySession(db: Db, token: string, now = new Date()): Promise<User | null> {
  const id = hashToken(token);
  const [row] = await db
    .select({ user: users, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, id));
  if (!row) return null;
  if (row.expiresAt > now) return row.user;
  await db.delete(sessions).where(eq(sessions.id, id));
  return null;
}

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by `requireUser`; only read it on routes that use that hook. */
    user: User;
  }
}

/** preHandler hook: answers 401 without a valid session, otherwise sets `req.user`. */
export const requireUser = (db: Db) => async (req: FastifyRequest, reply: FastifyReply) => {
  const token = req.cookies[SESSION_COOKIE];
  const user = token ? await findUserBySession(db, token) : null;
  if (!user) return reply.code(401).send({ error: 'Not logged in' });
  req.user = user;
};

export async function deleteSession(db: Db, token: string) {
  await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
}
