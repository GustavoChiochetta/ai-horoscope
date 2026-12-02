// Pure: birth instant and place in, natal chart out. No database, clock or network.
import { BODIES, chartSchema, signOf, type Chart } from '@ai-horoscope/shared';
import { ascendant, midheaven, skyAt } from './angles.ts';
import { findAspects } from './aspects.ts';
import { isRetrograde, longitudeOf } from './bodies.ts';
import { houseCusps, houseOf } from './houses.ts';

export type BirthMoment = { utc: Date; lat: number; lon: number };

const point = (longitude: number) => ({ longitude, ...signOf(longitude) });

export function computeChart({ utc, lat, lon }: BirthMoment): Chart {
  const { ramc, obliquity } = skyAt(utc, lon);
  const asc = ascendant(ramc, obliquity, lat);
  const mc = midheaven(ramc, obliquity);
  const { system, cusps } = houseCusps(asc, mc, ramc, obliquity, lat);
  const longitudes = BODIES.map((body) => [body, longitudeOf(body, utc)] as const);

  return chartSchema.parse({
    version: 1,
    input: { utc: utc.toISOString(), lat, lon },
    houseSystem: system,
    angles: { asc: point(asc), mc: point(mc) },
    houses: cusps.map((c, i) => ({ house: i + 1, longitude: c, sign: signOf(c).sign })),
    bodies: longitudes.map(([body, longitude]) => ({
      body,
      ...point(longitude),
      house: houseOf(longitude, cusps),
      retrograde: isRetrograde(body, utc),
    })),
    aspects: findAspects(longitudes.map(([b, l]) => [b, l])),
  });
}
