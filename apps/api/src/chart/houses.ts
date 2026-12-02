import type { Angles } from './angles.ts';
import { acosd, angularDiff, asind, atan2d, cosd, norm360, sind, tand } from './math.ts';

export type HouseSystem = 'placidus' | 'whole-sign';

// Placidus is undefined where parts of the ecliptic never rise or set. Above this we use Whole Sign.
export const PLACIDUS_MAX_LATITUDE = 66;
const MAX_ITERATIONS = 50;
const EPSILON = 1e-7;

/** Ecliptic longitude of the point with this right ascension. */
const longitudeFromRa = (ra: number, obl: number) => norm360(atan2d(sind(ra), cosd(ra) * cosd(obl)));

/**
 * One Placidus cusp: the ecliptic point whose right ascension is `ramc + offset(dsa)`, where `dsa` is that same
 * point's semi-diurnal arc. The point depends on itself, so iterate until it stops moving. Null if it never settles.
 */
function placidusCusp(ramc: number, obl: number, lat: number, offset: (dsa: number) => number): number | null {
  let lon = norm360(ramc + offset(90));
  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const declination = asind(sind(obl) * sind(lon));
    const x = -tand(lat) * tand(declination);
    if (Math.abs(x) > 1) return null; // circumpolar point: no semi-arc
    const next = longitudeFromRa(norm360(ramc + offset(acosd(x))), obl);
    if (angularDiff(next, lon) < EPSILON) return next;
    lon = next;
  }
  return null;
}

/** Cusps of houses 1–12, and the system actually used (Whole Sign when Placidus is undefined). */
export function houseCusps({ asc, mc, ramc, obliquity: obl, lat }: Angles): { system: HouseSystem; cusps: number[] } {
  if (Math.abs(lat) <= PLACIDUS_MAX_LATITUDE) {
    // Semi-diurnal arc (dsa) from the MC to the Ascendant; nocturnal arc = 180 − dsa from the Ascendant to the IC.
    const c11 = placidusCusp(ramc, obl, lat, (dsa) => dsa / 3);
    const c12 = placidusCusp(ramc, obl, lat, (dsa) => (2 * dsa) / 3);
    const c2 = placidusCusp(ramc, obl, lat, (dsa) => 180 - (2 * (180 - dsa)) / 3);
    const c3 = placidusCusp(ramc, obl, lat, (dsa) => 180 - (180 - dsa) / 3);
    if (c11 !== null && c12 !== null && c2 !== null && c3 !== null) {
      const first = [asc, c2, c3, norm360(mc + 180), norm360(c11 + 180), norm360(c12 + 180)];
      return { system: 'placidus', cusps: [...first, ...first.map((c) => norm360(c + 180))] };
    }
  }
  const start = Math.floor(asc / 30) * 30;
  return { system: 'whole-sign', cusps: Array.from({ length: 12 }, (_, i) => norm360(start + i * 30)) };
}

/** House (1–12) whose span [cusp, next cusp) contains the longitude, across the 0°/360° wrap. */
export function houseOf(longitude: number, cusps: number[]): number {
  for (let i = 0; i < 12; i++) {
    const start = cusps[i]!;
    const span = norm360(cusps[(i + 1) % 12]! - start);
    if (norm360(longitude - start) < span) return i + 1;
  }
  return 12; // only reachable with degenerate cusps
}
