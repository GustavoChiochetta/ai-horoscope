# MVP milestones

Single source of truth for MVP scope and order. Vault project home: `~/projetos/second-brain/projects/ai-horoscope/index.md`.

Every milestone follows **Spec → Plan → Execute**, ends with coverage ≥ 80%, `/thermo-nuclear-code-quality-review`, `/security-review`, and a check at mobile (360px), tablet (768px) and desktop widths for any UI it touches.

**MVP goal:** a visitor fills the form, pays €5 / R$29.90, and within minutes receives a birth chart report by email and WhatsApp, also visible on their account page.

---

## M0 — Foundation ✅ (2026-12-01)
- Monorepo (npm workspaces), `apps/api` (Fastify), `apps/web` (React + Vite + Tailwind), Docker Compose (Postgres + pgvector, Redis).
- Coverage threshold 80% enforced in both apps. CLAUDE.md and vault project created.

## M1 — Open decisions (spec only, no code) 🟡
Close these before the milestone that depends on them; record each as an ADR in the vault (`projects/ai-horoscope/decisions/`). Research with costs and sources: vault `research/2026-12-01-m1-open-decisions.md`.
- [x] Payment gateway → **Stripe Checkout** (EUR cards + Pix in BRL) → M3
- [x] Chart calculation → **astronomy-engine (MIT) + our own Ascendant/MC/Placidus code**, no outside API → M4
- [x] LLM → **Claude Sonnet 5.5** (~$0.10/report); compare with Haiku 5.5 before launch → M6
- [x] Email channel → **n8n** workflows ("n8s" in the brief), called by the worker → M7
- [x] Price → **€5 / R$29.90** (was €2 / R$10)
- [x] Unit economics → margin ≈ €3.65 per €5 Italian card sale (VAT 22% and Stripe fee are the biggest costs)
- [x] ORM / migrations → **Drizzle ORM + drizzle-kit** → M2
- [x] Embeddings → **OpenAI `text-embedding-3-small`** (1536 dims, pgvector) → M5
- [x] Books for RAG → **public-domain books only** to start → M5
- [x] WhatsApp → **Meta WhatsApp Cloud API**, utility template with a report link → M7
- [x] Birth place search → **GeoNames `cities1000`** import (coordinates + IANA timezone) → M3
- [x] Email provider behind n8n → **Resend** → M7
- [ ] Business/tax setup in Italy (Partita IVA, VAT, Brazil sales) → ask an accountant before M9

## M2 — Data model & accounts ✅ (2026-12-01)
Spec (approved): vault `projects/ai-horoscope/specs/m2-accounts.md` · Plan: [tasks/archive/m2-plan.md](../tasks/archive/m2-plan.md) · Tasks: [tasks/archive/m2-todo.md](../tasks/archive/m2-todo.md).
- Postgres schema + migrations (Drizzle): `users`, `sessions`. (`birth_data` and `orders` → M3, `charts` → M4, `reports` → M6.)
- Password hashing (argon2id, Node built-in), server-side sessions in an `HttpOnly` cookie, signup/login/logout/`/me`.
- Shared validation schemas (zod) in `packages/shared` for API and web.
- Rate limit on signup + login (10/min/IP).
- **Done when:** a user can be created and log in via API; tests ≥ 80%; `/thermo-nuclear-code-quality-review` and `/security-review` findings fixed.

## M3 — Signup modal & payment ✅ (2026-12-02, PR #1 merged)
Spec (approved): vault `projects/ai-horoscope/specs/m3-signup-payment.md` · Plan: [tasks/archive/m3-plan.md](../tasks/archive/m3-plan.md) · Tasks: [tasks/archive/m3-todo.md](../tasks/archive/m3-todo.md) · Branch: `milestone/m3-signup-payment`.
- Tables: `birth_data`, `orders` (moved from M2). GDPR consent checkbox + privacy policy link in the modal.
- Landing CTA opens the modal: email + confirm, phone, name, surname, date of birth, birth time, birth location (searchable select), password + confirm.
- Location search returns coordinates **and timezone** (needed for an accurate chart).
- Redirect to the gateway's hosted checkout (no card data touches our servers).
- Webhook: verify signature, idempotent handling, mark order paid, then enqueue the report job **once**.
- Decide and document: account created before payment (status `pending`) or after it succeeds.
- **Done when:** a test-mode payment creates a paid order and exactly one job; modal usable at 360px with on-screen keyboard.

## M4 — Chart calculation ✅ (reviews done; PR #2 waiting for Gustavo's merge)
Spec (approved): vault `projects/ai-horoscope/specs/m4-chart-calculation.md` · Plan: [tasks/plan.md](../tasks/plan.md) · Tasks: [tasks/todo.md](../tasks/todo.md) · Branch: `milestone/m4-chart-calculation`.
- Call the chosen astrology API (or library) with birth data; validate and store the chart JSON.
- Normalize: planets → sign, house, degree; houses; aspects if available.
- **Done when:** known reference birth data produces the expected placements in a test.

## M5 — Knowledge base (RAG)
- Ingest the chosen books: chunk, embed, store in pgvector with source metadata.
- Retrieval per placement (e.g. "Moon in Cancer", "Mars in 7th house").
- **Done when:** retrieval returns relevant passages for a sample chart; ingestion is re-runnable.

## M6 — Report generation worker
- BullMQ worker (Redis): chart → retrieval → LLM synthesis → stored report.
- Retries with backoff, failure state visible, no duplicate reports per order.
- Prompt built from structured data only; user free text never reaches the prompt unescaped.
- **Done when:** a paid order produces a stored report end to end in the background.

## M7 — Delivery & account page
- Email the report (channel per M1 decision), send WhatsApp message (link or summary).
- Account page: login, list of orders, read the report.
- **Done when:** the report reaches email, WhatsApp and the account page; page readable on a phone.

## M8 — Design
- Visual identity and design system (type, color, components). Must clearly beat astrosage.com.
- Apply to landing, modal, account page, report view, and the email template.
- **Done when:** all screens pass mobile/tablet/desktop review; Lighthouse accessibility ≥ 90.

## M9 — Launch hardening
- Full security review (OWASP top 10, rate limiting, CSRF, headers, secrets, dependency audit).
- Rate limit behind the proxy: set Fastify `trustProxy` to the real proxy address (today all users behind Docker/proxy share one bucket); Redis store if more than one API instance.
- Legal: privacy policy, terms, cookie consent, GDPR data export/deletion.
- Observability (logs, error tracking), backups, production deploy.
- **Done when:** a real €5 payment produces a delivered report in production.

## After MVP
- Subscription (recurring readings), more report types.
