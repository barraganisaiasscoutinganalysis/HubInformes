import { getCountryCode } from './countryFlags';

/** Gentilicios que suelen aparecer en el nombre de la liga ("Liga AUF Uruguaya"). */
const DEMONYMS: Record<string, string> = {
  argentina: 'ar', uruguaya: 'uy', paraguaya: 'py', chilena: 'cl', boliviana: 'bo', peruana: 'pe',
  ecuatoriana: 'ec', colombiana: 'co', venezolana: 've', brasilena: 'br', brasileira: 'br', mexicana: 'mx',
  espanola: 'es', italiana: 'it', francesa: 'fr', inglesa: 'gb-eng', portuguesa: 'pt', alemana: 'de',
  neerlandesa: 'nl', holandesa: 'nl', belga: 'be', escocesa: 'gb-sct', turca: 'tr', griega: 'gr',
  estadounidense: 'us', costarricense: 'cr', hondurena: 'hn', guatemalteca: 'gt', saudi: 'sa', japonesa: 'jp',
};

const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const valid = (code: string) => code && code !== 'un';

/**
 * Bandera del país de una liga: "ARGENTINA | Primera Nacional" → ar, "Liga AUF Uruguaya" → uy.
 * Primero mira cada tramo entero (separado por | · - /), después palabra por palabra.
 */
export function leagueFlag(league?: string | null): string | null {
  if (!league) return null;
  const parts = league.split(/\s*[|·/]\s*|\s+-\s+/).map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    if (/\d/.test(part)) continue;
    const code = getCountryCode(part);
    if (valid(code)) return code;
  }
  const words = plain(league).split(/[^a-zñ]+/).filter((w) => w.length > 3);
  for (const word of words) {
    if (DEMONYMS[word]) return DEMONYMS[word];
    const code = getCountryCode(word);
    if (valid(code)) return code;
  }
  return null;
}

/** La liga sin el tramo que es el país: "ARGENTINA | Primera Nacional" → "Primera Nacional". */
export function leagueWithoutCountry(league: string): string {
  const parts = league.split(/\s*\|\s*/);
  if (parts.length < 2) return league;
  const rest = parts.filter((part) => /\d/.test(part) || getCountryCode(part.trim()) === 'un');
  return rest.length ? rest.join(' | ') : league;
}
