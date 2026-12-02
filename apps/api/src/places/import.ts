// One-time import: `npm run places:import -w apps/api`.
// Downloads GeoNames (CC-BY 4.0), parses it and upserts places + countries. Safe to re-run.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { createDb, type Db } from '../db/client.ts';
import { countries, places } from '../db/schema.ts';
import { parseAdmin1, parseCities, parseCountries, type CountryRow, type PlaceRow } from './geonames.ts';

const BASE = 'https://download.geonames.org/export/dump/';
const BATCH = 1000;

async function download(file: string): Promise<Buffer> {
  const res = await fetch(BASE + file);
  if (!res.ok) throw new Error(`GeoNames ${file}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Upserts in one transaction: re-running updates rows instead of duplicating them. */
export async function savePlaces(db: Db, placeRows: PlaceRow[], countryRows: CountryRow[]) {
  await db.transaction(async (tx) => {
    await tx
      .insert(countries)
      .values(countryRows)
      .onConflictDoUpdate({ target: countries.code, set: { name: sql`excluded.name`, dialCode: sql`excluded.dial_code` } });
    for (let i = 0; i < placeRows.length; i += BATCH) {
      await tx
        .insert(places)
        .values(placeRows.slice(i, i + BATCH))
        .onConflictDoUpdate({
          target: places.id,
          set: {
            name: sql`excluded.name`,
            asciiName: sql`excluded.ascii_name`,
            searchNames: sql`excluded.search_names`,
            region: sql`excluded.region`,
            countryCode: sql`excluded.country_code`,
            lat: sql`excluded.lat`,
            lon: sql`excluded.lon`,
            timezone: sql`excluded.timezone`,
            population: sql`excluded.population`,
          },
        });
    }
  });
}

if (import.meta.main) {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const dir = mkdtempSync(join(tmpdir(), 'geonames-'));
  console.log('downloading GeoNames…');
  const [zip, admin1, countryInfo] = await Promise.all([
    download('cities1000.zip'),
    download('admin1CodesASCII.txt'),
    download('countryInfo.txt'),
  ]);
  writeFileSync(join(dir, 'cities1000.zip'), zip);
  // System unzip (macOS, Alpine busybox): no zip dependency needed.
  const cities = execFileSync('unzip', ['-p', join(dir, 'cities1000.zip'), 'cities1000.txt'], { maxBuffer: 512 * 1024 * 1024 }).toString('utf8');

  const placeRows = parseCities(cities, parseAdmin1(admin1.toString('utf8')));
  const countryRows = parseCountries(countryInfo.toString('utf8'));
  const db = createDb(process.env.DATABASE_URL);
  await savePlaces(db, placeRows, countryRows);
  await db.$client.end();
  console.log(`imported ${placeRows.length} places, ${countryRows.length} countries`);
}
