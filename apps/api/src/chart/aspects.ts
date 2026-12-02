import { ASPECTS, type AspectType, type Body } from '@ai-horoscope/shared';
import { angularDiff } from './math.ts';

export type Aspect = { a: Body; b: Body; type: AspectType; orb: number };

const LUMINARY_ORB = 8; // aspects involving the Sun or Moon
const DEFAULT_ORB = 6;

const orbFor = (a: Body, b: Body) => (['sun', 'moon'].includes(a) || ['sun', 'moon'].includes(b) ? LUMINARY_ORB : DEFAULT_ORB);

/** Major aspects between every pair of bodies; each pair gets at most one (the tightest). */
export function findAspects(longitudes: readonly (readonly [Body, number])[]): Aspect[] {
  const found: Aspect[] = [];
  for (let i = 0; i < longitudes.length; i++) {
    for (let j = i + 1; j < longitudes.length; j++) {
      const [a, lonA] = longitudes[i]!;
      const [b, lonB] = longitudes[j]!;
      const separation = angularDiff(lonA, lonB);
      const best = ASPECTS.map(({ type, angle }) => ({ type, orb: Math.abs(separation - angle) }))
        .filter(({ orb }) => orb <= orbFor(a, b))
        .sort((x, y) => x.orb - y.orb)[0];
      if (best) found.push({ a, b, type: best.type, orb: Math.round(best.orb * 100) / 100 });
    }
  }
  return found;
}
