import { e_tilt, MakeTime, SiderealTime } from 'astronomy-engine';
import { atan2d, cosd, norm360, sind, tand } from './math.ts';

/** Local apparent sidereal time as an angle (RAMC), and the true obliquity of the ecliptic, in degrees. */
export function skyAt(utc: Date, lonDeg: number) {
  return { ramc: norm360(SiderealTime(utc) * 15 + lonDeg), obliquity: e_tilt(MakeTime(utc)).tobl };
}

/** Midheaven: the ecliptic point on the local meridian. */
export const midheaven = (ramc: number, obl: number) => norm360(atan2d(sind(ramc), cosd(ramc) * cosd(obl)));

/** Ascendant: the ecliptic point rising on the eastern horizon. */
export function ascendant(ramc: number, obl: number, lat: number): number {
  const asc = norm360(atan2d(cosd(ramc), -(sind(ramc) * cosd(obl) + tand(lat) * sind(obl))));
  // The Ascendant always lies in the 180° after the MC. Inside the polar circles the formula can return the
  // Descendant instead, so flip it.
  return norm360(asc - midheaven(ramc, obl)) > 180 ? norm360(asc + 180) : asc;
}
