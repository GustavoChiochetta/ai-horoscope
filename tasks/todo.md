# M3 tasks — Signup modal & payment

Plan: [plan.md](plan.md). Spec: vault `projects/ai-horoscope/specs/m3-signup-payment.md`. Branch: `milestone/m3-signup-payment`.
Every task: `npm run typecheck && npm test` green, coverage ≥ 80%, before it is checked. Commit after each task on the branch.

**Status 2026-12-01:** T1–T10 done. Checkpoint A done (172,220 places, search p95 13 ms). T11: layout, sign-up, place search, logged-in mode and the payment-unavailable message checked at 375 / 768 / 1024 px with a dummy Stripe key; it found and fixed 3 bugs. 2026-12-02: real Stripe test payment done (Checkpoint B + T11): signup modal at 375 px → Stripe sandbox Checkout €5.00 → test card → success page "Payment received" → order `paid`, birth UTC 12:30Z, one `reports` job; the event delivered 3 times (2 resends) → still one job.

## Phase 1: `places`

## Task 1: Shared order schema, prices, currency rule
**Description:** `packages/shared/src/orders.ts` with `PRICES` (`eur: 500`, `brl: 2990`), `currencyForPhone(e164)` (`+55` → `brl`, else `eur`), `formatPrice(currency)` ("€5", "R$29,90"), and `createOrderSchema` (`birthDate` ISO date not in the future and not before 1900, `birthTime` `HH:MM`, `placeId` positive integer).

**Acceptance criteria:**
- [x] `currencyForPhone('+5511987654321') === 'brl'`, `currencyForPhone('+393401234567') === 'eur'`.
- [x] Schema rejects a future date, a 1899 date, `25:00`, `placeId: 0`.

**Verification:** `npm test -w packages/shared`
**Dependencies:** None
**Files:** `packages/shared/src/orders.ts`, `packages/shared/src/orders.test.ts`, `packages/shared/src/index.ts`
**Scope:** S

## Task 2: `places` + `countries` tables (migration `0001`)
**Description:** Drizzle tables per the spec with a GIN `gin_trgm_ops` index on `places.search_names`; migration starts with `CREATE EXTENSION IF NOT EXISTS pg_trgm`.

**Acceptance criteria:**
- [x] `npm run db:migrate -w apps/api` applies `0001` on dev and test DBs.
- [x] A test inserts a place and finds it with a `%` (similarity) query using the index.

**Verification:** `npm test -w apps/api -- schema`
**Dependencies:** None
**Files:** `apps/api/src/db/schema.ts`, `apps/api/drizzle/0001_*.sql`, `apps/api/src/db/schema.test.ts`, `apps/api/src/test/db.ts` (truncate list)
**Scope:** S

## Task 3: GeoNames parser + `places:import` script
**Description:** Pure parsers for `cities1000.txt`, `admin1CodesASCII.txt`, `countryInfo.txt` (skip `#` lines) producing place and country rows; `search_names` = lowercased, accent-free name + ascii name + alternate names. Script `npm run places:import -w apps/api` downloads the three files to a temp folder, unzips with `unzip -p`, and replaces both tables in one transaction (batched inserts).

**Acceptance criteria:**
- [x] Fixture test: Milan row → `region: 'Lombardy'`, `timezone: 'Europe/Rome'`, `search_names` contains `milano`; São Paulo → contains `sao paulo`; Italy → `dial_code: '39'`.
- [x] Real run: ~130k places, ~250 countries; re-run gives the same counts (no duplicates).

**Verification:**
- [x] `npm test -w apps/api -- places`
- [x] `npm run places:import -w apps/api` then `select count(*) from places`

**Dependencies:** T2
**Files:** `apps/api/src/places/geonames.ts`, `apps/api/src/places/geonames.test.ts`, `apps/api/src/places/import.ts`, `apps/api/src/places/fixtures/*`, `apps/api/package.json`
**Scope:** M

## Task 4: `GET /places`, `GET /countries`
**Description:** `GET /places?q=` (normalize `q` like the import, min 2 chars, trigram match, order by similarity then population, limit 10, return `id, name, region, country, lat, lon, timezone`); `GET /countries` sorted by name.

**Acceptance criteria:**
- [x] `q=milano` → Milan first; `q=SÃO paulo` → São Paulo first; `q=m` → `400`.
- [x] On the real import, `GET /places?q=milano` p95 < 100 ms locally (`autocannon`-free check: 20 timed requests in a test script).

**Verification:** `npm test -w apps/api -- places`; manual `curl 'localhost:3001/places?q=milano'`
**Dependencies:** T3
**Files:** `apps/api/src/places/routes.ts`, `apps/api/src/places/routes.test.ts`, `apps/api/src/app.ts`
**Scope:** S

### Checkpoint A
- [x] Gates green; real import done; Milan / São Paulo / a small Italian town found
- [x] Commit `places` on the branch

## Phase 2: `orders`

## Task 5: `orders` table + birth time → UTC
**Description:** `orders` table per the spec (migration `0002`, status and currency checks). `toUtc(date, time, timezone)` with `Temporal.PlainDateTime…toZonedDateTime(tz, { disambiguation: 'compatible' })`.

**Acceptance criteria:**
- [x] `toUtc('1990-07-15','14:30','Europe/Rome')` → `1990-07-15T12:30:00Z`; `toUtc('1990-03-25','02:30','Europe/Rome')` (DST gap) → `1990-03-25T01:30:00Z`; `America/Sao_Paulo` case correct.
- [x] Deleting a user deletes their orders.

**Verification:** `npm test -w apps/api -- orders`
**Dependencies:** T2
**Files:** `apps/api/src/db/schema.ts`, `apps/api/drizzle/0002_*.sql`, `apps/api/src/orders/birth-time.ts`, `apps/api/src/orders/birth-time.test.ts`
**Scope:** S

## Task 6: `POST /orders`, `GET /orders/:id`, Stripe Checkout adapter
**Description:** `buildApp` takes `payments`. `POST /orders` (session required): validate with `createOrderSchema`, load place (`400` if unknown), currency from the user's phone, insert `pending` order with snapshot + UTC, call `payments.createCheckout(order, user)`, save `stripe_session_id`, return `{ checkoutUrl }`. `GET /orders/:id`: owner only, else `404`. `payments/stripe.ts` builds the real Checkout Session (`mode: 'payment'`, `price_data`, `client_reference_id`, `customer_email`, `payment_method_types: ['card']`, success/cancel URLs from `WEB_ORIGIN`).

**Acceptance criteria:**
- [x] `401` without session; `400` for future date or unknown place; fake `createCheckout` receives `amount_cents` 500 for an Italian phone and 2990 for a Brazilian one.
- [x] `GET /orders/:id` → `200` for owner, `404` for another user and for a random uuid.

**Verification:** `npm test -w apps/api -- orders`
**Dependencies:** T1, T5
**Files:** `apps/api/src/orders/routes.ts`, `apps/api/src/orders/routes.test.ts`, `apps/api/src/payments/stripe.ts`, `apps/api/src/app.ts`, `apps/api/src/test/app.ts`
**Scope:** M

## Task 7: Stripe webhook + BullMQ `reports` queue
**Description:** `queue.ts` (`enqueueReport(orderId)` → `queue.add('report', { orderId }, { jobId: orderId })`). Webhook plugin with raw-body parser; `payments.parseWebhook(rawBody, signature)` wraps `stripe.webhooks.constructEvent`. Handles `checkout.session.completed` (paid only when `payment_status === 'paid'`), `checkout.session.async_payment_succeeded` → conditional `pending → paid` then enqueue if `paid`; `async_payment_failed` → `failed`. Unknown events → `200` ignored. `server.ts` wires real Stripe + BullMQ from env.

**Acceptance criteria:**
- [x] Unsigned / wrongly signed body → `400`, order unchanged.
- [x] Signed `completed` + `paid` → order `paid`, 1 job; same event 3 times → still 1 job.
- [x] `completed` + `unpaid` → `pending`; then `async_payment_succeeded` → `paid` + 1 job; `async_payment_failed` → `failed`, no job.
- [x] Real BullMQ test (Redis DB 1): `enqueueReport` twice with the same id → `getJobCounts` total 1.

**Verification:** `npm test -w apps/api -- webhook queue`
**Dependencies:** T6
**Files:** `apps/api/src/payments/webhook.ts`, `apps/api/src/payments/webhook.test.ts`, `apps/api/src/queue.ts`, `apps/api/src/queue.test.ts`, `apps/api/src/server.ts`
**Scope:** M

### Checkpoint B (needs Gustavo's Stripe test keys + Stripe CLI)
- [x] `stripe listen --forward-to localhost:3001/webhooks/stripe` running; create an order via `curl`, pay with `4242 4242 4242 4242` on the returned URL → order `paid`, one job in Redis
- [x] `stripe events resend <id>` → still one job
- [x] Commit `orders` on the branch

## Phase 3: `signup-ui`

## Task 8: Web shell (API client, pages, footer)
**Description:** `api.ts` (`get/post` JSON via `/api`, `credentials: 'same-origin'`, throws `ApiError {status, fields}`); `App.tsx` pathname switch for `/`, `/checkout/success`, `/checkout/cancel`, `/privacy`, `/terms`; success page polls `GET /orders/:id` every 3 s up to 1 min; footer with GeoNames CC-BY attribution and policy links. `apps/web` depends on `@ai-horoscope/shared`.

**Acceptance criteria:**
- [x] Each path renders its page; unknown path → landing.
- [x] Success page shows "being prepared" when `paid`, "waiting for payment" when `pending`.

**Verification:** `npm test -w apps/web`
**Dependencies:** T1
**Files:** `apps/web/src/api.ts`, `apps/web/src/App.tsx`, `apps/web/src/pages/CheckoutResult.tsx`, `apps/web/src/pages/Policy.tsx`, `apps/web/src/*.test.tsx`
**Scope:** M

## Task 9: `PhoneInput` + `PlaceCombobox`
**Description:** `PhoneInput`: country select (from `GET /countries`, default by browser language region, e.g. `pt-BR` → BR, `it-IT` → IT) + national number → E.164 string. `PlaceCombobox`: Headless UI `Combobox`, debounced (250 ms) `GET /places`, options "City, Region, Country", returns the selected place.

**Acceptance criteria:**
- [x] `PhoneInput` with IT + `340 123 4567` emits `+393401234567`.
- [x] Combobox: typing `mil` shows results; arrow keys + Enter select; Esc closes; touch targets ≥ 44px.

**Verification:** `npm test -w apps/web`
**Dependencies:** T4, T8
**Files:** `apps/web/src/signup/PhoneInput.tsx`, `apps/web/src/signup/PlaceCombobox.tsx`, tests, `apps/web/package.json`
**Scope:** M

## Task 10: `SignupModal` end to end
**Description:** Headless UI `Dialog` from the landing CTA. Logged-out: account + birth + consent fields, validated with `signupSchema` and `createOrderSchema` from shared, field errors under inputs. Logged-in (`GET /me` on open): birth fields only. Submit: signup (if needed) → `POST /orders` → `location.assign(checkoutUrl)`. `409` → log-in form in place (email kept). Button shows `formatPrice(currencyForPhone(phone))`. Cancel page "Try again" reopens the modal with birth data kept (sessionStorage).

**Acceptance criteria:**
- [x] Logged-out submit calls signup then orders then redirects (fetch mocked).
- [x] Logged-in user sees no account fields; `409` shows the log-in form; Brazilian phone shows "Pay R$29,90".

**Verification:** `npm test -w apps/web`
**Dependencies:** T6, T9
**Files:** `apps/web/src/signup/SignupModal.tsx`, `apps/web/src/signup/SignupModal.test.tsx`, `apps/web/src/App.tsx`
**Scope:** M

## Task 11: Browser checks at 360 / 768 / desktop
**Description:** Run API + web + `stripe listen`; in the browser pane go through the full flow with test card `4242 4242 4242 4242` at mobile (375), tablet (768) and desktop; fix layout issues found.

**Acceptance criteria:**
- [x] Full flow ends with order `paid` and one job.
- [x] At each width: no horizontal scroll (`scrollWidth === clientWidth`), interactive elements ≥ 44px tall, modal fully usable, Esc closes it, keyboard-only flow works.

**Verification:** screenshots + JS checks in the browser pane
**Dependencies:** T7, T10, Stripe keys
**Files:** whatever the fixes touch (expected: `SignupModal.tsx`, `index.css`)
**Scope:** S–M

### Checkpoint C
- [x] Every success criterion in the spec checked (except the thermo-nuclear review, in T12)
- [x] Gates green, coverage ≥ 80% in every workspace

## Task 12: README, env, Docker, reviews, PR
**Description:** README (import, Stripe CLI, new env vars, Redis now required for the API), `.env.example` (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`), compose passes Stripe env to the `api` service; Gustavo runs `/thermo-nuclear-code-quality-review` and `/security-review` (or Claude runs the latter), fixes; vault updated; push branch; `gh pr create` to `main` with spec/plan links and verification list. Gustavo merges.

**Acceptance criteria:**
- [x] README steps work from a fresh clone (with Gustavo's keys).
- [ ] Both reviews run, findings fixed or recorded; PR open, not merged by Claude.

**Verification:** follow README literally; `gh pr view`
**Dependencies:** T1–T11
**Files:** `README.md`, `.env.example`, `docker-compose.yml`, `CLAUDE.md`, `docs/milestones.md`
**Scope:** M
