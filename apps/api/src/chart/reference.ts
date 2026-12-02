// Reference values for the chart tests, from outside sources. Collected 2026-12-02.
//
// Planets: NASA JPL Horizons API (public domain), https://ssd.jpl.nasa.gov/api/horizons.api
//   EPHEM_TYPE=OBSERVER, CENTER='500@399' (geocentric), QUANTITIES='31' (apparent ecliptic longitude
//   of date), TIME_TYPE=UT, TLIST = the instant below as a Julian day.
// Mean node, Ascendant, MC, house cusps: Astrodienst swetest web page, https://www.astro.com/cgi/swetest.cgi
//   e.g. `swetest -b15.7.1990 -ut12:30 -house9.18951,45.46427,P -pm -fPl -eswe`
//   (P = Placidus; W = Whole Sign for Tromsø, where Placidus is undefined).
// Coordinates and timezones come from the GeoNames import; UTC from the local time via toUtc().
import type { Body } from '@ai-horoscope/shared';

export type ReferenceBirth = {
  name: string;
  local: string;
  utc: string;
  lat: number;
  lon: number;
  houseSystem: 'placidus' | 'whole-sign';
  planets: Record<Exclude<Body, 'northNode'>, number>;
  meanNode: number;
  asc: number;
  mc: number;
  cusps: number[]; // houses 1–12
};

export const REFERENCE_BIRTHS: ReferenceBirth[] = [
  {
    name: 'Milan',
    local: '1990-07-15 14:30 Europe/Rome',
    utc: '1990-07-15T12:30:00Z',
    lat: 45.46427,
    lon: 9.18951,
    houseSystem: 'placidus',
    planets: {
      sun: 112.7660153, moon: 23.5495839, mercury: 126.8121715, venus: 84.43624, mars: 31.9560459,
      jupiter: 112.5538052, saturn: 291.9620539, uranus: 276.9658886, neptune: 282.9206233, pluto: 224.999308,
    },
    meanNode: 308.1084813,
    asc: 209.9825177,
    mc: 127.3858047,
    cusps: [209.9825177, 237.8433233, 270.9880237, 307.3858047, 340.8741029, 8.244111, 29.9825177, 57.8433233, 90.9880237, 127.3858047, 160.8741029, 188.244111],
  },
  {
    name: 'São Paulo',
    local: '1985-01-10 06:15 America/Sao_Paulo',
    utc: '1985-01-10T09:15:00Z',
    lat: -23.5475,
    lon: -46.63611,
    houseSystem: 'placidus',
    planets: {
      sun: 290.080392, moon: 152.7195308, mercury: 268.2236701, venus: 336.7150379, mars: 342.3023857,
      jupiter: 293.6457285, saturn: 235.5781489, uranus: 255.8836768, neptune: 271.832358, pluto: 214.5349051,
    },
    meanNode: 54.6512431,
    asc: 299.1059187,
    mc: 203.717483,
    cusps: [299.1059187, 323.6740008, 351.7562939, 23.717483, 57.2036944, 89.2789282, 119.1059187, 143.6740008, 171.7562939, 203.717483, 237.2036944, 269.2789282],
  },
  {
    name: 'Sydney',
    local: '1972-11-03 23:50 Australia/Sydney',
    utc: '1972-11-03T12:50:00Z',
    lat: -33.86785,
    lon: 151.20732,
    houseSystem: 'placidus',
    planets: {
      sun: 221.2031749, moon: 193.4365024, mercury: 244.3060898, venus: 184.3699314, mars: 201.8331348,
      jupiter: 275.4021955, saturn: 79.6922597, uranus: 200.1065799, neptune: 244.1121952, pluto: 183.3263022,
    },
    meanNode: 290.348225,
    asc: 99.1192812,
    mc: 28.6098002,
    cusps: [99.1192812, 136.8353092, 175.8780652, 208.6098002, 234.518625, 256.8051625, 279.1192812, 316.8353092, 355.8780652, 28.6098002, 54.518625, 76.8051625],
  },
  {
    name: 'Tromsø',
    local: '1995-12-21 12:00 Europe/Oslo',
    utc: '1995-12-21T11:00:00Z',
    lat: 69.6489,
    lon: 18.95508,
    houseSystem: 'whole-sign',
    planets: {
      sun: 269.096536, moon: 259.948875, mercury: 284.435064, venus: 299.6199135, mars: 285.9818903,
      jupiter: 267.078315, saturn: 348.7682834, uranus: 298.7726867, neptune: 294.2982086, pluto: 241.5826627,
    },
    meanNode: 202.9965363,
    asc: 338.6735757,
    mc: 273.2150133,
    cusps: [330, 0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300],
  },
];

/** Smallest angular difference in degrees, across the 0°/360° wrap. */
export const angularDiff = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
