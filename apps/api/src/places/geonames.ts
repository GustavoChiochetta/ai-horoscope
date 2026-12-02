// Parsers for the GeoNames dump files (https://download.geonames.org/export/dump/readme.txt).
// Pure functions over file text, so they are tested without downloading anything.

export type PlaceRow = {
  id: number;
  name: string;
  asciiName: string;
  searchNames: string;
  region: string | null;
  countryCode: string;
  lat: number;
  lon: number;
  timezone: string;
  population: number;
};

export type CountryRow = { code: string; name: string; dialCode: string };

/** Lowercase and strip accents. The API normalizes search text the same way. */
export const normalize = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

const rows = (text: string) =>
  text
    .split('\n')
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.split('\t'));

// Alternate names include airport codes ("MIL"), other scripts and links. Keep Latin-script names only.
const LATIN_NAME = /^[\p{Script=Latin}][\p{Script=Latin}\s'’.-]+$/u;
const CODE = /^[A-Z0-9]{2,4}$/;
const isSearchableName = (n: string) => LATIN_NAME.test(n) && !CODE.test(n);

/** admin1CodesASCII.txt: "IT.09\tLombardy\tLombardy\t3174618" → Map("IT.09" → "Lombardy") */
export function parseAdmin1(text: string): Map<string, string> {
  return new Map(rows(text).map(([code, name]) => [code!, name!]));
}

/** countryInfo.txt: ISO in column 0, name in 4, phone in 12. Countries without a phone code are skipped. */
export function parseCountries(text: string): CountryRow[] {
  return rows(text).flatMap((c) => {
    // The phone column can include an area code: "+358-18", "+1-809 and 1-829". Keep the country code only.
    const dialCode = (c[12] ?? '').split(/[-\s]/)[0]!.replace(/\D/g, '');
    return dialCode ? [{ code: c[0]!, name: c[4]!, dialCode }] : [];
  });
}

/** cities1000.txt ("geoname" table layout). Rows without a timezone are skipped. */
export function parseCities(text: string, admin1: Map<string, string>): PlaceRow[] {
  return rows(text).flatMap((c) => {
    const [id, name, asciiName, alternates, lat, lon] = c;
    const countryCode = c[8]!;
    const timezone = c[17];
    if (!timezone) return [];
    const names = new Set([name!, asciiName!, ...alternates!.split(',').filter(isSearchableName)].map(normalize));
    return [
      {
        id: Number(id),
        name: name!,
        asciiName: asciiName!,
        searchNames: [...names].join(' '),
        region: admin1.get(`${countryCode}.${c[10]}`) ?? null,
        countryCode,
        lat: Number(lat),
        lon: Number(lon),
        timezone,
        population: Number(c[14]) || 0,
      },
    ];
  });
}
