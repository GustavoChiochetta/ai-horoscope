# AI Horoscope

Web app: enter your birth data, pay once (€5 / R$29.90), and receive your full birth chart explained, by email, WhatsApp and on your account page.

Status: MVP in progress. Milestones: [docs/milestones.md](docs/milestones.md).

## Requirements
- Node.js **26** (see `.nvmrc`; with nvm: `nvm use`)
- npm 11+ (ships with Node 26)
- Docker + Docker Compose
- `unzip` (preinstalled on macOS) for the one-time place import
- [Stripe CLI](https://docs.stripe.com/stripe-cli) and a Stripe account in **test mode**: `brew install stripe/stripe-cli/stripe`, then `stripe login`

## Setup
```bash
nvm use
npm install
cp .env.example .env   # then edit the values
```
`.env` is required. The API refuses to start without `DATABASE_URL`, `REDIS_URL`, `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`.

| Variable | Where it comes from |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe Dashboard (test mode) → Developers → API keys → secret key `sk_test_…`. Never use a live key. |
| `STRIPE_WEBHOOK_SECRET` | Printed by `stripe listen` (step 4 below), `whsec_…` |

## Run (development)
1. Start the database and Redis:
   ```bash
   docker compose up -d db redis
   ```
2. Apply database migrations (safe to re-run; run again after pulling new migrations):
   ```bash
   npm run db:migrate -w apps/api
   ```
3. Import places and countries (one time, ~15 s; downloads ~10 MB from GeoNames; safe to re-run):
   ```bash
   npm run places:import -w apps/api
   ```
4. In another terminal, forward Stripe test webhooks to the API. Copy the `whsec_…` it prints into `.env` as `STRIPE_WEBHOOK_SECRET` the first time:
   ```bash
   stripe listen --forward-to localhost:3001/webhooks/stripe
   ```
5. Start the API (http://localhost:3001, health check at `/health`):
   ```bash
   npm run dev:api
   ```
6. In another terminal, start the web app (http://localhost:5173). Requests to `/api/*` go to the API:
   ```bash
   npm run dev:web
   ```
7. Open http://localhost:5173, click "Get my birth chart", and pay with Stripe's test card `4242 4242 4242 4242` (any future date, any CVC).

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

## Birth charts
- `apps/api/src/chart/` calculates natal charts in our own code with [astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT): tropical zodiac, Placidus houses (Whole Sign above 66° latitude), 10 planets + mean North Node, 5 major aspects.
- Paid orders get their chart stored in the `charts` table (`saveChartForOrder`; the report worker calls it from M6).
- Print any chart (uses the place import):
  ```bash
  npm run chart -w apps/api -- --date 1990-07-15 --time 14:30 --place milano
  ```
- Accuracy is tested against NASA JPL Horizons (planets, 1′) and Astrodienst (angles and houses, 0.1°); reference values and their sources are in `apps/api/src/chart/reference.ts`.

## API
| Endpoint | What it does |
|---|---|
| `POST /auth/signup` | Create an account, start a session (`sid` cookie) |
| `POST /auth/login` | Log in, start a session |
| `POST /auth/logout` | End the session |
| `GET /me` | The logged-in user |
| `GET /places?q=milano` | Up to 10 birth places (accent-insensitive), with coordinates and timezone |
| `GET /countries` | Countries with phone dial codes |
| `POST /orders` | Logged in: create an order from birth data, returns the Stripe Checkout URL |
| `GET /orders/:id` | Logged in, own orders only: payment status |
| `POST /webhooks/stripe` | Stripe only (signature checked): marks orders paid/failed, queues one `reports` job per paid order |

Prices: €5, or R$29,90 for Brazilian (+55) phone numbers. Cards only for now.

Signup and login allow 10 requests per minute per IP.

## Checks
```bash
npm run typecheck   # TypeScript, all workspaces
npm test            # tests + coverage (fails below 80%)
npm run build       # production build of the web app
```
API tests need Postgres and Redis running (`docker compose up -d db redis`). They create and migrate a separate `horoscope_test` database automatically; your dev data is not touched.

## Project layout
```
apps/api         Fastify API (Node runs the TypeScript directly, no build step)
apps/web         React + Vite + Tailwind web app (mobile-first)
packages/shared  Validation schemas shared by API and web (zod)
docs/            Milestones and project docs
tasks/           Current milestone plan and task list
```

Rules for contributors and AI assistants: [CLAUDE.md](CLAUDE.md).
