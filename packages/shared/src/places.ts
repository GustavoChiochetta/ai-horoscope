/** "Milan, Lombardy, Italy". Used for the place search list and the order's stored label. */
export const placeLabel = (p: { name: string; region: string | null; country: string | null }) =>
  [p.name, p.region, p.country].filter(Boolean).join(', ');
