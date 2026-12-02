import { expect, it } from 'vitest';
import { placeLabel } from './index.ts';

it('joins name, region and country, skipping missing parts', () => {
  expect(placeLabel({ name: 'Milan', region: 'Lombardy', country: 'Italy' })).toBe('Milan, Lombardy, Italy');
  expect(placeLabel({ name: 'Monaco', region: null, country: 'Monaco' })).toBe('Monaco, Monaco');
});
