// Small samples in the exact GeoNames dump formats (tab-separated), for tests.
const tsv = (...lines: string[][]) => lines.map((l) => l.join('\t')).join('\n') + '\n';

const city = (id: string, name: string, ascii: string, alt: string, lat: string, lon: string, cc: string, admin1: string, pop: string, tz: string) =>
  [id, name, ascii, alt, lat, lon, 'P', 'PPLA', cc, '', admin1, '', '', '', pop, '', '0', tz, '2024-01-01'];

export const CITIES = tsv(
  city('3173435', 'Milan', 'Milan', 'MIL,Mailand,Milaan,Milano,Milán,Милан,米兰', '45.46427', '9.18951', 'IT', '09', '1371498', 'Europe/Rome'),
  city('3448439', 'São Paulo', 'Sao Paulo', 'SAO,Sampa,San Paulo,São Paulo,Сан-Паулу', '-23.5475', '-46.63611', 'BR', '27', '10021295', 'America/Sao_Paulo'),
  city('3170147', 'Pizzighettone', 'Pizzighettone', '', '45.18', '9.78', 'IT', '09', '6512', 'Europe/Rome'),
  city('3171058', 'Pavia', 'Pavia', 'Pavie', '45.19', '9.15', 'IT', '09', '71297', 'Europe/Rome'),
  city('9999999', 'Nowhere', 'Nowhere', '', '0', '0', 'XX', '00', '1200', ''),
);

export const ADMIN1 = tsv(['IT.09', 'Lombardy', 'Lombardy', '3174618'], ['BR.27', 'São Paulo', 'Sao Paulo', '3448433']);

const country = (iso: string, name: string, phone: string) =>
  [iso, 'XXX', '000', iso, name, '', '0', '0', 'EU', '', '', '', phone, '', '', '', '0', '', ''];

export const COUNTRIES =
  '# GeoNames country info\n#ISO\tISO3\tISO-Numeric\tfips\tCountry\tCapital\tArea\tPopulation\tContinent\ttld\tCurrencyCode\tCurrencyName\tPhone\n' +
  tsv(country('IT', 'Italy', '39'), country('BR', 'Brazil', '55'), country('DO', 'Dominican Republic', '+1-809 and 1-829'), country('AQ', 'Antarctica', ''));
