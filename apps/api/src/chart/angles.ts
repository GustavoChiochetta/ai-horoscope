import { e_tilt, MakeTime, SiderealTime } from 'astronomy-engine';
import { atan2d, cosd, norm360, sind, tand } from './math.ts';

/** The sky over a place at a moment: what the house maths needs, all in degrees. */
export type Angles = {
  ramc: number; // local apparent sidereal time as an angle
  obliquity: number; // true obliquity of the ecliptic
  lat: number;
  asc: number;
  mc: number;
};

export function anglesAt(utc: Date, lat: number, lon: number): Angles {
  const ramc = norm360(SiderealTime(utc) * 15 + lon);
  const obliquity = e_tilt(MakeTime(utc)).tobl;
  const mc = norm360(atan2d(sind(ramc), cosd(ramc) * cosd(obliquity)));
  const rawAsc = norm360(atan2d(cosd(ramc), -(sind(ramc) * cosd(obliquity) + tand(lat) * sind(obliquity))));
  // The Ascendant always lies in the 180° after the MC. Inside the polar circles the formula can return the
  // Descendant instead, so flip it.
  const asc = norm360(rawAsc - mc) > 180 ? norm360(rawAsc + 180) : rawAsc;
  return { ramc, obliquity, lat, asc, mc };
}
