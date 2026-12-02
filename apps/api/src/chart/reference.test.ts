import { describe, expect, it } from 'vitest';
import { toUtc } from '../orders/birth-time.ts';
import { angularDiff } from './math.ts';
import { REFERENCE_BIRTHS } from './reference.ts';

describe('reference births', () => {
  it.each(REFERENCE_BIRTHS)('$name: UTC matches the local time and timezone', ({ local, utc }) => {
    const [date, time, tz] = local.split(' ');
    expect(toUtc(date!, time!, tz!).toISOString()).toBe(utc.replace('Z', '.000Z'));
  });

  it('has the same Ascendant in cusp 1 for Placidus births', () => {
    for (const b of REFERENCE_BIRTHS.filter((b) => b.houseSystem === 'placidus')) {
      expect(angularDiff(b.cusps[0]!, b.asc)).toBeLessThan(1e-6);
      expect(angularDiff(b.cusps[9]!, b.mc)).toBeLessThan(1e-6);
    }
  });

  it('measures angles across 0°/360°', () => {
    expect(angularDiff(359.5, 0.5)).toBeCloseTo(1);
    expect(angularDiff(10, 350)).toBeCloseTo(20);
  });
});
