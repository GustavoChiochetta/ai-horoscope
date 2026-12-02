// Pure: birth instant and place in, natal chart out. No database, clock or network.
import { BODIES, chartSchema, signOf, type Chart } from '@ai-horoscope/shared';
import { anglesAt } from './angles.ts';
import { findAspects } from './aspects.ts';
import { isRetrograde, longitudeOf } from './bodies.ts';
import { houseCusps, houseOf } from './houses.ts';

export type BirthMoment = { utc: Date; lat: number; lon: number };

const point = (longitude: number) => ({ longitude, ...signOf(longitude) });

export function computeChart({ utc, lat, lon }: BirthMoment): Chart {
  const angles = anglesAt(utc, lat, lon);
  const { system, cusps } = houseCusps(angles);
  const longitudes = BODIES.map((body) => [body, longitudeOf(body, utc)] as const);

  return chartSchema.parse({
    version: 1,
    input: { utc: utc.toISOString(), lat, lon },
    houseSystem: system,
    angles: { asc: point(angles.asc), mc: point(angles.mc) },
    houses: cusps.map((c, i) => ({ house: i + 1, longitude: c, sign: signOf(c).sign })),
    bodies: longitudes.map(([body, longitude]) => ({
      body,
      ...point(longitude),
      house: houseOf(longitude, cusps),
      retrograde: isRetrograde(body, utc),
    })),
    aspects: findAspects(longitudes),
  });
}
