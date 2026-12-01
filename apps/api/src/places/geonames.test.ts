import { describe, expect, it } from 'vitest';
import { ADMIN1, CITIES, COUNTRIES } from './fixtures.ts';
import { normalize, parseAdmin1, parseCities, parseCountries } from './geonames.ts';

describe('geonames parsers', () => {
  const places = parseCities(CITIES, parseAdmin1(ADMIN1));
  const byId = (id: number) => places.find((p) => p.id === id)!;

  it('parses cities with region, timezone and accent-free Latin search names', () => {
    const milan = byId(3173435);
    expect(milan).toMatchObject({ name: 'Milan', region: 'Lombardy', countryCode: 'IT', timezone: 'Europe/Rome', population: 1371498, lat: 45.46427 });
    expect(milan.searchNames.split(' ')).toEqual(expect.arrayContaining(['milan', 'milano', 'mailand']));
    expect(milan.searchNames).not.toMatch(/милан|米兰|\bmil\b/i);
    expect(byId(3448439).searchNames).toContain('sao paulo');
  });

  it('skips rows without a timezone and leaves unknown regions empty', () => {
    expect(places.find((p) => p.id === 9999999)).toBeUndefined();
    expect(parseCities(CITIES, new Map())[0]!.region).toBeNull();
  });

  it('parses countries with dial codes and skips those without one', () => {
    expect(parseCountries(COUNTRIES)).toEqual([
      { code: 'IT', name: 'Italy', dialCode: '39' },
      { code: 'BR', name: 'Brazil', dialCode: '55' },
      { code: 'DO', name: 'Dominican Republic', dialCode: '1809' },
    ]);
  });

  it('normalizes case and accents', () => {
    expect(normalize('  SÃO Paulo ')).toBe('sao paulo');
  });
});
