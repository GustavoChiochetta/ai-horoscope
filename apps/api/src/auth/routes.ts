import type { FastifyInstance, FastifyReply } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { eq } from 'drizzle-orm';
import { loginSchema, signupSchema } from '@ai-horoscope/shared';
import type { Db } from '../db/client.ts';
import { users, type User } from '../db/schema.ts';
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.ts';
import { createSession, deleteSession, findUserBySession } from './session.ts';

const COOKIE = 'sid';

export function toPublicUser(u: User) {
  return { id: u.id, email: u.email, phone: u.phone, firstName: u.firstName, lastName: u.lastName, createdAt: u.createdAt };
}

export async function authRoutes(app: FastifyInstance, { db, rateLimitMax }: { db: Db; rateLimitMax: number }) {
  async function startSession(reply: FastifyReply, userId: string) {
    const { token, expiresAt } = await createSession(db, userId);
    reply.setCookie(COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      expires: expiresAt,
    });
  }

  // Signup and login share one counter per IP (own plugin scope, so /me and logout are not limited).
  // shortcut: in-memory store, fine for one API instance; switch to the Redis store when running more than one.
  // shortcut: keyed on the socket IP; behind Docker or a reverse proxy all users share one bucket.
  //   Set Fastify `trustProxy` to the real proxy address before production (M9), never a blanket `true`.
  await app.register(async (limitedApp) => {
    await limitedApp.register(rateLimit, { max: rateLimitMax, timeWindow: '1 minute' });

    limitedApp.post('/auth/signup', async (req, reply) => {
      const { emailConfirm, passwordConfirm, acceptTerms, password, ...profile } = signupSchema.parse(req.body);
      const [user] = await db
        .insert(users)
        .values({ ...profile, passwordHash: await hashPassword(password), termsAcceptedAt: new Date() })
        .onConflictDoNothing({ target: users.email })
        .returning();
      if (!user) return reply.code(409).send({ error: 'Email already registered' });
      await startSession(reply, user.id);
      return reply.code(201).send(toPublicUser(user));
    });

    limitedApp.post('/auth/login', async (req, reply) => {
      const { email, password } = loginSchema.parse(req.body);
      const [user] = await db.select().from(users).where(eq(users.email, email));
      // Verify even for unknown emails so response time does not reveal which emails exist.
      const ok = await verifyPassword(user?.passwordHash ?? DUMMY_HASH, password);
      if (!user || !ok) return reply.code(401).send({ error: 'Invalid email or password' });
      await startSession(reply, user.id);
      return toPublicUser(user);
    });
  });

  app.post('/auth/logout', async (req, reply) => {
    const token = req.cookies[COOKIE];
    if (token) await deleteSession(db, token);
    reply.clearCookie(COOKIE, { path: '/' });
    return reply.code(204).send();
  });

  app.get('/me', async (req, reply) => {
    const token = req.cookies[COOKIE];
    const user = token ? await findUserBySession(db, token) : null;
    if (!user) return reply.code(401).send({ error: 'Not logged in' });
    return toPublicUser(user);
  });
}
