import { desc, eq, sql } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { countries, places } from '../db/schema.ts';

/** Up to `limit` places matching already-normalized text (see `normalize`), best match first. */
export function searchPlaces(db: Db, normalizedQuery: string, limit = 10) {
  // `<%` = word similarity: matches partial typing ("sao pa") against any name in search_names (GIN trigram index).
  const score = sql<number>`word_similarity(${normalizedQuery}, ${places.searchNames})`;
  return db
    .select({
      id: places.id,
      name: places.name,
      region: places.region,
      country: countries.name,
      lat: places.lat,
      lon: places.lon,
      timezone: places.timezone,
    })
    .from(places)
    .leftJoin(countries, eq(countries.code, places.countryCode))
    .where(sql`${normalizedQuery} <% ${places.searchNames}`)
    .orderBy(desc(score), desc(places.population))
    .limit(limit);
}
