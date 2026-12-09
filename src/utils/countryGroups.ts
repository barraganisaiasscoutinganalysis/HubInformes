/**
 * Grupos de países para el campo de nacionalidades: escribís "Sudamérica",
 * "comunitario" o "Balcanes" y se cargan las banderas de todos los países del grupo.
 */
import type { ContextNationality } from './scoutGenerator';

/** Código de flag-icons → nombre en español. */
export const COUNTRY_NAMES: Record<string, string> = {
  // Sudamérica
  ar: 'Argentina', bo: 'Bolivia', br: 'Brasil', cl: 'Chile', co: 'Colombia', ec: 'Ecuador',
  py: 'Paraguay', pe: 'Perú', uy: 'Uruguay', ve: 'Venezuela', gy: 'Guyana', sr: 'Surinam',
  // Norte, Centroamérica y Caribe
  ca: 'Canadá', us: 'Estados Unidos', mx: 'México', bz: 'Belice', cr: 'Costa Rica', sv: 'El Salvador',
  gt: 'Guatemala', hn: 'Honduras', ni: 'Nicaragua', pa: 'Panamá', cu: 'Cuba', do: 'Rep. Dominicana',
  ht: 'Haití', jm: 'Jamaica', pr: 'Puerto Rico', tt: 'Trinidad y Tobago', cw: 'Curazao',
  // Europa
  al: 'Albania', ad: 'Andorra', am: 'Armenia', at: 'Austria', az: 'Azerbaiyán', by: 'Bielorrusia',
  be: 'Bélgica', ba: 'Bosnia', bg: 'Bulgaria', hr: 'Croacia', cy: 'Chipre', cz: 'Chequia',
  dk: 'Dinamarca', 'gb-eng': 'Inglaterra', ee: 'Estonia', fo: 'Islas Feroe', fi: 'Finlandia',
  fr: 'Francia', ge: 'Georgia', de: 'Alemania', gi: 'Gibraltar', gr: 'Grecia', hu: 'Hungría',
  is: 'Islandia', ie: 'Irlanda', il: 'Israel', it: 'Italia', kz: 'Kazajistán', xk: 'Kosovo',
  lv: 'Letonia', li: 'Liechtenstein', lt: 'Lituania', lu: 'Luxemburgo', mt: 'Malta', md: 'Moldavia',
  me: 'Montenegro', nl: 'Países Bajos', mk: 'Macedonia del Norte', 'gb-nir': 'Irlanda del Norte',
  no: 'Noruega', pl: 'Polonia', pt: 'Portugal', ro: 'Rumania', ru: 'Rusia', sm: 'San Marino',
  'gb-sct': 'Escocia', rs: 'Serbia', sk: 'Eslovaquia', si: 'Eslovenia', es: 'España', se: 'Suecia',
  ch: 'Suiza', tr: 'Turquía', ua: 'Ucrania', 'gb-wls': 'Gales',
  // África
  dz: 'Argelia', ao: 'Angola', bj: 'Benín', bw: 'Botsuana', bf: 'Burkina Faso', bi: 'Burundi',
  cv: 'Cabo Verde', cm: 'Camerún', cf: 'Rep. Centroafricana', td: 'Chad', km: 'Comoras', cg: 'Congo',
  cd: 'RD Congo', ci: 'Costa de Marfil', dj: 'Yibuti', eg: 'Egipto', gq: 'Guinea Ecuatorial',
  er: 'Eritrea', sz: 'Esuatini', et: 'Etiopía', ga: 'Gabón', gm: 'Gambia', gh: 'Ghana', gn: 'Guinea',
  gw: 'Guinea-Bisáu', ke: 'Kenia', ls: 'Lesoto', lr: 'Liberia', ly: 'Libia', mg: 'Madagascar',
  mw: 'Malaui', ml: 'Malí', mr: 'Mauritania', mu: 'Mauricio', ma: 'Marruecos', mz: 'Mozambique',
  na: 'Namibia', ne: 'Níger', ng: 'Nigeria', rw: 'Ruanda', st: 'Santo Tomé y Príncipe', sn: 'Senegal',
  sc: 'Seychelles', sl: 'Sierra Leona', so: 'Somalia', za: 'Sudáfrica', ss: 'Sudán del Sur', sd: 'Sudán',
  tz: 'Tanzania', tg: 'Togo', tn: 'Túnez', ug: 'Uganda', zm: 'Zambia', zw: 'Zimbabue',
  // Asia y Oceanía
  af: 'Afganistán', au: 'Australia', bh: 'Baréin', bd: 'Bangladés', cn: 'China', in: 'India',
  id: 'Indonesia', ir: 'Irán', iq: 'Irak', jp: 'Japón', jo: 'Jordania', kr: 'Corea del Sur',
  kp: 'Corea del Norte', kw: 'Kuwait', kg: 'Kirguistán', lb: 'Líbano', my: 'Malasia', om: 'Omán',
  ps: 'Palestina', ph: 'Filipinas', qa: 'Catar', sa: 'Arabia Saudita', sg: 'Singapur', sy: 'Siria',
  tj: 'Tayikistán', th: 'Tailandia', tm: 'Turkmenistán', ae: 'Emiratos Árabes', uz: 'Uzbekistán',
  vn: 'Vietnam', ye: 'Yemen', hk: 'Hong Kong', kh: 'Camboya', mm: 'Birmania',
  nz: 'Nueva Zelanda', fj: 'Fiyi', pg: 'Papúa Nueva Guinea', sb: 'Islas Salomón', nc: 'Nueva Caledonia',
  vu: 'Vanuatu', to: 'Tonga', ws: 'Samoa',
};

const SUDAMERICA = ['ar', 'bo', 'br', 'cl', 'co', 'ec', 'py', 'pe', 'uy', 've'];
const CENTROAMERICA = ['bz', 'cr', 'sv', 'gt', 'hn', 'ni', 'pa'];
const NORTEAMERICA = ['ca', 'us', 'mx'];
const CARIBE = ['cu', 'do', 'ht', 'jm', 'pr', 'tt', 'cw'];
const HISPANOAMERICA = ['ar', 'bo', 'cl', 'co', 'ec', 'py', 'pe', 'uy', 've', 'mx', 'cr', 'sv', 'gt', 'hn', 'ni', 'pa', 'cu', 'do', 'pr'];
const UNION_EUROPEA = ['de', 'at', 'be', 'bg', 'cy', 'hr', 'dk', 'sk', 'si', 'es', 'ee', 'fi', 'fr', 'gr', 'hu', 'ie', 'it', 'lv', 'lt', 'lu', 'mt', 'nl', 'pl', 'pt', 'cz', 'ro', 'se'];
const UEFA = ['al', 'ad', 'am', 'at', 'az', 'by', 'be', 'ba', 'bg', 'hr', 'cy', 'cz', 'dk', 'gb-eng', 'ee', 'fo', 'fi', 'fr', 'ge', 'de', 'gi', 'gr', 'hu', 'is', 'ie', 'il', 'it', 'kz', 'xk', 'lv', 'li', 'lt', 'lu', 'mt', 'md', 'me', 'nl', 'mk', 'gb-nir', 'no', 'pl', 'pt', 'ro', 'ru', 'sm', 'gb-sct', 'rs', 'sk', 'si', 'es', 'se', 'ch', 'tr', 'ua', 'gb-wls'];
const MAGREB = ['dz', 'eg', 'ly', 'ma', 'tn'];
const AFRICA = ['dz', 'ao', 'bj', 'bw', 'bf', 'bi', 'cv', 'cm', 'cf', 'td', 'km', 'cg', 'cd', 'ci', 'dj', 'eg', 'gq', 'er', 'sz', 'et', 'ga', 'gm', 'gh', 'gn', 'gw', 'ke', 'ls', 'lr', 'ly', 'mg', 'mw', 'ml', 'mr', 'mu', 'ma', 'mz', 'na', 'ne', 'ng', 'rw', 'st', 'sn', 'sc', 'sl', 'so', 'za', 'ss', 'sd', 'tz', 'tg', 'tn', 'ug', 'zm', 'zw'];
const ASIA = ['af', 'au', 'bh', 'bd', 'kh', 'cn', 'hk', 'in', 'id', 'ir', 'iq', 'jp', 'jo', 'kr', 'kp', 'kw', 'kg', 'lb', 'my', 'mm', 'om', 'ps', 'ph', 'qa', 'sa', 'sg', 'sy', 'tj', 'th', 'tm', 'ae', 'uz', 'vn', 'ye'];
const OCEANIA = ['au', 'nz', 'fj', 'pg', 'sb', 'nc', 'vu', 'to', 'ws'];

interface CountryGroup {
  name: string;
  /** Cómo se puede escribir (sin tildes, en minúscula). */
  aliases: string[];
  codes: string[];
}

export const COUNTRY_GROUPS: CountryGroup[] = [
  { name: 'Sudamérica', aliases: ['sudamerica', 'suramerica', 'america del sur', 'conmebol', 'sudamericanos'], codes: SUDAMERICA },
  { name: 'Rioplatenses', aliases: ['rioplatenses', 'rioplatense', 'rio de la plata'], codes: ['ar', 'uy'] },
  { name: 'Andinos', aliases: ['andinos', 'comunidad andina', 'paises andinos'], codes: ['bo', 'co', 'ec', 'pe'] },
  { name: 'Centroamérica', aliases: ['centroamerica', 'america central', 'centroamericanos'], codes: CENTROAMERICA },
  { name: 'Norteamérica', aliases: ['norteamerica', 'america del norte'], codes: NORTEAMERICA },
  { name: 'Caribe', aliases: ['caribe', 'caribenos'], codes: CARIBE },
  { name: 'Concacaf', aliases: ['concacaf'], codes: [...NORTEAMERICA, ...CENTROAMERICA, ...CARIBE, 'gy', 'sr'] },
  { name: 'Hispanoamérica', aliases: ['hispanoamerica', 'hispanoamericanos', 'latinoamerica hispana'], codes: HISPANOAMERICA },
  { name: 'Latinoamérica', aliases: ['latinoamerica', 'america latina', 'latinos', 'latinoamericanos'], codes: [...HISPANOAMERICA, 'br'] },
  { name: 'América', aliases: ['america', 'americanos'], codes: [...SUDAMERICA, ...NORTEAMERICA, ...CENTROAMERICA, ...CARIBE] },
  { name: 'Unión Europea', aliases: ['union europea', 'ue', 'comunitario', 'comunitarios', 'pasaporte comunitario', 'eu'], codes: UNION_EUROPEA },
  { name: 'Europa', aliases: ['europa', 'uefa', 'europeos'], codes: UEFA },
  { name: 'Escandinavia', aliases: ['escandinavia', 'escandinavos'], codes: ['dk', 'no', 'se'] },
  { name: 'Nórdicos', aliases: ['nordicos', 'paises nordicos'], codes: ['dk', 'fi', 'is', 'no', 'se', 'fo'] },
  { name: 'Balcanes', aliases: ['balcanes', 'balcanicos'], codes: ['al', 'ba', 'bg', 'hr', 'gr', 'xk', 'me', 'mk', 'ro', 'rs', 'si'] },
  { name: 'Ex Yugoslavia', aliases: ['ex yugoslavia', 'yugoslavia', 'exyugoslavia'], codes: ['ba', 'hr', 'xk', 'me', 'mk', 'rs', 'si'] },
  { name: 'Reino Unido', aliases: ['reino unido', 'britanicos', 'gran bretana', 'uk'], codes: ['gb-eng', 'gb-sct', 'gb-wls', 'gb-nir'] },
  { name: 'Península ibérica', aliases: ['peninsula iberica', 'ibericos', 'iberia'], codes: ['es', 'pt'] },
  { name: 'Benelux', aliases: ['benelux'], codes: ['be', 'nl', 'lu'] },
  { name: 'Europa del Este', aliases: ['europa del este', 'este de europa', 'europa oriental'], codes: ['by', 'bg', 'cz', 'hu', 'md', 'pl', 'ro', 'ru', 'sk', 'ua'] },
  { name: 'Bálticos', aliases: ['balticos', 'paises balticos'], codes: ['ee', 'lv', 'lt'] },
  { name: 'Cáucaso', aliases: ['caucaso'], codes: ['am', 'az', 'ge'] },
  { name: 'África', aliases: ['africa', 'caf', 'africanos'], codes: AFRICA },
  { name: 'Norte de África', aliases: ['norte de africa', 'magreb', 'africa del norte'], codes: MAGREB },
  { name: 'África subsahariana', aliases: ['africa subsahariana', 'subsahariana', 'subsaharianos'], codes: AFRICA.filter((code) => !MAGREB.includes(code)) },
  { name: 'Asia', aliases: ['asia', 'afc', 'asiaticos'], codes: ASIA },
  { name: 'Golfo Pérsico', aliases: ['golfo', 'golfo persico', 'paises del golfo'], codes: ['sa', 'ae', 'qa', 'kw', 'bh', 'om'] },
  { name: 'Medio Oriente', aliases: ['medio oriente', 'oriente medio'], codes: ['sa', 'ae', 'qa', 'kw', 'bh', 'om', 'ir', 'iq', 'jo', 'lb', 'ps', 'sy', 'ye', 'il'] },
  { name: 'Oceanía', aliases: ['oceania', 'ofc'], codes: OCEANIA },
  { name: 'Lusófonos', aliases: ['lusofonos', 'habla portuguesa'], codes: ['pt', 'br', 'ao', 'mz', 'cv', 'gw', 'st'] },
  { name: 'Hispanohablantes', aliases: ['hispanohablantes', 'habla hispana'], codes: ['es', ...HISPANOAMERICA, 'gq'] },
];

const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

/** Busca un grupo por lo que escribió el usuario ("sudamérica", "comunitario"...). */
export function findCountryGroup(text: string): { name: string; countries: ContextNationality[] } | null {
  const key = normalize(text);
  const group = COUNTRY_GROUPS.find((item) => item.aliases.includes(key) || normalize(item.name) === key);
  if (!group) return null;
  return { name: group.name, countries: group.codes.map((code) => ({ code, name: COUNTRY_NAMES[code] || code.toUpperCase() })) };
}

/** Algunos ejemplos para la ayuda del campo. */
export const GROUP_EXAMPLES = 'Sudamérica, Comunitario (UE), Europa, Escandinavia, Balcanes, África, Concacaf';
