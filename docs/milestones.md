# MVP milestones

Single source of truth for MVP scope and order. Vault project home: `~/projetos/second-brain/projects/ai-horoscope/index.md`.

Every milestone follows **Spec → Plan → Execute**, ends with coverage ≥ 80%, `/thermo-nuclear-code-quality-review`, `/security-review`, and a check at mobile (360px), tablet (768px) and desktop widths for any UI it touches.

**MVP goal:** a visitor fills the form, pays €2 / R$10, and within minutes receives a birth chart report by email and WhatsApp, also visible on their account page.

---

## M0 — Foundation ✅ (2026-12-01)
- Monorepo (npm workspaces), `apps/api` (Fastify), `apps/web` (React + Vite + Tailwind), Docker Compose (Postgres + pgvector, Redis).
- Coverage threshold 80% enforced in both apps. CLAUDE.md and vault project created.

## M1 — Open decisions (spec only, no code)
Close these before the milestone that depends on them; record each as an ADR in the vault.
- [ ] Payment gateway (needs EUR card + ideally BRL/Pix; fees at a €2 ticket matter) → M3
- [ ] Astrology chart API, or a local ephemeris library → M4
- [ ] LLM + embeddings provider; cost per report → M5/M6
- [ ] Books for RAG: which ones and licensing → M5
- [ ] Email channel ("n8s" in the brief — confirm: n8n workflow? an email provider?) → M7
- [ ] WhatsApp delivery (WhatsApp Business API provider, template approval, cost) → M7
- [ ] ORM / migrations tool → M2
- [ ] Unit economics: gateway fee + API + LLM + WhatsApp per report must stay well under €2

## M2 — Data model & accounts
- Postgres schema + migrations: `users`, `birth_data`, `orders`, `charts`, `reports`.
- Password hashing (argon2id), session auth, login/logout, password rules.
- Shared validation schemas (zod) for API and web.
- GDPR basics: privacy policy link, consent checkbox, data-deletion path planned.
- **Done when:** a user can be created and log in via API; tests ≥ 80%.

## M3 — Signup modal & payment
- Landing CTA opens the modal: email + confirm, phone, name, surname, date of birth, birth time, birth location (searchable select), password + confirm.
- Location search returns coordinates **and timezone** (needed for an accurate chart).
- Redirect to the gateway's hosted checkout (no card data touches our servers).
- Webhook: verify signature, idempotent handling, mark order paid, then enqueue the report job **once**.
- Decide and document: account created before payment (status `pending`) or after it succeeds.
- **Done when:** a test-mode payment creates a paid order and exactly one job; modal usable at 360px with on-screen keyboard.

## M4 — Chart calculation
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
- Legal: privacy policy, terms, cookie consent, GDPR data export/deletion.
- Observability (logs, error tracking), backups, production deploy.
- **Done when:** a real €2 payment produces a delivered report in production.

## After MVP
- Subscription (recurring readings), more report types.
