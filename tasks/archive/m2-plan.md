# Implementation Plan: M2 — Data model & accounts

Spec (approved 2026-12-01): vault `~/projetos/second-brain/projects/ai-horoscope/specs/m2-accounts.md`.
Task checklist: [m2-todo.md](m2-todo.md).

## Overview
API-only accounts: sign up, log in, log out, read `/me`. Postgres `users` + `sessions` tables via Drizzle migrations, argon2id with Node's built-in `crypto.argon2`, hashed session tokens in an `HttpOnly` cookie, shared zod schemas in a new `packages/shared` workspace that the M3 modal will reuse.

## Architecture decisions
- **`packages/shared` workspace** (add `packages/*` to root `workspaces`). The API imports `@ai-horoscope/shared` as `.ts` source. Node resolves the workspace symlink to its real path (outside `node_modules`), so type stripping still works — proven in Task 1 before anything builds on it.
- **Validation in handlers with `schema.parse()`**, not a Fastify type provider (no extra dependency). One app error handler maps `ZodError → 400` with per-field messages.
- **Test database created by Vitest `globalSetup`:** connect to the `postgres` maintenance DB, `CREATE DATABASE horoscope_test` if missing, run Drizzle migrations, truncate tables between tests. Avoids Docker init scripts, which only run on a fresh volume (ours already has data).
- **Test DB URL derived from `DATABASE_URL`** (same server, database name `horoscope_test`), so no new env var.
- **Docker API image** builds from the repo root so it can copy `packages/shared` (today it copies only `apps/api`).
- **Rate limit in memory** (`@fastify/rate-limit` default store) — one API instance for now.
- Session lookups join `sessions → users` in one query; expired sessions return `401` (deleted lazily on access).

## Dependency graph
```
T1 shared schemas ─────────────┐
T2 DB schema + migrations + test DB harness
   ├── T3 password (argon2id)   │
   └── T4 sessions             │
         └── T5 signup route ◀─┘  (needs T1–T4)
               └── T6 login, /me, logout
                     └── T7 rate limit + security cases
T8 Docker + README (after T1, T2)
T9 reviews (after all)
```

## Task list
### Phase 1: Foundation
- [x] T1: `packages/shared` with signup/login zod schemas (risk: type stripping across workspaces)
- [x] T2: Drizzle schema, first migration, DB client, test DB harness
### Checkpoint A: foundation — typecheck + tests green, migration applies to a fresh DB
### Phase 2: Auth core
- [x] T3: Password hashing (argon2id)
- [x] T4: Session store (hashed tokens)
- [x] T5: `POST /auth/signup` slice
### Checkpoint B: a user can sign up end to end via `curl`
### Phase 3: Complete the flow
- [x] T6: `POST /auth/login`, `GET /me`, `POST /auth/logout`
- [x] T7: Rate limit + security test cases
- [x] T8: Docker image + README + `.env.example`
### Checkpoint C: all spec success criteria met
- [x] T9: `/thermo-nuclear-code-quality-review` + `/security-review` (Gustavo runs; Claude fixes findings)

## Deviations from the plan (2026-12-01)
- `db:migrate` uses the runtime migrator (`apps/api/src/db/migrate.ts`, drizzle-orm) instead of `drizzle-kit migrate`. The same function migrates the test DB and runs on container start. `drizzle-kit` is only used for `db:generate`.
- Signup and login share one rate-limit counter: `@fastify/rate-limit` is registered inside a scoped plugin that holds only those two routes (per-route config kept separate counters).
- `text/plain` body parser removed, so text/plain posts get `415` too (stricter CSRF defence).
- Known limit: rate limit keys on the socket IP; behind Docker/a proxy every user shares one bucket. Fix in M9 with `trustProxy` set to the real proxy (not `true`).

## Risks and mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Node type stripping refuses `.ts` from the shared workspace | High | T1 runs `node` on an API file importing the package before anything depends on it. Fallback: build `packages/shared` to JS with `tsc`. |
| `drizzle-kit` (bundles its own esbuild/tsx) fails with TypeScript 7 / Node 26 or our `.ts` import extensions | Med | T2 generates the first migration immediately. Fallback: plain `.js` `drizzle.config` or hand-written SQL migration. |
| `crypto.argon2` behaviour or PHC encoding: Node returns raw bytes, not a PHC string | Med | T3 writes small encode/parse helpers with tests (salt + params stored with the hash). |
| Integration tests flaky from shared DB state | Med | Run test files sequentially (`fileParallelism: false`) and truncate in `beforeEach`. |
| Docker volume already has data, so init scripts never run | Low | Test DB created by `globalSetup` instead. |
| Coverage < 80% because of DB glue code | Low | Integration tests exercise the real code paths; only `server.ts` excluded. |

## Parallelization
T1 and T2 are independent; T3 is independent of T2. Everything from T5 on is sequential (same files). Single session is fine — total is small.

## Open questions
None blocking. Review skills in T9 are user-invoked (`disable-model-invocation`), so Gustavo starts them.
