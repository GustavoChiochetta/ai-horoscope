import { Body as AstroBody, Ecliptic, EclipticGeoMoon, GeoVector, MakeTime } from 'astronomy-engine';
import type { Body } from '@ai-horoscope/shared';
import { norm360, signedDiff } from './math.ts';

const PLANETS = {
  sun: AstroBody.Sun,
  mercury: AstroBody.Mercury,
  venus: AstroBody.Venus,
  mars: AstroBody.Mars,
  jupiter: AstroBody.Jupiter,
  saturn: AstroBody.Saturn,
  uranus: AstroBody.Uranus,
  neptune: AstroBody.Neptune,
  pluto: AstroBody.Pluto,
} as const;

const HALF_DAY_MS = 12 * 60 * 60 * 1000;

/** Geocentric apparent ecliptic longitude of date (tropical zodiac), in degrees. */
export function longitudeOf(body: Body, utc: Date): number {
  if (body === 'moon') return norm360(EclipticGeoMoon(utc).lon);
  if (body === 'northNode') return meanNode(utc);
  return norm360(Ecliptic(GeoVector(PLANETS[body], utc, true)).elon);
}

/** Mean lunar ascending node (Meeus, Astronomical Algorithms, 47.7). */
export function meanNode(utc: Date): number {
  const t = MakeTime(utc).tt / 36525; // Julian centuries of TT since J2000
  return norm360(125.0445479 - 1934.1362891 * t + 0.0020754 * t ** 2 + t ** 3 / 467441 - t ** 4 / 60616000);
}

// The Sun, Moon and mean node never move backwards.
const NEVER_RETROGRADE: ReadonlySet<Body> = new Set(['sun', 'moon', 'northNode']);

/** Retrograde when the longitude decreases over the 24 hours around the instant. */
export function isRetrograde(body: Body, utc: Date): boolean {
  if (NEVER_RETROGRADE.has(body)) return false;
  const t = utc.getTime();
  return signedDiff(longitudeOf(body, new Date(t - HALF_DAY_MS)), longitudeOf(body, new Date(t + HALF_DAY_MS))) < 0;
}
