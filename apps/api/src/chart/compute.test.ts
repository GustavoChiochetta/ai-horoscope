import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chartSchema } from '@ai-horoscope/shared';
import { findAspects } from './aspects.ts';
import { computeChart } from './compute.ts';
import { REFERENCE_BIRTHS } from './reference.ts';

const birth = (i: number) => {
  const b = REFERENCE_BIRTHS[i]!;
  return computeChart({ utc: new Date(b.utc), lat: b.lat, lon: b.lon });
};

describe('computeChart', () => {
  it('builds a schema-valid Placidus chart for Milan with placements in signs and houses', () => {
    const chart = birth(0);
    expect(chartSchema.safeParse(chart).success).toBe(true);
    expect(chart.houseSystem).toBe('placidus');
    expect(chart.bodies).toHaveLength(11);
    expect(chart.houses).toHaveLength(12);
    expect(chart.angles.asc).toMatchObject({ sign: 'libra', degree: 29, minute: 58 }); // 209.98°
    expect(chart.bodies.find((b) => b.body === 'sun')).toMatchObject({ sign: 'cancer', degree: 22, house: 9, retrograde: false });
    expect(chart.bodies.find((b) => b.body === 'moon')).toMatchObject({ sign: 'aries', degree: 23, house: 6 });
    expect(chart.input).toEqual({ utc: '1990-07-15T12:30:00.000Z', lat: 45.46427, lon: 9.18951 });
  });

  it('uses Whole Sign for Tromsø', () => {
    const chart = birth(3);
    expect(chart.houseSystem).toBe('whole-sign');
    expect(chart.houses[0]).toMatchObject({ longitude: 330, sign: 'pisces' });
  });

  it('is deterministic', () => {
    expect(birth(1)).toEqual(birth(1));
  });

  it('stays pure: no database, server or clock', () => {
    const source = readFileSync(new URL('./compute.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/from '\.\.\/db|fastify|Date\.now|new Date\(\)/);
  });
});

describe('findAspects', () => {
  it('includes an aspect exactly at the orb limit and excludes one just beyond', () => {
    expect(findAspects([['mars', 0], ['venus', 96]])).toEqual([{ a: 'mars', b: 'venus', type: 'square', orb: 6 }]);
    expect(findAspects([['mars', 0], ['venus', 96.01]])).toEqual([]);
    expect(findAspects([['sun', 0], ['venus', 98]])).toEqual([{ a: 'sun', b: 'venus', type: 'square', orb: 8 }]);
  });

  it('finds aspects across 0°/360° and keeps only the tightest per pair', () => {
    expect(findAspects([['mars', 355], ['jupiter', 175]])).toEqual([{ a: 'mars', b: 'jupiter', type: 'opposition', orb: 0 }]);
    expect(findAspects([['mars', 10], ['jupiter', 13]])).toEqual([{ a: 'mars', b: 'jupiter', type: 'conjunction', orb: 3 }]);
  });
});

describe('formatChart', () => {
  it('prints angles, bodies with houses and retrograde marks, cusps and aspects', async () => {
    const { formatChart } = await import('./cli.ts');
    const text = formatChart(birth(0));
    expect(text).toContain('ASC 29°58′ libra');
    expect(text).toMatch(/sun +22°45′ cancer +house +9/);
    expect(text).toMatch(/saturn .* ℞/);
    expect(text).toContain('house 12');
    expect(text).toContain('sun conjunction jupiter');
  });
});
