import { beforeEach, describe, expect, it } from 'vitest';
import { useTestApp } from '../test/app.ts';
import { ADMIN1, CITIES, COUNTRIES } from './fixtures.ts';
import { parseAdmin1, parseCities, parseCountries } from './geonames.ts';
import { savePlaces } from './import.ts';

const { app, db } = useTestApp();
beforeEach(() => savePlaces(db, parseCities(CITIES, parseAdmin1(ADMIN1)), parseCountries(COUNTRIES)));

const search = (q: string) => app.inject({ method: 'GET', url: `/places?q=${encodeURIComponent(q)}` });

describe('GET /places', () => {
  it('finds Milan by its Italian name, with coordinates and timezone', async () => {
    const res = await search('milano');
    expect(res.statusCode).toBe(200);
    expect(res.json()[0]).toEqual({
      id: 3173435, name: 'Milan', region: 'Lombardy', country: 'Italy', lat: 45.46427, lon: 9.18951, timezone: 'Europe/Rome',
    });
  });

  it('ignores accents and case, and matches partial typing', async () => {
    expect((await search('SÃO paulo')).json()[0].name).toBe('São Paulo');
    expect((await search('sao pa')).json()[0].name).toBe('São Paulo');
    expect((await search('pizzighet')).json()[0].name).toBe('Pizzighettone');
  });

  it('returns an empty list when nothing matches', async () => {
    expect((await search('zzzzqqq')).json()).toEqual([]);
  });

  it('rejects queries shorter than 2 letters', async () => {
    expect((await search('m')).statusCode).toBe(400);
    expect((await search('  ')).statusCode).toBe(400);
  });
});

describe('GET /countries', () => {
  it('lists countries with dial codes, sorted by name', async () => {
    const res = await app.inject({ method: 'GET', url: '/countries' });
    expect(res.json().map((c: { name: string }) => c.name)).toEqual(['Brazil', 'Dominican Republic', 'Italy']);
    expect(res.json()[2]).toEqual({ code: 'IT', name: 'Italy', dialCode: '39' });
  });
});
