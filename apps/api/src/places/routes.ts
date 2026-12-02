import type { FastifyInstance } from 'fastify';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.ts';
import { countries, places } from '../db/schema.ts';
import { normalize } from './geonames.ts';

const searchQuery = z.object({ q: z.string().transform(normalize).pipe(z.string().min(2, 'Type at least 2 letters').max(80)) });

/** Up to `limit` places matching normalized text, best match first (also used by `npm run chart`). */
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

export async function placeRoutes(app: FastifyInstance, { db }: { db: Db }) {
  app.get('/places', async (req) => searchPlaces(db, searchQuery.parse(req.query).q));
  app.get('/countries', () => db.select().from(countries).orderBy(asc(countries.name)));
}
