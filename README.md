# AI Horoscope

Web app: enter your birth data, pay once (€5 / R$29.90), and receive your full birth chart explained, by email, WhatsApp and on your account page.

Status: MVP in progress. Milestones: [docs/milestones.md](docs/milestones.md).

## Requirements
- Node.js **26** (see `.nvmrc`; with nvm: `nvm use`)
- npm 11+ (ships with Node 26)
- Docker + Docker Compose

## Setup
```bash
nvm use
npm install
cp .env.example .env   # then edit the values
```
`.env` is required: the API exits with `DATABASE_URL is required` without it.

## Run (development)
1. Start the database and Redis:
   ```bash
   docker compose up -d db redis
   ```
2. Apply database migrations (safe to re-run; run again after pulling new migrations):
   ```bash
   npm run db:migrate -w apps/api
   ```
3. Start the API (http://localhost:3001, health check at `/health`):
   ```bash
   npm run dev:api
   ```
4. In another terminal, start the web app (http://localhost:5173). Requests to `/api/*` go to the API:
   ```bash
   npm run dev:web
   ```

Alternative: run the API in Docker too with `docker compose up -d --build` (it applies migrations on start; then only `npm run dev:web` on the host).

Stop everything: `docker compose down` (add `-v` to also delete the database data).

## Services and ports
| Service | URL / port |
|---|---|
| Web (Vite) | http://localhost:5173 |
| API (Fastify) | http://localhost:3001 |
| Postgres 18 + pgvector | localhost:5432 |
| Redis 8 | localhost:6379 |

## Database
- Schema: `apps/api/src/db/schema.ts` (Drizzle). Migrations: `apps/api/drizzle/` (committed SQL).
- After changing the schema, create a migration, then apply it:
  ```bash
  npm run db:generate -w apps/api
  npm run db:migrate -w apps/api
  ```

## API (accounts)
| Endpoint | What it does |
|---|---|
| `POST /auth/signup` | Create an account, start a session (`sid` cookie) |
| `POST /auth/login` | Log in, start a session |
| `POST /auth/logout` | End the session |
| `GET /me` | The logged-in user |

Signup and login allow 10 requests per minute per IP.

## Checks
```bash
npm run typecheck   # TypeScript, all workspaces
npm test            # tests + coverage (fails below 80%)
npm run build       # production build of the web app
```
API tests need Postgres running (`docker compose up -d db`). They create and migrate a separate `horoscope_test` database automatically; your dev data is not touched.

## Project layout
```
apps/api         Fastify API (Node runs the TypeScript directly, no build step)
apps/web         React + Vite + Tailwind web app (mobile-first)
packages/shared  Validation schemas shared by API and web (zod)
docs/            Milestones and project docs
tasks/           Current milestone plan and task list
```

Rules for contributors and AI assistants: [CLAUDE.md](CLAUDE.md).
