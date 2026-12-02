# Implementation Plan: M4 — Chart calculation

Spec (approved 2026-12-02): vault `~/projetos/second-brain/projects/ai-horoscope/specs/m4-chart-calculation.md`.
Branch: `milestone/m4-chart-calculation` → PR to `main`, merged by Gustavo.
Task checklist: [tasks/todo.md](todo.md). Previous milestone: [archive/m3-plan.md](archive/m3-plan.md).

## Overview
A pure `computeChart({ utc, lat, lon })` in `apps/api/src/chart/` built on `astronomy-engine`: 10 planets + mean North Node (sign, degree, house, retrograde), Ascendant, MC, Placidus cusps (Whole Sign above ~66°), five major aspects. `saveChartForOrder` stores it in a new `charts` table for paid orders. A `npm run chart` dev command prints any chart. The M6 worker will call it.

## Architecture decisions
- **Reference data first.** The risk in M4 is wrong maths, not wiring. Task 2 collects the expected values before any calculation is written, so each calculation task is test-first against an outside source.
  - Planets: NASA JPL Horizons API (`ssd.jpl.nasa.gov/api/horizons.api`, observer table, quantity 31 = apparent ecliptic longitude of date), geocentric. Public domain, plain HTTPS GET.
  - Ascendant, MC, cusps, mean node: Astrodienst's free chart (astro.com) read in the browser pane. Fallback if the site blocks automation: Gustavo reads the 4 charts and pastes the numbers, or we use astro-seek.com.
- **Degrees everywhere**, trig through small `sind/cosd/tand/atan2d` helpers in one file, so no radian bugs leak into callers.
- **`computeChart` is pure** (no DB, no clock, no network). `save.ts` is the only part that touches the database.
- **Chart JSON schema in `packages/shared`** (zod), so M6 and later the web read the same contract. The API validates every chart before saving.
- **`charts` table keyed by `order_id`** with `engine_version`, so a later fix can recompute old charts on purpose.
- **Retrograde from a ±12 h longitude difference**, normalized across 0°/360°. No extra API.

## Dependency graph
```
T1 shared chart schema + names
T2 reference fixtures (Horizons + Astrodienst)
 ├─ T3 bodies: longitudes, retrograde, mean node
 └─ T4 angles + houses: ASC, MC, Placidus, Whole Sign fallback, house lookup
      └─ T5 aspects + computeChart (needs T1, T3, T4)
           ├─ T6 charts table + saveChartForOrder
           └─ T7 `npm run chart` dev command
T8 README, CLAUDE.md, reviews, PR
```

## Task list
### Phase 1: Proof of correctness
- [x] T1: Shared chart schema and names
- [x] T2: Reference fixtures for 4 births
- [x] T3: Bodies (longitudes, retrograde, mean node)
- [x] T4: Angles and houses
### Checkpoint A: every reference value within tolerance
### Phase 2: Product wiring
- [x] T5: Aspects + `computeChart`
- [x] T6: `charts` table + `saveChartForOrder`
- [x] T7: `npm run chart` dev command
### Checkpoint B: all spec success criteria met
- [x] T8: README, CLAUDE.md, reviews, PR

## Risks and mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Astrodienst blocks automated reading or requires an account | Med | Fallbacks listed above; the values needed are 4 charts × 14 numbers. |
| Placidus iteration off near the horizon or high latitudes (above ~60°, cusps get unstable) | High | Reference births include Tromsø (Whole Sign) and Sydney; iteration capped with a convergence check; unit tests at 60° and 66°. |
| Different conventions: Horizons gives apparent longitudes; astrology sites may use true/mean nodes, topocentric vs geocentric | Med | Spec fixes geocentric apparent planets and **mean** node; fixtures record which setting each source used. |
| Time scale (UTC vs TT/ΔT) | Low | `astronomy-engine` converts UTC→TT internally; Horizons queries are made in UT. |
| Sidereal time sign or longitude east/west confusion | Med | Sydney (east) and São Paulo (west) both in the references. |

## Parallelization
T3 and T4 are independent once T2 exists. One session is fine.

## Needs from Gustavo
Nothing unless Astrodienst blocks the browser; then the 4 charts' numbers (I'll say exactly which).
