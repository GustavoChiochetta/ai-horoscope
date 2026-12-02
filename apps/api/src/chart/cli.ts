// Dev tool: npm run chart -w apps/api -- --date 1990-07-15 --time 14:30 --place milano
import { parseArgs } from 'node:util';
import { createOrderSchema, placeLabel, type Chart } from '@ai-horoscope/shared';
import { createDb } from '../db/client.ts';
import { toUtc } from '../orders/birth-time.ts';
import { normalize } from '../places/geonames.ts';
import { searchPlaces } from '../places/search.ts';
import { computeChart } from './compute.ts';

const fmt = (p: { sign: string; degree: number; minute: number }) =>
  `${String(p.degree).padStart(2)}°${String(p.minute).padStart(2, '0')}′ ${p.sign}`;

/** Plain-text chart, one line per item. */
export function formatChart(chart: Chart): string {
  return [
    `UTC ${chart.input.utc}  lat ${chart.input.lat}  lon ${chart.input.lon}  houses: ${chart.houseSystem}`,
    `ASC ${fmt(chart.angles.asc)}    MC ${fmt(chart.angles.mc)}`,
    '',
    ...chart.bodies.map((b) => `${b.body.padEnd(10)} ${fmt(b)}  house ${String(b.house).padStart(2)}${b.retrograde ? '  ℞' : ''}`),
    '',
    ...chart.houses.map((h) => `house ${String(h.house).padStart(2)}  ${h.longitude.toFixed(2).padStart(6)}°  ${h.sign}`),
    '',
    ...chart.aspects.map((a) => `${a.a} ${a.type} ${a.b} (orb ${a.orb}°)`),
  ].join('\n');
}

// A declared function (not an arrow) so TypeScript narrows after calls that never return.
function fail(message: string): never {
  console.error(`${message}\nUsage: npm run chart -w apps/api -- --date YYYY-MM-DD --time HH:MM --place <city>`);
  process.exit(1);
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { date: { type: 'string' }, time: { type: 'string' }, place: { type: 'string' } } });
  const url = process.env.DATABASE_URL;
  if (!url) fail('DATABASE_URL is required');
  const checked = createOrderSchema.omit({ placeId: true }).safeParse({ birthDate: values.date, birthTime: values.time });
  if (!checked.success) fail(checked.error.issues.map((i) => `${String(i.path[0])}: ${i.message}`).join('\n'));
  const query = normalize(values.place ?? '');
  if (query.length < 2) fail('--place needs at least 2 letters');

  const { birthDate, birthTime } = checked.data;
  const db = createDb(url);
  const [place] = await searchPlaces(db, query, 1);
  await db.$client.end();
  if (!place) fail(`No place matches "${values.place}"`);

  const utc = toUtc(birthDate, birthTime, place.timezone);
  console.log(`${placeLabel(place)} (${place.timezone}), ${birthDate} ${birthTime} local`);
  console.log(formatChart(computeChart({ utc, lat: place.lat, lon: place.lon })));
}
