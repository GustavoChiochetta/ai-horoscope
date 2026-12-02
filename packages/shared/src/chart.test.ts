import { describe, expect, it } from 'vitest';
import { BODIES, chartSchema, signOf, type Chart } from './index.ts';

describe('signOf', () => {
  it.each([
    [223.32, { sign: 'scorpio', degree: 13, minute: 19 }],
    [0, { sign: 'aries', degree: 0, minute: 0 }],
    [29.999, { sign: 'aries', degree: 29, minute: 59 }],
    [30, { sign: 'taurus', degree: 0, minute: 0 }],
    [359.99, { sign: 'pisces', degree: 29, minute: 59 }],
    [360, { sign: 'aries', degree: 0, minute: 0 }],
    [-0.5, { sign: 'pisces', degree: 29, minute: 30 }],
  ])('%s°', (lon, expected) => {
    expect(signOf(lon)).toEqual(expected);
  });
});

const point = (longitude: number) => ({ longitude, ...signOf(longitude) });
const valid: Chart = {
  version: 1,
  input: { utc: '1990-07-15T12:30:00Z', lat: 45.46, lon: 9.19 },
  houseSystem: 'placidus',
  angles: { asc: point(213.4), mc: point(130.2) },
  houses: Array.from({ length: 12 }, (_, i) => ({ house: i + 1, longitude: i * 30, sign: signOf(i * 30).sign })),
  bodies: BODIES.map((body, i) => ({ body, ...point(i * 20), house: (i % 12) + 1, retrograde: false })),
  aspects: [{ a: 'sun', b: 'moon', type: 'trine', orb: 2.1 }],
};

describe('chartSchema', () => {
  it('accepts a complete chart', () => {
    expect(chartSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['an unknown sign', { ...valid, angles: { ...valid.angles, asc: { ...valid.angles.asc, sign: 'ophiuchus' } } }],
    ['a 13th house', { ...valid, houses: valid.houses.map((h, i) => (i === 0 ? { ...h, house: 13 } : h)) }],
    ['a longitude of 360', { ...valid, angles: { ...valid.angles, mc: { ...valid.angles.mc, longitude: 360 } } }],
    ['a missing body', { ...valid, bodies: valid.bodies.slice(1) }],
    ['an unknown aspect', { ...valid, aspects: [{ a: 'sun', b: 'moon', type: 'quincunx', orb: 1 }] }],
  ])('rejects %s', (_name, chart) => {
    expect(chartSchema.safeParse(chart).success).toBe(false);
  });
});
