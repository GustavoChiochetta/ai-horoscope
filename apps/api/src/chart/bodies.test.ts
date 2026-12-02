import { describe, expect, it } from 'vitest';
import { BODIES } from '@ai-horoscope/shared';
import { isRetrograde, longitudeOf, meanNode } from './bodies.ts';
import { angularDiff } from './math.ts';
import { REFERENCE_BIRTHS } from './reference.ts';

const ARCMIN = 1 / 60;

describe.each(REFERENCE_BIRTHS)('$name', ({ utc, planets, meanNode: expectedNode }) => {
  const at = new Date(utc);

  it.each(Object.entries(planets))('%s within 1′ of JPL Horizons', (body, expected) => {
    expect(angularDiff(longitudeOf(body as keyof typeof planets, at), expected)).toBeLessThan(ARCMIN);
  });

  it('mean North Node within 0.1° of Astrodienst', () => {
    expect(angularDiff(meanNode(at), expectedNode)).toBeLessThan(0.1);
    expect(longitudeOf('northNode', at)).toBe(meanNode(at));
  });
});

describe('retrograde', () => {
  it('flags Mercury during its April 2023 retrograde, not a month later', () => {
    expect(isRetrograde('mercury', new Date('2023-04-25T12:00:00Z'))).toBe(true);
    expect(isRetrograde('mercury', new Date('2023-05-25T12:00:00Z'))).toBe(false);
  });

  it('never flags the Sun, Moon or node', () => {
    for (const day of ['2023-04-25', '1990-07-15', '1972-11-03']) {
      for (const body of ['sun', 'moon', 'northNode'] as const) expect(isRetrograde(body, new Date(`${day}T12:00:00Z`))).toBe(false);
    }
  });

  it('works for every body without throwing', () => {
    for (const body of BODIES) expect(typeof isRetrograde(body, new Date('1990-07-15T12:30:00Z'))).toBe('boolean');
  });
});
