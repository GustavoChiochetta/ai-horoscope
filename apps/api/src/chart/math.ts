// Degree-based helpers, so chart code never mixes degrees and radians.
const RAD = Math.PI / 180;

export const sind = (d: number) => Math.sin(d * RAD);
export const cosd = (d: number) => Math.cos(d * RAD);
export const tand = (d: number) => Math.tan(d * RAD);
export const asind = (x: number) => Math.asin(x) / RAD;
export const acosd = (x: number) => Math.acos(x) / RAD;
export const atand = (x: number) => Math.atan(x) / RAD;
export const atan2d = (y: number, x: number) => Math.atan2(y, x) / RAD;

/** Any angle → [0, 360). */
export const norm360 = (d: number) => ((d % 360) + 360) % 360;

/** Signed difference b − a in (−180, 180], across the 0°/360° wrap. */
export const signedDiff = (a: number, b: number) => {
  const d = norm360(b - a);
  return d > 180 ? d - 360 : d;
};

/** Unsigned distance between two longitudes, 0–180. */
export const angularDiff = (a: number, b: number) => Math.abs(signedDiff(a, b));
