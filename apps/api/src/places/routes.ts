import type { FastifyInstance } from 'fastify';
import { asc } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.ts';
import { countries } from '../db/schema.ts';
import { normalize } from './geonames.ts';
import { searchPlaces } from './search.ts';

const searchQuery = z.object({ q: z.string().transform(normalize).pipe(z.string().min(2, 'Type at least 2 letters').max(80)) });

export async function placeRoutes(app: FastifyInstance, { db }: { db: Db }) {
  app.get('/places', async (req) => searchPlaces(db, searchQuery.parse(req.query).q));
  app.get('/countries', () => db.select().from(countries).orderBy(asc(countries.name)));
}
