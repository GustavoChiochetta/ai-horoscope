import { describe, expect, it } from 'vitest';
import { ascendant, midheaven, skyAt } from './angles.ts';
import { houseCusps, houseOf } from './houses.ts';
import { angularDiff, REFERENCE_BIRTHS } from './reference.ts';

describe.each(REFERENCE_BIRTHS)('$name', ({ utc, lat, lon, asc, mc, cusps, houseSystem }) => {
  const { ramc, obliquity } = skyAt(new Date(utc), lon);
  const myAsc = ascendant(ramc, obliquity, lat);
  const myMc = midheaven(ramc, obliquity);

  it('Ascendant and MC within 0.1° of Astrodienst', () => {
    expect(angularDiff(myAsc, asc)).toBeLessThan(0.1);
    expect(angularDiff(myMc, mc)).toBeLessThan(0.1);
  });

  it(`uses ${houseSystem} and every cusp is within 0.1° of Astrodienst`, () => {
    const result = houseCusps(myAsc, myMc, ramc, obliquity, lat);
    expect(result.system).toBe(houseSystem);
    result.cusps.forEach((c, i) => expect(angularDiff(c, cusps[i]!), `house ${i + 1}`).toBeLessThan(0.1));
  });
});

describe('houseCusps edge cases', () => {
  it('stays Placidus up to 66° and falls back to Whole Sign beyond', () => {
    const at = (lat: number) => {
      const { ramc, obliquity } = skyAt(new Date('2000-06-21T12:00:00Z'), 10);
      return houseCusps(ascendant(ramc, obliquity, lat), midheaven(ramc, obliquity), ramc, obliquity, lat).system;
    };
    expect(at(60)).toBe('placidus');
    expect(at(-60)).toBe('placidus');
    expect(at(67)).toBe('whole-sign');
    expect(at(-67)).toBe('whole-sign');
  });
});

describe('houseOf', () => {
  const cusps = [330, 0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300];

  it('puts a planet exactly on a cusp in that house', () => {
    expect(houseOf(30, cusps)).toBe(3);
    expect(houseOf(330, cusps)).toBe(1);
  });

  it('handles the Pisces → Aries wrap', () => {
    expect(houseOf(359.9, cusps)).toBe(1);
    expect(houseOf(0.1, cusps)).toBe(2);
    expect(houseOf(329.9, cusps)).toBe(12);
  });

  it('handles unequal Placidus spans', () => {
    const milan = REFERENCE_BIRTHS[0]!.cusps;
    expect(houseOf(112.766, milan)).toBe(9); // Milan Sun at 22°45′ Cancer
    expect(houseOf(23.55, milan)).toBe(6); // Milan Moon at 23°32′ Aries
  });
});
