/**
 * IBScoutGenerator: informes de scouting armados como landing (web) y como
 * filminas de 1080×1350 para redes. Cada informe es un archivo JSON en
 * data/ib-scout/ (a través del servidor local), así también se edita desde
 * Claude Code. La app revisa los archivos cada pocos segundos y toma los cambios.
 * Copia en localStorage por si el servidor no está.
 */

/** Individual: un solo jugador. Puesto: una búsqueda pedida (un contexto, varios candidatos). */
export type ScoutReportKind = 'individual' | 'puesto';

export const KIND_LABEL: Record<ScoutReportKind, string> = {
  individual: 'Informe individual',
  puesto: 'Búsqueda por puesto',
};

/** Una fila de la tarjeta de filtros: "Edad → Sub-27". */
export interface ContextFilter {
  id: string;
  label: string;
  value: string;
  /** Pinta el valor en dorado, como "Sub-27" en las filminas. */
  accent?: boolean;
}

export interface ContextNationality {
  /** Código de flag-icons (ar, uy, gb-eng...). */
  code: string;
  name: string;
}

export interface ScoutContext {
  /** Fecha que se muestra arriba a la derecha ("Diciembre 2026"). */
  reportDate: string;
  /** Portada. */
  coverKicker: string;
  coverHeadline: string;
  focusKicker: string;
  focusTitle: string;
  /** Admite **negrita** para resaltar en dorado. */
  coverSummary: string;
  coverImage?: string;
  /** Para quién es el informe (club, agente). */
  client: string;
  /** Tarjeta de filtros. */
  filtersTitle: string;
  filtersSubtitle: string;
  filters: ContextFilter[];
  leagues: string;
  nationalities: ContextNationality[];
  /** Texto bajo la tarjeta. Admite **negrita**. */
  objective: string;
  /** Lo que pide el club y lo que se busca en el jugador. */
  requirements: string[];
  virtues: string[];
}

/** Posiciones del mapa de cancha (siglas en español). */
export const POSITIONS = {
  POR: 'Arquero',
  DFC: 'Defensor central',
  LI: 'Lateral izquierdo',
  LD: 'Lateral derecho',
  CAI: 'Carrilero izquierdo',
  CAD: 'Carrilero derecho',
  MCD: 'Mediocentro defensivo',
  MC: 'Mediocentro',
  MCO: 'Mediapunta',
  MI: 'Volante izquierdo',
  MD: 'Volante derecho',
  EI: 'Extremo izquierdo',
  ED: 'Extremo derecho',
  SD: 'Segundo delantero',
  DC: 'Delantero centro',
} as const;
export type PositionCode = keyof typeof POSITIONS;
export const POSITION_CODES = Object.keys(POSITIONS) as PositionCode[];

export type Foot = '' | 'Derecho' | 'Izquierdo' | 'Ambidiestro';

/** Una etapa de la trayectoria: un club (o una selección) en un período. */
export interface CareerRow {
  id: string;
  club: string;
  /** "2021–2023", "2024", "2025-26"... */
  period: string;
  loan?: boolean;
  apps?: number | null;
  goals?: number | null;
  assists?: number | null;
}

export interface InjuryRow {
  id: string;
  type: string;
  /** Fecha de la lesión, AAAA-MM-DD. */
  date: string;
  days?: number | null;
  gamesMissed?: number | null;
}

/** `summary`: la frase del resumen de arriba; si falta, la primera oración de `reason`. */
export interface ConclusionPick { key: string; reason: string; summary?: string; group?: 'final' | 'alt' }

export interface ScoutReportPlayer {
  id: string;
  name: string;
  addedAt: string;
  /** URL (/players/foto.png) o imagen embebida. */
  photo?: string;
  /** AAAA-MM-DD. La edad se calcula sola. */
  birthDate: string;
  nationalities: ContextNationality[];
  club: string;
  league: string;
  position: PositionCode | '';
  secondaryPositions: PositionCode[];
  foot: Foot;
  heightCm?: number | null;
  weightKg?: number | null;
  marketValue: string;
  contractUntil: string;
  agent: string;
  career: CareerRow[];
  /** Selección: juveniles y mayor. */
  national: CareerRow[];
  injuries: InjuryRow[];
  sources?: { sofascore?: string; transfermarkt?: string };
}

export function defaultPlayer(name = ''): ScoutReportPlayer {
  return {
    id: newId('pl'),
    name: name.trim() || 'Jugador nuevo',
    addedAt: new Date().toISOString(),
    birthDate: '',
    nationalities: [],
    club: '',
    league: '',
    position: '',
    secondaryPositions: [],
    foot: '',
    heightCm: null,
    weightKg: null,
    marketValue: '',
    contractUntil: '',
    agent: '',
    career: [],
    national: [],
    injuries: [],
  };
}

/** Edad cumplida a hoy, o null si no hay fecha válida. */
export function ageFrom(birthDate: string, today = new Date()): number | null {
  const birth = new Date(`${birthDate}T00:00:00`);
  if (!birthDate || Number.isNaN(birth.getTime())) return null;
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age;
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "2001-04-12" → "12/04/2001"; "2025-03" o "2025-03-10" → "mar 2025" con short. */
export function formatDate(value: string, short = false): string {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value || '');
  if (!match) return value || '';
  const [, y, m, d] = match;
  if (short || !d) return `${MONTHS[Number(m) - 1]} ${y}`;
  return `${d}/${m}/${y}`;
}

/** Días lesionado en los últimos `years` años (cuenta las lesiones que empezaron en ese período). */
export function injuryDaysRecent(injuries: InjuryRow[], years = 3, today = new Date()): number {
  const from = new Date(today);
  from.setFullYear(from.getFullYear() - years);
  return injuries.reduce((total, item) => {
    const date = new Date(`${item.date.length === 7 ? `${item.date}-01` : item.date}T00:00:00`);
    return !Number.isNaN(date.getTime()) && date >= from ? total + (Number(item.days) || 0) : total;
  }, 0);
}

/** Scouting bruto: la tabla de una preselección del dashboard, tal como se veía al mandarla. */
export interface BrutoColumn {
  key: string;
  label: string;
  lowerIsBetter?: boolean;
  /** Solo en las sacadas: en qué lugar estaba, para volver ahí. */
  at?: number;
}
export interface BrutoCell {
  /** Ya formateado ("70,9%", "6,79"). */
  text: string;
  /** Percentil cada 90' frente a su puesto en su liga (0-100), o null. */
  percentile: number | null;
  /** Con quiénes se lo comparó ("delanteros"), si el percentil sale de su informe. */
  group?: string;
}
export interface BrutoRow {
  key: string;
  name: string;
  /** Imagen embebida (data URL) para que el informe no dependa de ningún servidor. */
  photo?: string;
  /** "Central · 23 años · Argentina · €205 mil" */
  meta: string;
  /** Se cargan a mano en las tarjetas del neto. */
  height?: string;
  foot?: string;
  /** Banderas de la tarjeta del neto. Sin cargar, salen de los países escritos en `meta`. */
  nationalities?: ContextNationality[];
  /** "San Telmo · Primera Nacional" (de las primeras versiones; ahora van separados). */
  team: string;
  club?: string;
  league?: string;
  /** Id del equipo en Sofascore (para su escudo). */
  teamId?: number;
  crest?: string;
  minutes: number | null;
  lowMinutes?: boolean;
  score: number | null;
  metrics: Record<string, BrutoCell>;
  status: string;
  statusLabel: string;
  note?: string;
  sofascoreId?: number;
  tmUrl?: string;
  /** Por qué no tiene números. */
  missing?: string;
}
export interface BrutoTable {
  /** Id de la preselección de origen. */
  sourceId: string;
  title: string;
  caption: string;
  scale: 'per90' | 'total';
  columns: BrutoColumn[];
  /** Columnas que se sacaron de la tabla (se pueden volver a mostrar). */
  removed?: BrutoColumn[];
  rows: BrutoRow[];
  exportedAt: string;
}

/** Minutos y puntaje: columnas fijas que también se pueden sacar. */
export const BRUTO_FIXED_COLUMNS: BrutoColumn[] = [
  { key: '__minutes', label: 'Min' },
  { key: '__score', label: 'Pts' },
];

export interface NetoPick {
  key: string;
  review: string;
}

/** Una cifra de la comparación con la liga (de la ficha del dashboard). */
export interface SheetMetricStat {
  playerValue: number | null;
  leader: { name: string; team: string; value: number } | null;
  average: number | null;
  rank: number | null;
  count: number;
  percentile: number | null;
}

export type SheetComparisonMetric = { key: string; lowerIsBetter: boolean; isRate: boolean; total: SheetMetricStat | null; per90: SheetMetricStat | null };

export interface SheetComparison {
  tournamentId: number;
  seasonId: number;
  position: string;
  /** Con quiénes se lo compara ("Extremos"), si se eligió a mano; si falta, sale de `position`. */
  group?: string;
  sampleSize: number;
  minMinutes: number;
  playerFound: boolean;
  competition: string;
  season: string;
  metrics: SheetComparisonMetric[];
  /** Todas las métricas comparadas (fichas nuevas del dashboard); `metrics` son las que eligió la ficha. */
  allMetrics?: SheetComparisonMetric[];
  everyone?: unknown;
  /** Los jugadores con los que se lo compara, para el gráfico de puntos (fichas nuevas del dashboard). */
  points?: SheetLeaguePoints;
}

/** Valores totales de la temporada, en el orden de `players`. */
export interface SheetLeaguePoints {
  playerId: number;
  players: { id: number; name: string; team: string; minutes: number }[];
  values: Record<string, (number | null)[]>;
}

/** Datos de la "Ficha de scouting" que exporta el dashboard (el JSON que va dentro del HTML). */
export interface PlayerSheet {
  generatedAt: string;
  player: {
    name: string;
    club: string;
    photoUrl?: string;
    age?: number | string;
    nationality?: string;
    position?: string;
    role?: string;
    height?: string;
    weight?: string;
    foot?: string;
    marketValue?: string;
    contractUntil?: string;
    joinedClub?: string;
    league?: string;
    level?: string;
    agent?: string;
    tags?: string[];
  };
  summary: { label: string; value: string }[];
  sofascoreStats: { tournamentId: number; competition: string; seasonId: number; season: string; team?: string; statistics: Record<string, any> }[];
  sofascoreRatings: { date: string; rating: number; tournamentId: number }[];
  leagueComparisons: SheetComparison[];
  valuationHistory: { year: number; valueMillions: number; clubName: string }[];
  careerClubs: { clubName: string; period: string; matches: number; goals: number; assists: number; minutes: number; yellowCards: number; redCards: number;
    /** La ficha cuenta solo los partidos que jugó. Las viejas sumaban también los del banco. */
    playedOnly?: boolean }[];
  careerTitles: unknown[];
  trajectory: { id: string; season: string; date: string; fromClub: string; toClub: string; fee: string; transferType: string; marketValue: string }[];
  /** Dos formatos: el viejo (type/from/until/days/games) y el de Transfermarkt (injuryType/startDate/…). */
  injuries: {
    type?: string; from?: string; until?: string; days?: number; games?: number; season?: string;
    injuryType?: string; startDate?: string; endDate?: string; daysOut?: number; gamesMissed?: number; club?: string; severity?: string;
  }[];
}

/** Informe completo de un jugador (sección 04). */
export interface InformeVideo {
  id: string;
  title: string;
  /** Archivo subido (/api/ib-scout/videos/...) o link de YouTube, Vimeo, Drive o un .mp4. */
  src: string;
  note?: string;
  /** Copia en Google Drive: el HTML usa ese link en vez de meter el video adentro. */
  drive?: { id: string; url: string };
}

export type PlayerEditField = 'name' | 'club' | 'photoUrl' | 'age' | 'nationality' | 'height' | 'foot' | 'marketValue' | 'contractUntil' | 'joinedClub' | 'agent';

/** Los datos del jugador como se muestran: los de la ficha con las correcciones a mano encima. */
export const informePlayer = (informe: PlayerInforme): PlayerSheet['player'] => {
  const edits = Object.fromEntries(Object.entries(informe.playerEdits || {}).filter(([, value]) => value != null && value !== ''));
  return { ...informe.sheet.player, ...edits } as PlayerSheet['player'];
};

/** La ficha con las comparaciones contra la posición elegida a mano. Con una ficha nueva vuelven las suyas hasta recalcular. */
export const sheetOf = (informe: PlayerInforme): PlayerSheet => {
  const { sheet, compare } = informe;
  if (!compare || compare.forSheet !== sheet.generatedAt) return sheet;
  return {
    ...sheet,
    leagueComparisons: sheet.leagueComparisons.map((c) => compare.comparisons.find((own) => own.tournamentId === c.tournamentId && own.seasonId === c.seasonId) || c),
  };
};

/** Los cuatro recuadros de la sección Desglose del informe. */
export type BreakdownField = 'technical' | 'physical' | 'mental' | 'other';

export type SocialLevel = 'good' | 'watch' | 'risk';
/** Captura de un perfil: la imagen va adentro del informe (data URL). */
export interface SocialShot { id: string; src: string; wide?: boolean; network?: string; note?: string }
export interface PlayerSocial { shots?: SocialShot[]; level?: SocialLevel; verdict?: string }

/** Métricas de la placa (cada 90' y totales) y una conclusión más corta que la Observación. */
export interface PlayerCardSettings { bars?: string[]; data?: string[]; conclusion?: string }

export interface PlayerInforme {
  id: string;
  /** Su fila en la tabla bruta, si está: de ahí salen la reseña del neto y la bandera. */
  key?: string;
  sheet: PlayerSheet;
  /** Escudo del club actual (data URL), del catálogo del dashboard. */
  crest?: string;
  crestChecked?: boolean;
  heatmap?: string;
  heatmapTitle?: string;
  /** Métricas elegidas para cada bloque de la sección 03; si falta, van las de siempre. */
  tiles?: { defense?: string[]; ball?: string[] };
  /**
   * Datos del jugador corregidos a mano. Pisan a los de la ficha y se conservan cuando
   * la ficha se actualiza; si un campo se borra, vuelve el dato de la ficha.
   */
  playerEdits?: Partial<Record<PlayerEditField, string>>;
  /** Métricas de la sección Comparativa, en orden; si falta, las que trajo la ficha. */
  comparisonKeys?: string[];
  /** Métricas del gráfico de puntos; si falta, las primeras de la Comparativa. */
  dotKeys?: string[];
  /** Lo que dicen las etiquetas de la cabecera (si falta, el rol y la posición de la ficha). */
  roleLabel?: string;
  positionLabel?: string;
  /** Escudos de los clubes de su carrera, por nombre ('' = no está en el catálogo). */
  clubCrests?: Record<string, string>;
  videos?: InformeVideo[];
  /** Primer paneo del jugador: va debajo de sus datos, antes de las secciones. */
  overview?: string;
  /** Conclusión de las métricas en palabras simples: va debajo de Comparativa y Juego. */
  metricsNote?: string;
  /** Desglose del jugador por aspectos, antes del Feedback. */
  breakdown?: Partial<Record<BreakdownField, string>>;
  /** Lo que escribe el scout en el Feedback. */
  observation: string;
  /** Última sección: capturas de sus redes y cómo se maneja fuera de la cancha. */
  social?: PlayerSocial;
  /** Imagen vertical para mandar (JPG): lo que se eligió distinto de lo automático. */
  card?: PlayerCardSettings;
  /** Contra qué posición se lo compara, elegida a mano. `forSheet`: la ficha con la que se calculó. */
  compare?: { roleId: string; plural: string; forSheet: string; comparisons: SheetComparison[] };
  createdAt: string;
  /** Link propio del informe de este jugador solo (se publica aparte del informe del puesto). */
  published?: ScoutReport['published'];
}

/** 'comparison': sección Comparativa · 'tiles': bloques de Juego (defensivo y con la pelota). */
export type MetricPresetScope = 'comparison' | 'tiles' | 'neto' | 'compare';
export interface MetricPreset { id: string; name: string; keys: string[] }

export type FontRole = 'title' | 'subtitle' | 'number' | 'name' | 'label' | 'body';
/** Cómo se ve un tipo de texto de la landing (lo que falta toma el valor por defecto). */
export interface FontStyleSetting {
  family?: string;
  weight?: number;
  italic?: boolean;
  /** Tamaño en % del original (100 = sin cambios). */
  size?: number;
  /** Espaciado entre letras, en centésimas de em. */
  track?: number;
  upper?: boolean;
}
export type FontSettings = Partial<Record<FontRole, FontStyleSetting>>;

export interface ScoutReport {
  id: string;
  name: string;
  kind: ScoutReportKind;
  context: ScoutContext;
  bruto?: BrutoTable;
  /** Scouting neto: jugadores elegidos de la tabla bruta (por `key`), en orden, con su reseña. */
  neto?: NetoPick[];
  informes?: PlayerInforme[];
  /** Fuentes elegidas en el panel "Fuentes" de la barra de edición. */
  fonts?: FontSettings;
  /** Selecciones de métricas guardadas con nombre, para aplicarlas a cualquier jugador. */
  metricPresets?: Partial<Record<MetricPresetScope, MetricPreset[]>>;
  /** Columnas del bruto que muestran todas las tarjetas del neto, en orden. Si falta, las 3 primeras. */
  netoMetrics?: string[];
  /** Comparativa entre jugadores: métricas elegidas (si falta, todas las de la tabla) y jugadores sacados. */
  compareMetrics?: string[];
  compareHidden?: string[];
  /** Estilo de gráfico con el que abre la comparativa (el club igual puede cambiarlo). */
  compareStyle?: 'bars' | 'dots' | 'pizza' | 'duel';
  /** Cierre del informe: conclusión del analista y jugadores recomendados en orden. */
  /** picks: group 'alt' = alternativas analizadas; sin group = selección final. */
  conclusion?: { subtitle?: string; text: string; picks: ConclusionPick[] };
  /** Aviso al pie sobre los videos y los créditos de sus autores. */
  disclaimer?: { text?: string; credits?: string[] };
  /** Última publicación en el hub del dashboard (el link no cambia al volver a publicar). */
  published?: { hubId: string; token: string; url: string; at: string; driveHtmlId?: string; driveHtmlUrl?: string };
  players: ScoutReportPlayer[];
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = 'ib_scout_generator_v1';

export const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export function defaultContext(kind: ScoutReportKind): ScoutContext {
  const today = new Date();
  const month = today.toLocaleDateString('es-AR', { month: 'long' });
  return {
    reportDate: `${month.charAt(0).toUpperCase()}${month.slice(1)} ${today.getFullYear()}`,
    coverKicker: 'Perfil para',
    coverHeadline: 'Liga AUF Uruguay',
    focusKicker: 'En el foco',
    focusTitle: kind === 'individual' ? 'Nombre del jugador' : 'Lateral izquierdo',
    coverSummary: kind === 'individual'
      ? 'Informe de scouting **individual**'
      : 'Laterales izquierdos **SUB-27** para ojear basado en métricas',
    client: '',
    filtersTitle: 'Filtros',
    filtersSubtitle: '¿Qué es lo que estoy buscando?',
    filters: [
      { id: newId('f'), label: 'Posición/Rol', value: 'Lateral izquierdo' },
      { id: newId('f'), label: 'Edad', value: 'Sub-27', accent: true },
      { id: newId('f'), label: 'Minutos en cancha', value: "Mínimo 900'" },
      { id: newId('f'), label: 'Valor sugerido', value: 'Máximo 900k USD' },
    ],
    leagues: 'Argentina (1ª y 2ª) · Uruguay (1ª y 2ª)',
    nationalities: [
      { code: 'ar', name: 'Argentina' },
      { code: 'uy', name: 'Uruguay' },
    ],
    objective: 'El objetivo es encontrar un jugador que encaje en el **FÚTBOL URUGUAYO** priorizando nacionalidad para no ocupar cupo, precio y edad',
    requirements: ['Perfil zurdo natural', 'Recorrido para sostener los 90 minutos'],
    virtues: ['Profundidad y centro', 'Buen pie en salida', 'Duelos defensivos'],
  };
}

const isReport = (item: any): item is ScoutReport =>
  Boolean(item?.id) && typeof item.name === 'string' && Boolean(item.context) && Array.isArray(item.players);

/** Completa campos que no existían cuando se guardó el informe. */
const normalize = (item: ScoutReport): ScoutReport => ({
  ...item,
  context: { ...defaultContext(item.kind), ...item.context },
  players: item.players.map((player) => ({ ...defaultPlayer(player.name), ...player })),
});

const readLocal = (): ScoutReport[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter(isReport).map(normalize) : [];
  } catch {
    return [];
  }
};

/** En el HTML exportado el informe viene adentro del archivo y no hay servidor: todo es de solo lectura. */
const EMBEDDED: ScoutReport | undefined = typeof window !== 'undefined' ? (window as any).__IBSG_EXPORT__ : undefined;
export const isExportedView = Boolean(EMBEDDED);
/** HTML de un jugador solo: muestra únicamente su informe, sin el del puesto. */
export const exportedInformeId: string | undefined = typeof window !== 'undefined' ? (window as any).__IBSG_SOLO__ : undefined;

let reports: ScoutReport[] = EMBEDDED ? [normalize(EMBEDDED)] : readLocal();
let version = 0;
const listeners = new Set<() => void>();
/** Informes tocados en la app que todavía no se escribieron en su archivo. */
const dirty = new Set<string>();
/** Informes borrados en la app: no se vuelven a subir aunque sigan en el servidor un instante. */
const removed = new Set<string>();

/* ---------- Deshacer y rehacer ---------- */

/** `before` y `after` llevan solo lo que cambió; `head` y `tail` son los informes enteros, para juntar pasos seguidos. */
interface HistoryStep { id: string; label: string; before: ScoutReport; after: ScoutReport; at: number; head?: ScoutReport; tail?: ScoutReport }
const HISTORY_LIMIT = 200;
const HISTORY_KEY = 'ib_scout_historial';
let undoSteps: HistoryStep[] = [];
let redoSteps: HistoryStep[] = [];
// El historial sobrevive a recargar la página (no a cerrar la pestaña)
try {
  const saved = JSON.parse(sessionStorage.getItem(HISTORY_KEY) || 'null');
  if (Array.isArray(saved?.undo) && Array.isArray(saved?.redo)) { undoSteps = saved.undo; redoSteps = saved.redo; }
} catch {}

function saveHistory() {
  const slim = (steps: HistoryStep[]) => steps.map(({ head, tail, ...step }) => step);
  // Si no entra en el navegador, se guardan los pasos más nuevos
  for (let keep = HISTORY_LIMIT; keep >= 1; keep = Math.floor(keep / 2)) {
    try {
      sessionStorage.setItem(HISTORY_KEY, JSON.stringify({ undo: slim(undoSteps.slice(-keep)), redo: slim(redoSteps.slice(-keep)) }));
      return;
    } catch {}
  }
  try { sessionStorage.removeItem(HISTORY_KEY); } catch {}
}
/** No se deshacen: los pone la app, no quien edita. */
const UNTRACKED = new Set(['id', 'createdAt', 'updatedAt', 'published']);

const changedKeys = (a: object, b: object) => [...new Set([...Object.keys(a), ...Object.keys(b)])]
  .filter((key) => !UNTRACKED.has(key) && (a as any)[key] !== (b as any)[key]);

const pick = (source: object, keys: string[]) => Object.fromEntries(keys.filter((key) => (source as any)[key] !== undefined).map((key) => [key, (source as any)[key]]));

/** Arma un paso con lo justo: los campos que cambiaron y, de cada jugador, también solo lo que cambió. */
function makeStep(head: ScoutReport, tail: ScoutReport, at: number): HistoryStep {
  const keys = changedKeys(head, tail);
  const before: any = pick(head, keys);
  const after: any = pick(tail, keys);
  if (keys.includes('informes')) {
    const slim = (list: PlayerInforme[], other: PlayerInforme[]) => list.map((inf) => {
      const twin = other.find((item) => item.id === inf.id);
      return twin ? { id: inf.id, ...pick(inf, changedKeys(inf, twin)) } : inf;
    });
    before.informes = slim(head.informes || [], tail.informes || []);
    after.informes = slim(tail.informes || [], head.informes || []);
  }
  return { id: tail.id, label: describe(head, tail), before, after, at, head, tail };
}

function remember(next: ScoutReport[]) {
  let added = false;
  const at = Date.now();
  for (const after of next) {
    const before = reports.find((item) => item.id === after.id);
    if (!before || before === after || changedKeys(before, after).length === 0) continue;
    added = true;
    redoSteps = redoSteps.filter((step) => step.id !== after.id);
    const last = undoSteps[undoSteps.length - 1];
    // Los campos que guardan letra por letra, y lo que cambia de a varios en un solo gesto, son un solo paso
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
    if (last && last.id === after.id && last.head && last.tail === before && at - last.at < (typing ? 1000 : 40)) {
      undoSteps = [...undoSteps.slice(0, -1), makeStep(last.head, after, at)];
    } else {
      undoSteps = [...undoSteps, makeStep(before, after, at)].slice(-HISTORY_LIMIT);
    }
  }
  if (added) saveHistory();
}

/** Lleva de `from` a `to` solo los campos que cambiaron: lo que se haya guardado aparte no se pisa. */
function patch<T extends object>(current: T, from: T, to: T): T {
  const next: any = { ...current };
  for (const key of changedKeys(from, to)) {
    const value = (to as any)[key];
    if (value === undefined) delete next[key];
    else next[key] = value;
  }
  return next;
}

function patchReport(current: ScoutReport, from: ScoutReport, to: ScoutReport): ScoutReport {
  const next = patch(current, from, to);
  if (from.informes !== to.informes) {
    const list = current.informes || [];
    const inFrom = new Map((from.informes || []).map((inf) => [inf.id, inf]));
    const inTo = new Set((to.informes || []).map((inf) => inf.id));
    const merged = (to.informes || []).flatMap((inf) => {
      const now = list.find((item) => item.id === inf.id);
      const old = inFrom.get(inf.id);
      if (!old) return [now || inf];
      return now ? [patch(now, old, inf)] : [];
    });
    next.informes = [...merged, ...list.filter((inf) => !inTo.has(inf.id) && !inFrom.has(inf.id))];
  }
  return { ...next, updatedAt: now() };
}

const FIELD_NAMES: Record<string, string> = {
  context: 'consigna y portada', bruto: 'scouting bruto', neto: 'scouting neto', netoMetrics: 'métricas del neto', fonts: 'fuentes',
  metricPresets: 'presets', compareMetrics: 'comparativa', compareHidden: 'comparativa', compareStyle: 'comparativa', conclusion: 'conclusión',
  disclaimer: 'aviso', players: 'jugadores', name: 'nombre', kind: 'tipo de informe',
};
const INFORME_FIELD_NAMES: Record<string, string> = {
  overview: 'Primer paneo', metricsNote: 'Qué dicen las métricas', breakdown: 'Desglose', observation: 'Observación', videos: 'videos',
  comparisonKeys: 'métricas de la Comparativa', dotKeys: 'métricas del gráfico', playerEdits: 'datos del jugador', crest: 'escudo',
  clubCrests: 'escudos', social: 'Redes sociales', card: 'imagen JPG', compare: 'posición con la que se compara', sheet: 'ficha', roleLabel: 'rol', positionLabel: 'posición',
};

/** Qué se cambió, para decirlo en el aviso. */
function describe(before: ScoutReport, after: ScoutReport): string {
  const keys = changedKeys(before, after);
  if (keys.includes('informes')) {
    const list = after.informes || [];
    const gone = (before.informes || []).find((inf) => !list.some((item) => item.id === inf.id));
    if (gone) return `informe de ${gone.sheet.player.name}`;
    for (const inf of list) {
      const old = (before.informes || []).find((item) => item.id === inf.id);
      if (!old) return `informe de ${inf.sheet.player.name}`;
      const key = old === inf ? undefined : changedKeys(old, inf)[0];
      if (key) return `${INFORME_FIELD_NAMES[key] || 'cambio'} de ${inf.sheet.player.name}`;
    }
  }
  return FIELD_NAMES[keys[0]] || 'último cambio';
}

function travel(id: string, back: boolean): string | null {
  const steps = back ? undoSteps : redoSteps;
  const step = [...steps].reverse().find((item) => item.id === id);
  const current = reports.find((item) => item.id === id);
  if (!step || !current) return null;
  const rest = steps.filter((item) => item !== step);
  // "at: 0": lo que se edite después no se junta con un paso ya deshecho
  if (back) { undoSteps = rest; redoSteps = [...redoSteps, { ...step, at: 0 }]; } else { redoSteps = rest; undoSteps = [...undoSteps, { ...step, at: 0 }]; }
  const next = patchReport(current, back ? step.after : step.before, back ? step.before : step.after);
  commit(reports.map((item) => (item.id === id ? next : item)), false);
  schedulePush(id);
  saveHistory();
  return step.label;
}

/** Deshace el último cambio de ese informe y devuelve qué era (null: no hay nada para deshacer). */
export const undoScoutChange = (id: string) => travel(id, true);
export const redoScoutChange = (id: string) => travel(id, false);
export const canUndoScout = (id: string) => undoSteps.some((step) => step.id === id);
export const canRedoScout = (id: string) => redoSteps.some((step) => step.id === id);

/** `track`: se puede deshacer. Es falso en lo que trae o completa la app sola. */
function commit(next: ScoutReport[], track = true) {
  if (track && !isExportedView) remember(next);
  reports = next;
  version += 1;
  if (isExportedView) { listeners.forEach((listener) => listener()); return; }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((listener) => listener());
}

let pollTimer: ReturnType<typeof setInterval> | null = null;

export const subscribeScoutReports = (listener: () => void) => {
  listeners.add(listener);
  if (isExportedView) return () => { listeners.delete(listener); };
  void syncFromFiles();
  if (!pollTimer) {
    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') void syncFromFiles();
    }, 2500);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };
};
export const getScoutReportsVersion = () => version;
export const getScoutReports = () => reports;

// Los campos se escriben letra por letra: se guarda el archivo un rato después del último cambio
const pushTimers = new Map<string, ReturnType<typeof setTimeout>>();
function schedulePush(id: string) {
  if (isExportedView) return;
  dirty.add(id);
  const old = pushTimers.get(id);
  if (old) clearTimeout(old);
  pushTimers.set(id, setTimeout(() => {
    pushTimers.delete(id);
    void pushReport(id);
  }, 600));
}

/** Guarda ya lo que falte escribir del informe (antes de exportarlo). */
export async function flushScoutReport(id: string) {
  const timer = pushTimers.get(id);
  if (timer) { clearTimeout(timer); pushTimers.delete(id); }
  if (dirty.has(id) || timer) await pushReport(id);
}

async function pushReport(id: string) {
  const report = reports.find((item) => item.id === id);
  if (!report) return;
  try {
    const res = await fetch(`/api/ib-scout/reports/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
    });
    if (res.ok && !pushTimers.has(id)) dirty.delete(id);
  } catch (err) {
    console.warn('IBScoutGenerator: no se pudo guardar el archivo del informe.', err);
  }
}

let syncing = false;

/** Trae los archivos y se queda con la versión más nueva de cada informe. */
export async function syncFromFiles(): Promise<void> {
  if (syncing) return;
  syncing = true;
  try {
    const res = await fetch('/api/ib-scout/reports');
    if (!res.ok) return;
    const data = await res.json();
    const remote: ScoutReport[] = Array.isArray(data?.reports) ? data.reports.filter(isReport).map(normalize) : [];
    let changed = false;
    const next: ScoutReport[] = [];
    for (const item of remote) {
      if (removed.has(item.id)) continue;
      const local = reports.find((other) => other.id === item.id);
      if (local && (dirty.has(item.id) || Date.parse(local.updatedAt) >= Date.parse(item.updatedAt))) {
        next.push(local);
      } else {
        next.push(item);
        if (!local || JSON.stringify(local) !== JSON.stringify(item)) changed = true;
      }
    }
    // Lo que solo está en la app (creado sin servidor, o de antes) se escribe a su archivo
    for (const local of reports) {
      if (!remote.some((item) => item.id === local.id)) {
        next.push(local);
        void pushReport(local.id);
      }
    }
    // Conserva el orden de creación
    next.sort((x, y) => Date.parse(x.createdAt) - Date.parse(y.createdAt));
    if (changed || next.length !== reports.length) commit(next, false);
  } catch {
    // Sin servidor: sigue con la copia local
  } finally {
    syncing = false;
  }
}

const now = () => new Date().toISOString();

export function createScoutReport(data: { name: string; kind: ScoutReportKind }): ScoutReport {
  const created: ScoutReport = {
    id: newId('ibsg'),
    name: data.name.trim() || KIND_LABEL[data.kind],
    kind: data.kind,
    context: defaultContext(data.kind),
    players: [],
    createdAt: now(),
    updatedAt: now(),
  };
  commit([...reports, created]);
  schedulePush(created.id);
  return created;
}

export function updateScoutReport(id: string, data: Partial<Pick<ScoutReport, 'name' | 'kind'>>) {
  commit(reports.map((item) => (item.id === id ? { ...item, ...data, updatedAt: now() } : item)));
  schedulePush(id);
}

export function updateScoutContext(id: string, change: Partial<ScoutContext>) {
  commit(reports.map((item) => (item.id === id
    ? { ...item, context: { ...item.context, ...change }, updatedAt: now() }
    : item)));
  schedulePush(id);
}

function updatePlayers(id: string, change: (players: ScoutReportPlayer[]) => ScoutReportPlayer[]) {
  commit(reports.map((item) => (item.id === id ? { ...item, players: change(item.players), updatedAt: now() } : item)));
  schedulePush(id);
}

export function setScoutBruto(id: string, bruto: BrutoTable | undefined) {
  commit(reports.map((item) => (item.id === id ? { ...item, bruto, updatedAt: now() } : item)));
  schedulePush(id);
}

export function updateScoutFonts(id: string, change: (fonts: FontSettings) => FontSettings) {
  commit(reports.map((item) => (item.id === id ? { ...item, fonts: change(item.fonts || {}), updatedAt: now() } : item)));
  schedulePush(id);
}

export function updateScoutPresets(id: string, scope: MetricPresetScope, change: (list: MetricPreset[]) => MetricPreset[]) {
  commit(reports.map((item) => (item.id === id
    ? { ...item, metricPresets: { ...item.metricPresets, [scope]: change(item.metricPresets?.[scope] || []) }, updatedAt: now() }
    : item)));
  schedulePush(id);
}

export function updateScoutNetoMetrics(id: string, keys: string[] | undefined) {
  commit(reports.map((item) => (item.id === id ? { ...item, netoMetrics: keys, updatedAt: now() } : item)));
  schedulePush(id);
}

export function updateScoutCompare(id: string, change: Partial<Pick<ScoutReport, 'compareMetrics' | 'compareHidden' | 'compareStyle'>>) {
  commit(reports.map((item) => (item.id === id ? { ...item, ...change, updatedAt: now() } : item)));
  schedulePush(id);
}

export function updateScoutConclusion(id: string, conclusion: NonNullable<ScoutReport['conclusion']>) {
  commit(reports.map((item) => (item.id === id ? { ...item, conclusion, updatedAt: now() } : item)));
  schedulePush(id);
}

export function updateScoutDisclaimer(id: string, disclaimer: NonNullable<ScoutReport['disclaimer']>) {
  commit(reports.map((item) => (item.id === id ? { ...item, disclaimer, updatedAt: now() } : item)));
  schedulePush(id);
}

export function updateScoutPublished(id: string, published: NonNullable<ScoutReport['published']>) {
  commit(reports.map((item) => (item.id === id ? { ...item, published } : item)), false);
  schedulePush(id);
}

export function updateScoutNeto(id: string, change: (neto: NetoPick[]) => NetoPick[]) {
  commit(reports.map((item) => (item.id === id ? { ...item, neto: change(item.neto || []), updatedAt: now() } : item)));
  schedulePush(id);
}

/** `auto`: lo completa la app sola (por ejemplo, un escudo), así que no entra en deshacer. */
export function updateScoutInforme(id: string, informeId: string, change: Partial<PlayerInforme>, auto = false) {
  commit(reports.map((item) => (item.id === id
    ? { ...item, informes: (item.informes || []).map((inf) => (inf.id === informeId ? { ...inf, ...change } : inf)), updatedAt: now() }
    : item)), !auto);
  schedulePush(id);
}

const plainName = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Lee la ficha HTML que exporta el dashboard: los datos del jugador vienen adentro,
 * en <script id="sheet-data">. Devuelve null si el archivo no es una ficha.
 */
export function parseSheetHtml(html: string): PlayerSheet | null {
  const match = html.match(/<script[^>]*id=["'](?:player-)?sheet-data["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match) return null;
  try {
    const data = JSON.parse(match[1]);
    if (!data?.player?.name || typeof data.player.name !== 'string') return null;
    return data as PlayerSheet;
  } catch {
    return null;
  }
}

/**
 * Crea el informe de un jugador desde su ficha, o la actualiza si ya tiene informe
 * (se conservan mapa de calor, videos, métricas elegidas, etiquetas y feedback).
 */
export function upsertScoutInformeFromSheet(reportId: string, sheet: PlayerSheet): { id: string; updated: boolean } | null {
  const report = reports.find((item) => item.id === reportId);
  if (!report) return null;
  const name = plainName(sheet.player.name);
  const list = report.informes || [];
  const existing = list.find((inf) => plainName(inf.sheet.player.name) === name);
  if (existing) {
    // Si cambió de club, el escudo se vuelve a buscar
    const clubChanged = existing.sheet.player.club !== sheet.player.club;
    updateScoutInforme(reportId, existing.id, { sheet, ...(clubChanged ? { crest: undefined, crestChecked: false } : {}) });
    return { id: existing.id, updated: true };
  }
  const row = report.bruto?.rows.find((r) => plainName(r.name) === name)
    || report.bruto?.rows.find((r) => { const n = plainName(r.name); return n.includes(name) || name.includes(n); });
  const slug = name.replace(/ /g, '_').slice(0, 30) || 'jugador';
  let id = `inf_${slug}`;
  while (list.some((inf) => inf.id === id)) id = `inf_${slug}_${Math.random().toString(36).slice(2, 6)}`;
  const informe: PlayerInforme = {
    id,
    key: row?.key,
    sheet,
    heatmapTitle: 'Mapa de calor de la temporada',
    observation: '',
    createdAt: now(),
  };
  commit(reports.map((item) => (item.id === reportId ? { ...item, informes: [...list, informe], updatedAt: now() } : item)));
  schedulePush(reportId);
  return { id, updated: false };
}

export function removeScoutInforme(id: string, informeId: string) {
  commit(reports.map((item) => (item.id === id ? { ...item, informes: (item.informes || []).filter((inf) => inf.id !== informeId), updatedAt: now() } : item)));
  schedulePush(id);
}

export function updateScoutBruto(id: string, change: (bruto: BrutoTable) => BrutoTable) {
  const report = reports.find((item) => item.id === id);
  if (report?.bruto) setScoutBruto(id, change(report.bruto));
}

export function addScoutPlayer(reportId: string, name: string): ScoutReportPlayer {
  const player = defaultPlayer(name);
  updatePlayers(reportId, (players) => [...players, player]);
  return player;
}

export function updateScoutPlayer(reportId: string, playerId: string, change: Partial<ScoutReportPlayer>) {
  updatePlayers(reportId, (players) => players.map((player) => (player.id === playerId ? { ...player, ...change } : player)));
}

export function removeScoutPlayer(reportId: string, playerId: string) {
  updatePlayers(reportId, (players) => players.filter((player) => player.id !== playerId));
}

export function moveScoutPlayer(reportId: string, playerId: string, delta: number) {
  updatePlayers(reportId, (players) => {
    const index = players.findIndex((player) => player.id === playerId);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= players.length) return players;
    const next = [...players];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
}

export function deleteScoutReport(id: string) {
  removed.add(id);
  dirty.delete(id);
  commit(reports.filter((item) => item.id !== id));
  void fetch(`/api/ib-scout/reports/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
}

/**
 * Vuelve a cargar un informe sacado de un HTML descargado.
 * "replace" pisa el que tiene el mismo id; "copy" lo suma como uno nuevo.
 */
export function restoreScoutReport(source: ScoutReport, mode: 'replace' | 'copy'): ScoutReport {
  const restored: ScoutReport = normalize({
    ...source,
    ...(mode === 'copy' ? { id: newId('ibsg'), name: `${source.name} (restaurado)`, createdAt: now() } : {}),
    updatedAt: now(),
  });
  removed.delete(restored.id);
  commit([...reports.filter((item) => item.id !== restored.id), restored]);
  schedulePush(restored.id);
  return restored;
}

export function duplicateScoutReport(id: string): ScoutReport | null {
  const source = reports.find((item) => item.id === id);
  if (!source) return null;
  const copy: ScoutReport = {
    ...structuredClone(source),
    id: newId('ibsg'),
    name: `${source.name} (copia)`,
    createdAt: now(),
    updatedAt: now(),
  };
  commit([...reports, copy]);
  schedulePush(copy.id);
  return copy;
}

/** "texto con **negrita**" → partes para pintar. */
export function splitBold(text: string): { text: string; bold: boolean }[] {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part) => (
    part.startsWith('**') && part.endsWith('**')
      ? { text: part.slice(2, -2), bold: true }
      : { text: part, bold: false }
  ));
}
