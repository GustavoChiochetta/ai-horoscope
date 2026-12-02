import { describe, expect, it } from 'vitest';
import { toUtc } from './birth-time.ts';

const iso = (d: Date) => d.toISOString().replace('.000', '');

describe('toUtc', () => {
  it.each([
    ['summer time in Rome', '1990-07-15', '14:30', 'Europe/Rome', '1990-07-15T12:30:00Z'],
    ['winter time in Rome', '1990-01-15', '14:30', 'Europe/Rome', '1990-01-15T13:30:00Z'],
    ['time inside the DST gap moves forward', '1990-03-25', '02:30', 'Europe/Rome', '1990-03-25T01:30:00Z'],
    ['ambiguous fall-back time takes the earlier one', '1990-09-30', '02:30', 'Europe/Rome', '1990-09-30T00:30:00Z'],
    ['São Paulo before Brazil dropped DST (2019)', '2000-01-15', '08:00', 'America/Sao_Paulo', '2000-01-15T10:00:00Z'],
    ['São Paulo after 2019', '2023-01-15', '08:00', 'America/Sao_Paulo', '2023-01-15T11:00:00Z'],
  ])('%s', (_name, date, time, tz, expected) => {
    expect(iso(toUtc(date, time, tz))).toBe(expected);
  });
});
