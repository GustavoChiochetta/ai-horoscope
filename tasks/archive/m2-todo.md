# M2 tasks — Data model & accounts

Plan: [m2-plan.md](m2-plan.md). Spec: vault `projects/ai-horoscope/specs/m2-accounts.md`.
Every task: `npm run typecheck && npm test` green, coverage ≥ 80%, before it is checked.

**Status 2026-12-01:** T1–T8 and Checkpoints A–C done (30 API tests, 17 shared, 1 web; API coverage ~88%). Checkpoint B's human review skipped: Gustavo said to execute all tasks. T9 done: `/security-review` (no finding ≥ 8; one PII-in-logs note fixed) and `/thermo-nuclear-code-quality-review` (signup uses `onConflictDoNothing`, session lookup simplified, safe error logging); commit pending.

## Phase 1: Foundation

## Task 1: `packages/shared` with auth zod schemas
**Description:** New workspace `@ai-horoscope/shared` exporting `signupSchema` and `loginSchema` (zod 4) with every rule from the spec. Proves the API can import it under Node type stripping and the web can typecheck it.

**Acceptance criteria:**
- [x] Email trimmed + lowercased, max 254, `emailConfirm` must match; phone E.164; names 1–80 trimmed; password 10–128 with matching confirm; `acceptTerms` must be `true`.
- [x] Each rule has a valid and an invalid test case.
- [x] `node -e` / a tiny API file importing `@ai-horoscope/shared` runs without a type-stripping error.

**Verification:**
- [x] `npm test -w packages/shared` (coverage ≥ 80%)
- [x] `npm run typecheck` (all workspaces)

**Dependencies:** None
**Files:** `package.json` (workspaces), `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/vitest.config.ts`, `packages/shared/src/auth.ts`, `packages/shared/src/auth.test.ts`
**Scope:** M

## Task 2: Drizzle schema, first migration, DB client, test DB harness
**Description:** `users` and `sessions` tables exactly as in the spec (uuidv7 ids, snake_case columns), generated SQL migration committed, `db:generate` / `db:migrate` scripts, and a Vitest `globalSetup` that creates and migrates `horoscope_test`.

**Acceptance criteria:**
- [x] `npm run db:migrate -w apps/api` creates both tables on the dev DB; re-running is a no-op.
- [x] A test inserts a user and reads it back through Drizzle on `horoscope_test`.
- [x] Unique email and `ON DELETE CASCADE` on sessions verified by a test.

**Verification:**
- [x] `docker compose up -d db && npm test -w apps/api`
- [x] `psql … -c '\d users'` shows the spec's columns

**Dependencies:** None
**Files:** `apps/api/package.json`, `apps/api/drizzle.config.ts`, `apps/api/src/db/schema.ts`, `apps/api/src/db/client.ts`, `apps/api/drizzle/0000_*.sql`, `apps/api/vitest.config.ts`, `apps/api/src/test/global-setup.ts`
**Scope:** M (generated SQL not counted)

### Checkpoint A
- [x] `npm run typecheck && npm test && npm run build` green
- [x] Migration applies to a fresh database (`docker compose down -v` not required: test DB is created fresh)

## Phase 2: Auth core

## Task 3: Password hashing (argon2id)
**Description:** `hashPassword` / `verifyPassword` using Node `crypto.argon2` (argon2id, 19 MiB, 2 passes, parallelism 1, 16-byte salt) encoded as a PHC string; constant-time compare; exported `DUMMY_HASH` for login timing.

**Acceptance criteria:**
- [x] Hash starts with `$argon2id$v=19$m=19456,t=2,p=1$`; two hashes of the same password differ.
- [x] Right password verifies, wrong one fails, malformed hash fails without throwing.

**Verification:** `npm test -w apps/api -- password`
**Dependencies:** None
**Files:** `apps/api/src/auth/password.ts`, `apps/api/src/auth/password.test.ts`
**Scope:** S

## Task 4: Session store
**Description:** `createSession(db, userId)` returns a random 32-byte token and stores its SHA-256 with a 30-day expiry; `findUserBySession(db, token)` returns the user or `null` (expired → `null` and deleted); `deleteSession(db, token)`.

**Acceptance criteria:**
- [x] The raw token is never stored (test reads the row and checks it differs from the token).
- [x] Expired session → `null`; deleted session → `null`.

**Verification:** `npm test -w apps/api -- session`
**Dependencies:** T2
**Files:** `apps/api/src/auth/session.ts`, `apps/api/src/auth/session.test.ts`
**Scope:** S

## Task 5: `POST /auth/signup` slice
**Description:** Register `@fastify/cookie`, the app error handler (`ZodError → 400` with field errors, unique violation → `409`), and the signup route: validate with `signupSchema`, hash, insert, create session, set `sid` cookie, return the public user.

**Acceptance criteria:**
- [x] Valid body → `201`, public user (no `passwordHash`), `sid` cookie `HttpOnly; SameSite=Lax; Path=/`, `Secure` when `NODE_ENV=production`.
- [x] Invalid body → `400` with per-field errors; duplicate email in any case → `409`; form-encoded body → `415`.

**Verification:**
- [x] `npm test -w apps/api -- routes`
- [x] Manual: `curl -i -X POST localhost:3001/auth/signup -H 'content-type: application/json' -d '{…}'`

**Dependencies:** T1, T3, T4
**Files:** `apps/api/src/app.ts`, `apps/api/src/auth/routes.ts`, `apps/api/src/auth/routes.test.ts`, `apps/api/src/app.test.ts`
**Scope:** M

### Checkpoint B
- [x] All tests green, coverage ≥ 80%
- [x] Manual signup via `curl` against `npm run dev:api` works and the row appears in Postgres
- [x] Quick review with Gustavo before Phase 3

## Phase 3: Complete the flow

## Task 6: Login, `/me`, logout
**Description:** `POST /auth/login` (dummy-hash verify for unknown emails, same `401` body), `GET /me` reading the `sid` cookie, `POST /auth/logout` deleting the session and clearing the cookie.

**Acceptance criteria:**
- [x] Right credentials → `200` + new session cookie; wrong password and unknown email → identical `401` body.
- [x] `/me` → `200` with cookie; `401` without, expired, or after logout.
- [x] Logout without a session → `204`.

**Verification:** `npm test -w apps/api -- routes`
**Dependencies:** T5
**Files:** `apps/api/src/auth/routes.ts`, `apps/api/src/auth/routes.test.ts`
**Scope:** S

## Task 7: Rate limit and security cases
**Description:** `@fastify/rate-limit` on signup and login (10/min/IP); logger redacts `authorization`, `cookie`, `set-cookie` and auth bodies; tests for every security case in the spec.

**Acceptance criteria:**
- [x] 11th auth request in a minute → `429`.
- [x] No response from any auth route contains `passwordHash` or `$argon2id$`.
- [x] Captured logs contain no password or token during signup and login.

**Verification:** `npm test -w apps/api`
**Dependencies:** T6
**Files:** `apps/api/src/app.ts`, `apps/api/src/auth/routes.ts`, `apps/api/src/auth/security.test.ts`
**Scope:** S

## Task 8: Docker image, README, `.env.example`
**Description:** API Docker image builds from the repo root and includes `packages/shared`; compose runs migrations before the API starts; README documents `db:generate`, `db:migrate`, the test database and any env change.

**Acceptance criteria:**
- [x] `docker compose up -d --build` → `/health` ok and `POST /auth/signup` works against the container.
- [x] README "Run" and "Checks" sections are correct when followed from a fresh clone.

**Verification:**
- [x] `docker compose up -d --build && curl 127.0.0.1:3001/health`
- [x] Follow README steps literally

**Dependencies:** T1, T2 (final check after T7)
**Files:** `apps/api/Dockerfile`, `docker-compose.yml`, `README.md`, `.env.example`, `.dockerignore`
**Scope:** M

### Checkpoint C
- [x] Every success criterion in the spec checked
- [x] `npm run typecheck && npm test && npm run build` green, coverage ≥ 80% in every workspace

## Task 9: Reviews
**Description:** Gustavo runs `/thermo-nuclear-code-quality-review` and `/security-review`; Claude fixes the findings; vault log and spec status updated; commit + push on approval.

**Acceptance criteria:**
- [x] Both reviews run; every finding fixed or recorded as accepted risk in the vault.

**Verification:** re-run Checkpoint C commands after fixes
**Dependencies:** T1–T8
**Files:** depends on findings; vault `log.md`, `index.md`
**Scope:** S–M
