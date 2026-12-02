# Implementation Plan: M3 — Signup modal & payment

Spec (approved 2026-12-01): vault `~/projetos/second-brain/projects/ai-horoscope/specs/m3-signup-payment.md`.
Branch: `milestone/m3-signup-payment` → PR to `main`, merged by Gustavo.
Task checklist: [tasks/todo.md](todo.md). Previous milestone: [archive/m2-plan.md](archive/m2-plan.md).

## Overview
Three modules in order: `places` (GeoNames import + search API), `orders` (orders table, Stripe Checkout, signed webhook, one BullMQ job per paid order), `signup-ui` (responsive modal, place combobox, phone picker, result pages). Cards only, €5 / R$29.90 chosen by the phone's country code.

## Architecture decisions
- **No `unaccent` extension.** The import precomputes `search_names` (lowercased, accents removed with `normalize('NFD')`) and the API normalizes `q` the same way in JS. Only `pg_trgm` is needed, created in migration `0001` (`CREATE EXTENSION IF NOT EXISTS pg_trgm`; the Docker Postgres user is a superuser).
- **Import uses the system `unzip`** (present on macOS and in Alpine/busybox) through `child_process`, so no zip dependency. The parser is a pure function over lines, tested with a small fixture; the script only downloads, unzips and calls it.
- **External services are injected into `buildApp`:** `payments` (`createCheckout`, `parseWebhook`) and `queue` (`enqueueReport`). Tests pass fakes; `server.ts` passes the real Stripe and BullMQ ones. One extra test runs the real BullMQ queue against Redis to prove `jobId` dedupe.
- **Raw body only on the webhook:** the webhook route lives in its own Fastify plugin that registers an `application/json` parser with `parseAs: 'buffer'`, so the rest of the API keeps normal JSON parsing.
- **Prices and currency rule in `packages/shared`** (`PRICES`, `currencyForPhone`), used by the API (amount sent to Stripe) and the web (button label). The client never sends an amount.
- **Birth time → UTC with Node's built-in `Temporal`**, types already in TypeScript 7 (checked).
- **Web routing:** a `switch` on `location.pathname` for five fixed paths. No router dependency.
- **Headless UI** `Dialog` (focus trap, Esc, scroll lock) and `Combobox` (place search). React 19 is within its peer range (checked).

## Dependency graph
```
T1 shared orders schema + prices ─────────────────────────────┐
T2 places/countries tables (migration 0001, pg_trgm)          │
 └─ T3 GeoNames parser + import script                        │
     └─ T4 GET /places, GET /countries                        │
T5 orders table + birth time → UTC (needs T2 for place FK)    │
 └─ T6 POST /orders, GET /orders/:id + Stripe adapter ◀───────┤
     └─ T7 webhook + BullMQ queue (idempotent)                │
T8 web shell: api client, pages, footer ◀─────────────────────┘
 └─ T9 PhoneInput + PlaceCombobox (needs T4)
     └─ T10 SignupModal end to end (needs T6)
         └─ T11 browser checks 360/768/desktop with Stripe test mode (needs T7 + Stripe keys)
T12 README, env, Docker, reviews, PR
```

## Task list
### Phase 1: `places`
- [x] T1: Shared order schema, prices, currency rule
- [x] T2: `places` + `countries` tables (migration `0001`)
- [x] T3: GeoNames parser + `places:import` script
- [x] T4: `GET /places`, `GET /countries`
### Checkpoint A: place search works on the real import
### Phase 2: `orders`
- [x] T5: `orders` table + birth time → UTC
- [x] T6: `POST /orders`, `GET /orders/:id`, Stripe Checkout adapter
- [x] T7: Stripe webhook + BullMQ `reports` queue
### Checkpoint B: paid test order → exactly one job (needs Gustavo's Stripe test keys + Stripe CLI)
### Phase 3: `signup-ui`
- [x] T8: Web shell (API client, pages, footer)
- [x] T9: `PhoneInput` + `PlaceCombobox`
- [x] T10: `SignupModal` end to end
- [x] T11: Browser checks at 360 / 768 / desktop
### Checkpoint C: all spec success criteria met
- [ ] T12: README, env, Docker, reviews, PR

## Risks and mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Gustavo's Stripe test keys / Stripe CLI not ready by Checkpoint B | High | Everything before is tested with fakes and Stripe's signing helper. Gustavo: `brew install stripe/stripe-cli/stripe`, `stripe login`, put `STRIPE_SECRET_KEY` (test, `sk_test_…`) and the `whsec_…` from `stripe listen` in `.env`. Claude never types the keys. |
| GeoNames file layout differs from expectations (column order, `countryInfo` phone column) | Med | T3 parses by documented column index and checks a sample of real rows (Milan, São Paulo) after import. |
| Trigram search too slow or ranks badly on ~130k rows with alternate names | Med | GIN `gin_trgm_ops` index; rank by similarity then population; success criterion is p95 < 100 ms locally. Fallback: prefix search on `ascii_name` first. |
| `pg_trgm` needs superuser in production | Low | Fine in Docker dev; note for M9 hosting choice. |
| Rate limit (10/min per IP) trips during manual testing, since Vite's proxy sends every request from 127.0.0.1 | Low | Known M2 limit. Restart the API to reset the in-memory counter if it trips. |
| Headless UI combobox + native date/time inputs behave differently on iOS Safari | Med | T11 checks in the browser pane at mobile size; native pickers are the most reliable choice on phones. |
| Webhook and enqueue are not atomic | Low | Conditional `pending → paid` update, then enqueue whenever the order is `paid` with `jobId = order id`. A crash between them is fixed by Stripe's retry; duplicates are ignored by BullMQ. |

## Parallelization
`places` (T2–T4) and T5 are independent; T8 can start any time. Everything else is sequential. One session is fine.

## Needs from Gustavo
- Before Checkpoint B: Stripe CLI installed and logged in; test keys in `.env`.
- At T3: OK to download GeoNames (already approved in the spec).
