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

## Run (development)
1. Start the database and Redis:
   ```bash
   docker compose up -d db redis
   ```
2. Start the API (http://localhost:3001, health check at `/health`):
   ```bash
   npm run dev:api
   ```
3. In another terminal, start the web app (http://localhost:5173). Requests to `/api/*` go to the API:
   ```bash
   npm run dev:web
   ```

Alternative: run the API in Docker too with `docker compose up -d --build` (then only `npm run dev:web` on the host).

Stop everything: `docker compose down` (add `-v` to also delete the database data).

## Services and ports
| Service | URL / port |
|---|---|
| Web (Vite) | http://localhost:5173 |
| API (Fastify) | http://localhost:3001 |
| Postgres 18 + pgvector | localhost:5432 |
| Redis 8 | localhost:6379 |

## Checks
```bash
npm run typecheck   # TypeScript, both apps
npm test            # tests + coverage (fails below 80%)
npm run build       # production build of the web app
```

## Project layout
```
apps/api    Fastify API (Node runs the TypeScript directly, no build step)
apps/web    React + Vite + Tailwind web app (mobile-first)
docs/       Milestones and project docs
```

Rules for contributors and AI assistants: [CLAUDE.md](CLAUDE.md).
