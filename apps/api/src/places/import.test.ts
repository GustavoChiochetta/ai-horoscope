import { describe, expect, it } from 'vitest';
import { countries, places } from '../db/schema.ts';
import { useTestDb } from '../test/db.ts';
import { ADMIN1, CITIES, COUNTRIES } from './fixtures.ts';
import { parseAdmin1, parseCities, parseCountries } from './geonames.ts';
import { savePlaces } from './import.ts';

const db = useTestDb();

describe('savePlaces', () => {
  it('saves places and countries, and re-running does not duplicate them', async () => {
    const placeRows = parseCities(CITIES, parseAdmin1(ADMIN1));
    const countryRows = parseCountries(COUNTRIES);
    await savePlaces(db, placeRows, countryRows);
    await savePlaces(db, placeRows.map((p) => ({ ...p, population: p.population + 1 })), countryRows);

    const saved = await db.select().from(places);
    expect(saved).toHaveLength(placeRows.length);
    expect(saved.find((p) => p.id === 3173435)!.population).toBe(1371499);
    expect(await db.select().from(countries)).toHaveLength(countryRows.length);
  });
});
