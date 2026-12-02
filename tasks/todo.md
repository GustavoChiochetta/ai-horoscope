# M4 tasks — Chart calculation

Plan: [plan.md](plan.md). Spec: vault `projects/ai-horoscope/specs/m4-chart-calculation.md`. Branch: `milestone/m4-chart-calculation`.
Every task: `npm run typecheck && npm test` green, coverage ≥ 80%, before it is checked. Commit after each task on the branch.

**Status 2026-12-02:** T1–T7 and both checkpoints done. All 40 planet positions within 1′ of JPL Horizons; mean node, Ascendant, MC and all 48 cusps within 0.1° of Astrodienst. One real bug found by the references and fixed: inside the polar circles the Ascendant formula returned the Descendant.

Reference births (UTC from the local time and the place's timezone):
1. Milan 45.46427 N, 9.18951 E — 1990-07-15 14:30 Europe/Rome
2. São Paulo 23.5475 S, 46.63611 W — 1985-01-10 06:15 America/Sao_Paulo
3. Sydney 33.86785 S, 151.20732 E — 1972-11-03 23:50 Australia/Sydney
4. Tromsø 69.6489 N, 18.95508 E — 1995-12-21 12:00 Europe/Oslo (Whole Sign)

## Phase 1: Proof of correctness

## Task 1: Shared chart schema and names
**Description:** `packages/shared/src/chart.ts`: `SIGNS` (12), `BODIES` (10 planets + `northNode`), `ASPECTS` (name, angle), zod `chartSchema` and `Chart` type matching the spec's JSON, `signOf(longitude)` → `{ sign, degree, minute }`.

**Acceptance criteria:**
- [x] `signOf(223.32)` → `{ sign: 'scorpio', degree: 13, minute: 19 }`; `signOf(359.99)` → pisces 29°59′; `signOf(360)` → aries 0°0′.
- [x] `chartSchema` accepts the spec example and rejects an unknown sign, a 13th house or a longitude ≥ 360.

**Verification:** `npm test -w packages/shared`
**Dependencies:** None
**Files:** `packages/shared/src/chart.ts`, `packages/shared/src/chart.test.ts`, `packages/shared/src/index.ts`
**Scope:** S

## Task 2: Reference fixtures for 4 births
**Description:** Query JPL Horizons (observer, geocentric `500@399`, quantity 31, UT) for the 10 planets at the 4 instants; read Ascendant, MC, Placidus cusps 1–12 and mean node from Astrodienst (Tromsø: Ascendant/MC only). Store in `apps/api/src/chart/reference.ts` with source, query and access date in comments.

**Acceptance criteria:**
- [x] 4 births × (10 planets + node + ASC + MC + cusps) recorded, each with its source.
- [x] The Horizons Sun/Moon for birth 1 agree with `astronomy-engine` within 1′ (sanity check that fixtures and engine use the same convention).

**Verification:** fixture file reviewed; sanity test passes
**Dependencies:** None
**Files:** `apps/api/src/chart/reference.ts`, `apps/api/src/chart/reference.test.ts`
**Scope:** M

## Task 3: Bodies
**Description:** `bodies.ts`: apparent ecliptic longitude of date for each planet (`Ecliptic(GeoVector(body, t, true))`, Moon via `EclipticGeoMoon`), retrograde from ±12 h, mean North Node (Meeus 47.7). Install `astronomy-engine`.

**Acceptance criteria:**
- [x] All 4 births: each planet within 1′ of Horizons; node within 0.1° of Astrodienst's mean node.
- [x] Mercury retrograde on a known date (e.g. 2023-04-25) flagged; Sun, Moon and node never retrograde.

**Verification:** `npm test -w apps/api -- chart`
**Dependencies:** T2
**Files:** `apps/api/src/chart/bodies.ts`, `apps/api/src/chart/bodies.test.ts`, `apps/api/src/chart/math.ts`, `apps/api/package.json`
**Scope:** M

## Task 4: Angles and houses
**Description:** `angles.ts`: local apparent sidereal time (`SiderealTime` + longitude), true obliquity (`e_tilt`), Ascendant, MC. `houses.ts`: Placidus cusps 11, 12, 2, 3 by semi-arc iteration (stop at < 0.0001°, max 50 iterations), opposites for 4–9; Whole Sign when |lat| > 66° or iteration fails; `houseOf(longitude, cusps)` with 360° wrap.

**Acceptance criteria:**
- [x] Births 1–3: ASC, MC and all 12 cusps within 0.1° of Astrodienst; birth 4: Whole Sign, ASC and MC within 0.1°.
- [x] `houseOf` correct for a planet exactly on a cusp and across the Pisces→Aries wrap.

**Verification:** `npm test -w apps/api -- chart`
**Dependencies:** T2
**Files:** `apps/api/src/chart/angles.ts`, `apps/api/src/chart/houses.ts`, `apps/api/src/chart/houses.test.ts`, `apps/api/src/chart/math.ts`
**Scope:** M

### Checkpoint A
- [x] Every reference value within tolerance; commit; quick look with Gustavo if any tolerance needed discussion

## Phase 2: Product wiring

## Task 5: Aspects + `computeChart`
**Description:** `aspects.ts`: major aspects between all body pairs, orb 8° if Sun or Moon is involved else 6°, smallest orb wins. `compute.ts`: assemble bodies, angles, houses, aspects into the shared `Chart`, validate with `chartSchema`.

**Acceptance criteria:**
- [x] Aspect at exactly the orb limit included, just beyond excluded; opposition across 0°/360° found.
- [x] `computeChart` for birth 1 passes `chartSchema` and has 11 bodies, 12 houses, `houseSystem: 'placidus'`; birth 4 has `'whole-sign'`.
- [x] `compute.ts` imports nothing from `db/`, `fastify` or the clock.

**Verification:** `npm test -w apps/api -- chart`
**Dependencies:** T1, T3, T4
**Files:** `apps/api/src/chart/aspects.ts`, `apps/api/src/chart/compute.ts`, `apps/api/src/chart/compute.test.ts`
**Scope:** S

## Task 6: `charts` table + `saveChartForOrder`
**Description:** Migration `0003` with `charts` (`order_id` PK → orders cascade, `data` jsonb, `engine_version` text, `created_at`). `saveChartForOrder(db, orderId)`: paid orders only, upsert.

**Acceptance criteria:**
- [x] Paid order → schema-valid row; pending/failed → error, no row; re-run → one row, replaced.
- [x] Deleting the order deletes the chart.

**Verification:** `npm test -w apps/api -- chart`
**Dependencies:** T5
**Files:** `apps/api/src/db/schema.ts`, `apps/api/drizzle/0003_*.sql`, `apps/api/src/chart/save.ts`, `apps/api/src/chart/save.test.ts`, `apps/api/src/test/db.ts`
**Scope:** M

## Task 7: `npm run chart` dev command
**Description:** `cli.ts`: `--date --time --place` (place via the same search as `GET /places`, first match) → prints place, UTC, a table of bodies (sign, degree, house, ℞), angles, cusps, aspects.

**Acceptance criteria:**
- [x] `npm run chart -w apps/api -- --date 1990-07-15 --time 14:30 --place milano` prints Milan's chart matching birth 1.
- [x] Unknown place or bad date → clear error and exit code 1.

**Verification:** run the command
**Dependencies:** T5
**Files:** `apps/api/src/chart/cli.ts`, `apps/api/package.json`
**Scope:** S

### Checkpoint B
- [x] Every spec success criterion checked
- [x] Gates green, coverage ≥ 80% everywhere

## Task 8: README, CLAUDE.md, reviews, PR
**Description:** README (chart command, `charts` table), CLAUDE.md stack line; `/security-review` (Claude) and `/thermo-nuclear-code-quality-review` (Gustavo); vault updated; push; PR to `main`.

**Acceptance criteria:**
- [ ] Both reviews run, findings fixed; PR open; not merged by Claude.

**Verification:** `gh pr view`
**Dependencies:** T1–T7
**Files:** `README.md`, `CLAUDE.md`, `docs/milestones.md`, `tasks/*`
**Scope:** S
