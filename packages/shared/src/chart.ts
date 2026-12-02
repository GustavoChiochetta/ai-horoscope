import { z } from 'zod';

// Natal chart contract: written by the API (M4), read by the report worker (M6) and later the web.

export const SIGNS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
] as const;
export type Sign = (typeof SIGNS)[number];

export const BODIES = [
  'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'northNode',
] as const;
export type Body = (typeof BODIES)[number];

export const ASPECTS = [
  { type: 'conjunction', angle: 0 },
  { type: 'sextile', angle: 60 },
  { type: 'square', angle: 90 },
  { type: 'trine', angle: 120 },
  { type: 'opposition', angle: 180 },
] as const;
export type AspectType = (typeof ASPECTS)[number]['type'];

/** 223.32 → { sign: 'scorpio', degree: 13, minute: 19 }. Minutes are truncated, as astrologers write them. */
export function signOf(longitude: number): { sign: Sign; degree: number; minute: number } {
  const totalMinutes = Math.floor((((longitude % 360) + 360) % 360) * 60 + 1e-9);
  const inSign = totalMinutes % (30 * 60);
  return { sign: SIGNS[Math.floor(totalMinutes / (30 * 60))]!, degree: Math.floor(inSign / 60), minute: inSign % 60 };
}

const longitude = z.number().min(0).lt(360);
const point = z.object({ longitude, sign: z.enum(SIGNS), degree: z.number().int().min(0).max(29), minute: z.number().int().min(0).max(59) });

export const chartSchema = z.object({
  version: z.literal(1),
  input: z.object({ utc: z.iso.datetime(), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }),
  houseSystem: z.enum(['placidus', 'whole-sign']),
  angles: z.object({ asc: point, mc: point }),
  houses: z.array(z.object({ house: z.number().int().min(1).max(12), longitude, sign: z.enum(SIGNS) })).length(12),
  bodies: z.array(point.extend({ body: z.enum(BODIES), house: z.number().int().min(1).max(12), retrograde: z.boolean() })).length(BODIES.length),
  aspects: z.array(z.object({ a: z.enum(BODIES), b: z.enum(BODIES), type: z.enum(ASPECTS.map((a) => a.type) as [AspectType, ...AspectType[]]), orb: z.number().min(0) })),
});

export type Chart = z.infer<typeof chartSchema>;
