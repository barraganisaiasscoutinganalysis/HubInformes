import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Ban, Bookmark, Check, FileUp, ImageUp, Plus, Search, Shield, Trophy, X, Link as LinkIcon, RotateCcw, SlidersHorizontal, Trash2, Upload, UploadCloud, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { BreakdownField, InformeVideo, MetricPresetScope, PlayerEditField, PlayerInforme, PlayerSheet, ScoutReport, SheetComparison, SheetComparisonMetric, SheetMetricStat } from '../utils/scoutGenerator';
import { exportedInformeId, informePlayer, parseSheetHtml, sheetOf, removeScoutInforme, updateScoutInforme, updateScoutNeto, updateScoutPresets, upsertScoutInformeFromSheet } from '../utils/scoutGenerator';
import { getCountryCode } from '../utils/countryFlags';
import { isLocalVideo, uploadVideoToDrive, useDrive } from '../utils/drive';
import { crestPreviewUrl, findClubCrest, searchCrests, toDataUrl } from '../utils/dashCrests';
import type { CrestOption } from '../utils/dashCrests';
import { resizeImageFile } from '../utils/scoutGeneratorExport';
import { leagueFlag } from '../utils/leagueFlag';
import { LeagueLabel } from './PlayerBits';
import { Editable, useEditMode } from './Editable';
import { SectionHead } from './SectionHead';
import { MetricHelp } from './MetricHelp';
import { DotPlots, MAX_DOT_METRICS } from './DotPlots';
import { ComparePicker } from './ComparePicker';
import { SocialSection, hasSocial } from './Social';

/* ---------- Formato ---------- */

const tier = (percentile: number | null | undefined) =>
  percentile == null ? 'none' : percentile >= 80 ? 'elite' : percentile >= 60 ? 'good' : percentile >= 40 ? 'average' : 'low';

/** Nombres en castellano (los mismos del dashboard; algunos ajustados para la landing). */
const LABELS: Record<string, string> = {
  appearances: 'Partidos jugados',
  minutesPlayed: 'Minutos jugados',
  saves: 'Paradas',
  goalsPrevented: 'Goles evitados',
  cleanSheet: 'Vallas invictas',
  goalsConceded: 'Goles recibidos',
  savedShotsFromInsideTheBox: 'Paradas dentro del área',
  accurateLongBalls: 'Pases largos precisos',
  accuratePassesPercentage: '% Pases precisos',
  rating: 'Rating',
  tackles: 'Entradas',
  interceptions: 'Intercepciones',
  clearances: 'Despejes',
  aerialDuelsWon: 'Duelos aéreos ganados',
  groundDuelsWon: 'Duelos terrestres ganados',
  accuratePasses: 'Pases precisos',
  dribbledPast: 'Veces regateado',
  keyPasses: 'Pases clave',
  bigChancesCreated: 'Ocasiones claras creadas',
  expectedAssists: 'Asistencias esperadas (xA)',
  assists: 'Asistencias',
  successfulDribbles: 'Regates exitosos',
  goals: 'Goles',
  expectedGoals: 'Goles esperados (xG)',
  totalShots: 'Remates',
  shotsOnTarget: 'Remates al arco',
  bigChancesMissed: 'Ocasiones claras falladas',
  attackingActions: 'Acciones de ataque exitosas',
  shotsFromInsideTheBox: 'Remates dentro del área',
  goalConversionPercentage: '% Conversión de goles',
  penaltyGoals: 'Goles de penal',
  penaltiesTaken: 'Penales pateados',
  wasFouled: 'Faltas recibidas',
  offsides: 'Fuera de juego',
  accurateCrosses: 'Centros precisos',
  totalCross: 'Centros totales',
  accurateCrossesPercentage: '% Centros precisos',
  accurateFinalThirdPasses: 'Pases precisos al último tercio',
  accurateOppositionHalfPasses: 'Pases precisos en campo rival',
  totalOppositionHalfPasses: 'Pases en campo rival',
  totalPasses: 'Pases totales',
  totalLongBalls: 'Pases largos totales',
  accurateLongBallsPercentage: '% Pases largos precisos',
  accurateChippedPasses: 'Pases picados precisos',
  totalAttemptAssist: 'Pases a remate',
  passToAssist: 'Pases previos a asistencia',
  touches: 'Toques',
  ballRecovery: 'Balones recuperados',
  tacklesWon: 'Entradas ganadas',
  tacklesWonPercentage: '% Entradas ganadas',
  // blockedShots cambia de significado según la liga: ver blocksAreDefensive
  blockedShots: 'Tiros bloqueados',
  ownBlockedShots: 'Remates propios bloqueados',
  outfielderBlocks: 'Remates rivales bloqueados',
  errorLeadToShot: 'Errores que terminan en remate',
  ownGoals: 'Goles en contra',
  successfulDribblesPercentage: '% Regates exitosos',
  totalContest: 'Regates intentados',
  totalDuels: 'Duelos disputados',
  groundDuels: 'Duelos terrestres disputados',
  aerialDuels: 'Duelos aéreos disputados',
  totalDuelsWon: 'Duelos ganados',
  totalDuelsWonPercentage: '% Duelos ganados',
  groundDuelsWonPercentage: '% Duelos terrestres ganados',
  aerialDuelsWonPercentage: '% Duelos aéreos ganados',
  duelLost: 'Duelos perdidos',
  aerialLost: 'Duelos aéreos perdidos',
  possessionLost: 'Pérdidas de balón',
  dispossessed: 'Veces desposeído',
  fouls: 'Faltas cometidas',
  yellowCards: 'Amarillas',
  redCards: 'Rojas',
  progressiveBallCarriesCount: 'Conducciones progresivas',
  ballCarriesCount: 'Conducciones',
  totalProgressiveBallCarriesDistance: 'Metros en conducciones progresivas',
  totalBallCarriesDistance: 'Metros conduciendo',
  totalProgression: 'Avance con la pelota (m)',
  kilometersCovered: 'Kilómetros recorridos',
  numberOfSprints: 'Sprints',
};

/** Si una métrica no tiene nombre, al menos que no se vea la clave en inglés pegada. */
export const labelOf = (key: string) => LABELS[key] || key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/Percentage$/i, '%');

export const POSITION_PLURAL: Record<string, string> = { G: 'Arqueros', D: 'Defensores', M: 'Mediocampistas', F: 'Delanteros' };
/** Con quiénes se compara: el grupo elegido a mano o el de Sofascore. */
export const pluralOf = (comparison?: SheetComparison) => comparison?.group || POSITION_PLURAL[comparison?.position || ''] || 'Jugadores';

/** La comparación completa (todas las métricas), si la ficha la trae; si no, las que eligió la ficha. */
export const allMetricsOf = (comparison?: SheetComparison) => comparison?.allMetrics?.length ? comparison.allMetrics : comparison?.metrics || [];

export const isPct = (key: string) => /Percentage$/.test(key);
const num = (value: number, digits: number) => value.toLocaleString('es-AR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function fmt(value: number | null | undefined, key: string, per90: boolean) {
  if (value == null || Number.isNaN(value)) return '—';
  if (isPct(key)) return `${value.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`;
  if (key === 'rating') return num(value, 2);
  return per90 ? num(value, 2) : Math.round(value).toLocaleString('es-AR');
}

/** "€ 800.0 K" → "€800 mil", "€ 1.5 M" → "€1,5 M" */
export function prettyValue(raw?: string) {
  const match = raw?.match(/([€$£])\s*([\d.,]+)\s*([KkMm])/);
  if (!match) return raw?.trim() || '';
  const amount = Number(match[2].replace(',', '.'));
  return match[3].toUpperCase() === 'K' ? `${match[1]}${Math.round(amount)} mil` : `${match[1]}${num(amount, amount % 1 ? 1 : 0)} M`;
}

const shortDate = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${Number(d)}/${Number(m)}`;
};

/* ---------- Datos ---------- */

export type Stats = PlayerSheet['sofascoreStats'][number];

/** La competencia principal: la que tiene comparación con su liga; si no, la de más minutos. */
export function mainStats(sheet: PlayerSheet): Stats | undefined {
  const found = sheet.leagueComparisons.find((c) => c.playerFound);
  if (found) {
    const match = sheet.sofascoreStats.find((s) => s.tournamentId === found.tournamentId && s.seasonId === found.seasonId)
      || sheet.sofascoreStats.find((s) => s.tournamentId === found.tournamentId);
    if (match) return match;
  }
  return [...sheet.sofascoreStats].sort((a, b) => (b.statistics.minutesPlayed || 0) - (a.statistics.minutesPlayed || 0))[0];
}

/**
 * En las ligas con datos completos, blockedShots son los remates PROPIOS que bloqueó un rival
 * (al arco + desviados + bloqueados = remates) y los que bloqueó el jugador vienen en outfielderBlocks.
 * En las que traen pocos datos (Uruguay, ascenso, reservas) no hay desviados y blockedShots ya es el defensivo.
 */
export const blocksAreDefensive = (stats?: Stats) => stats?.statistics.shotsOffTarget == null;

/** La comparación de esa misma temporada: la de otro año no sirve, los percentiles serían de otros números. */
export const comparisonFor = (sheet: PlayerSheet, stats?: Stats) =>
  stats ? sheet.leagueComparisons.find((c) => c.playerFound && c.tournamentId === stats.tournamentId && c.seasonId === stats.seasonId) : undefined;

export const competitionLabel = (stats: Stats) => `${stats.competition} ${stats.season.match(/\d{4}/)?.[0] || ''}`.trim();

/* ---------- Bloques ---------- */

/** "DEFENSOR" → "Defensor" (textos guardados todo en mayúsculas). */
export const niceCase = (text?: string | null) => (text && text === text.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{2}/.test(text) ? text.charAt(0) + text.slice(1).toLowerCase() : text || '');


/** Nombres de Transfermarkt (en inglés) → español. */
const INJURY_ES: Record<string, string> = {
  'muscular problems': 'Problemas musculares', 'muscle injury': 'Lesión muscular', strain: 'Distensión muscular',
  'torn muscle fibre': 'Desgarro muscular', 'torn muscle fiber': 'Desgarro muscular', 'muscle fatigue': 'Fatiga muscular',
  'hamstring injury': 'Lesión en el isquiotibial', 'thigh problems': 'Molestias en el muslo', 'thigh muscle strain': 'Distensión en el muslo',
  'groin injury': 'Lesión en la ingle', 'groin strain': 'Distensión en la ingle', 'adductor problems': 'Molestias en el aductor',
  'calf injury': 'Lesión en el gemelo', 'calf problems': 'Molestias en el gemelo', 'knee injury': 'Lesión de rodilla',
  'knee problems': 'Molestias en la rodilla', 'ankle injury': 'Lesión de tobillo', 'ankle problems': 'Molestias en el tobillo',
  'sprained ankle': 'Esguince de tobillo', 'foot injury': 'Lesión en el pie', 'back injury': 'Lesión en la espalda',
  'back problems': 'Molestias en la espalda', 'shoulder injury': 'Lesión en el hombro', 'hip problems': 'Molestias en la cadera',
  'cruciate ligament tear': 'Rotura de ligamento cruzado', 'cruciate ligament injury': 'Lesión de ligamento cruzado',
  'meniscus injury': 'Lesión de menisco', 'torn ligament': 'Rotura de ligamentos', 'ligament injury': 'Lesión de ligamentos',
  'fracture': 'Fractura', 'broken foot': 'Fractura en el pie', 'concussion': 'Conmoción cerebral', bruise: 'Contusión',
  knock: 'Golpe', 'dead leg': 'Golpe en el muslo', illness: 'Enfermedad', flu: 'Gripe', cold: 'Resfrío', 'covid-19': 'COVID-19',
  'corona virus': 'COVID-19', 'unknown injury': 'Lesión sin especificar', injury: 'Lesión', surgery: 'Operación',
};
const injuryName = (raw?: string) => {
  if (!raw) return 'Lesión';
  const es = INJURY_ES[raw.trim().toLowerCase()];
  return es || raw.charAt(0).toUpperCase() + raw.slice(1);
};

function InjuryItem({ injury }: { injury: PlayerSheet['injuries'][number] }) {
  const from = injury.startDate ?? injury.from;
  const until = injury.endDate ?? injury.until;
  const days = injury.daysOut ?? injury.days;
  const games = injury.gamesMissed ?? injury.games;
  const detail = [
    [from, until].filter(Boolean).join(' → '),
    days ? `${days} ${days === 1 ? 'día' : 'días'}` : '',
    games ? `${games} ${games === 1 ? 'partido' : 'partidos'} afuera` : '',
  ].filter(Boolean).join(' · ');
  return (
    <li>
      <div className="inf-injury-main">
        <b>{injuryName(injury.injuryType ?? injury.type)}</b>
        {(injury.club || injury.season) && <small>{[injury.club, injury.season].filter(Boolean).join(' · ')}</small>}
      </div>
      <span>{detail}</span>
    </li>
  );
}

/** "Argentina, Italia" → cada país con su bandera. */
export const splitNationalities = (text?: string) => (text || '').split(/\s*(?:,|\/|\||;|\s+y\s+|\s+-\s+)\s*/i).map((n) => n.trim()).filter(Boolean);

function Nationalities({ text }: { text: string }) {
  const list = splitNationalities(text);
  return (
    <span className="inf-nats">
      {list.map((name) => {
        const code = getCountryCode(name);
        return <span key={name} className="inf-nat">{code !== 'un' && <span className={`fi fi-${code}`} />}{name}</span>;
      })}
    </span>
  );
}

function DataItem({ label, children, edited }: { label: string; children: React.ReactNode; edited?: boolean }) {
  return (
    <div className={`inf-data-item${edited ? ' is-edited' : ''}`} title={edited ? 'Cambiado a mano. Borralo para volver al dato de la ficha.' : undefined}>
      <span>{label}</span>
      <b>{children}</b>
    </div>
  );
}

function Heatmap({ report, informe }: { report: ScoutReport; informe: PlayerInforme }) {
  const edit = useEditMode();
  const upload = async (file?: File) => {
    if (!file) return;
    try {
      updateScoutInforme(report.id, informe.id, { heatmap: await resizeImageFile(file, 1400) });
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo cargar la imagen.');
    }
  };
  if (!informe.heatmap && !edit) return null;
  return (
    <figure className="inf-heat">
      <Editable
        as="figcaption"
        value={informe.heatmapTitle ?? 'Mapa de calor de la temporada'}
        placeholder="Título del mapa"
        onChange={(heatmapTitle) => updateScoutInforme(report.id, informe.id, { heatmapTitle })}
      />
      {informe.heatmap ? <img src={informe.heatmap} alt="Mapa de calor" /> : <div className="inf-heat-empty">Sin mapa de calor</div>}
      {edit && (
        <label className="ed-chip inf-heat-upload">
          <ImageUp /><span>{informe.heatmap ? 'Cambiar imagen' : 'Subir imagen'}</span>
          <input type="file" accept="image/*" hidden onChange={(e) => void upload(e.target.files?.[0])} />
        </label>
      )}
    </figure>
  );
}

const ratingTier = (rating?: number | null) =>
  rating == null ? 'none' : rating >= 7.5 ? 'elite' : rating >= 7 ? 'good' : rating >= 6.5 ? 'average' : 'low';
const RATING_COLORS: Record<string, string> = { elite: '#2fd38a', good: '#a6d84a', average: '#f5b443', low: '#ff6b5e', none: '#6f7d93' };

/** Escudo chico; si no está en el catálogo, las iniciales. */
/** En modo edición, tocar un escudo abre el buscador para cambiarlo a mano. */
const CrestEditContext = React.createContext<((name: string) => void) | null>(null);

function CrestImage({ src, name }: { src?: string; name?: string | null }) {
  if (src) return <img className="inf-crest" src={src} alt="" />;
  const initials = (name || '?').split(/\s+/).filter((w) => /^[A-ZÁÉÍÓÚÑ0-9]/i.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return <span className="inf-crest is-empty" aria-hidden>{initials || '?'}</span>;
}

function ClubCrest({ src, name }: { src?: string; name?: string | null }) {
  const editCrest = React.useContext(CrestEditContext);
  const img = <CrestImage src={src} name={name} />;
  if (!editCrest || !name) return img;
  return (
    <button type="button" className="inf-crest-edit" title={`Cambiar el escudo de ${name}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); editCrest(name); }}>
      {img}
    </button>
  );
}

const COUNTRY_NAMES: Record<string, string> = {
  argentina: 'Argentina', uruguay: 'Uruguay', brazil: 'Brasil', paraguay: 'Paraguay', chile: 'Chile', colombia: 'Colombia',
  ecuador: 'Ecuador', peru: 'Perú', bolivia: 'Bolivia', venezuela: 'Venezuela', mexico: 'México', spain: 'España',
  italy: 'Italia', portugal: 'Portugal', england: 'Inglaterra', france: 'Francia', germany: 'Alemania', 'united-states': 'Estados Unidos',
};
const countryName = (slug: string) => COUNTRY_NAMES[slug] || slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/** Buscador de escudos: catálogo del dashboard, subir una imagen o dejarlo sin escudo. */
function CrestPicker({ club, current, preferred, onPick, onClose }: {
  club: string;
  current?: string;
  preferred: string[];
  onPick: (crest: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState(club.replace(/\s+(u-?\d{2}|sub-?\d{2}|ii|reserves?)$/i, ''));
  const [results, setResults] = useState<CrestOption[] | null>(null);
  const [saving, setSaving] = useState(false);
  const file = React.useRef<HTMLInputElement>(null);
  useEffect(() => {
    let alive = true;
    setResults(null);
    const timer = setTimeout(() => { void searchCrests(query, preferred).then((list) => { if (alive) setResults(list); }); }, 220);
    return () => { alive = false; clearTimeout(timer); };
  }, [query]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const choose = async (option: CrestOption) => {
    setSaving(true);
    const data = await toDataUrl(option.url);
    setSaving(false);
    if (!data) { toast.error('No se pudo bajar ese escudo. Revisá la conexión a internet o subí la imagen.'); return; }
    onPick(data);
  };
  const upload = async (f?: File) => {
    if (!f) return;
    try { onPick(await resizeImageFile(f, 160)); } catch (err: any) { toast.error(err?.message || 'No se pudo leer la imagen.'); }
  };
  return (
    <div className="inf-crestpick-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="inf-crestpick" role="dialog" aria-label={`Escudo de ${club}`}>
        <div className="inf-crestpick-head">
          <CrestImage src={current} name={club} />
          <div>
            <span>Escudo de</span>
            <b>{club}</b>
          </div>
          <button type="button" className="inf-crestpick-close" aria-label="Cerrar" onClick={onClose}><X /></button>
        </div>
        <label className="inf-crestpick-search">
          <Search />
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscá el club (ej. Defensa y Justicia)" />
        </label>
        <div className={`inf-crestpick-grid${saving ? ' is-busy' : ''}`}>
          {results === null && <p className="inf-crestpick-msg">Buscando…</p>}
          {results?.length === 0 && <p className="inf-crestpick-msg">No encontré escudos con ese nombre. Probá con otra palabra o subí la imagen.</p>}
          {results?.map((option) => (
            <button key={option.url} type="button" onClick={() => void choose(option)} title={`${option.name} · ${countryName(option.country)}`}>
              <img src={crestPreviewUrl(option.url)} alt="" />
              <b>{option.name}</b>
              <span>{countryName(option.country)}</span>
            </button>
          ))}
        </div>
        <div className="inf-crestpick-foot">
          <button type="button" className="ed-chip" onClick={() => file.current?.click()}><ImageUp /><span>Subir imagen</span></button>
          <button type="button" className="ed-chip" onClick={() => onPick('')}><Ban /><span>Sin escudo</span></button>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      </div>
    </div>
  );
}

/** Tarjeta de métrica: valor, percentil y barra. La usan la comparativa y los bloques de juego. */
function Tile({ metric, name, lowerIsBetter, label, percentile, value, unit, foot, badge, extra }: {
  /** Clave y nombre de la métrica: de ahí sale la explicación que aparece al pasar el mouse. */
  metric: string;
  name: string;
  lowerIsBetter?: boolean;
  label: React.ReactNode;
  percentile?: number | null;
  value: string;
  unit?: string;
  foot?: React.ReactNode;
  badge?: React.ReactNode;
  extra?: React.ReactNode;
}) {
  return (
    <MetricHelp
      as="div"
      className="inf-tile"
      data-tier={tier(percentile)}
      metric={metric}
      name={name}
      lowerIsBetter={lowerIsBetter}
      note={percentile == null ? undefined : percentile >= 100 ? 'P100: es el mejor de su puesto en la liga.' : `P${percentile}: le va mejor que al ${percentile}% de los jugadores de su puesto en la liga.`}
    >
      <div className="inf-tile-top">
        <span className="inf-tile-label">{label}</span>
        {percentile != null && <span className="inf-tile-rank">P{percentile}</span>}
      </div>
      <div className="inf-tile-value"><b>{value}</b>{unit && <small>{unit}</small>}</div>
      <div className={`inf-tile-meter${percentile == null ? ' is-empty' : ''}`}><i style={{ width: `${percentile ?? 0}%` }} /></div>
      {(foot || badge) && (
        <div className="inf-tile-foot">
          <span>{foot}</span>
          {badge && <span className="inf-tile-acc">{badge}</span>}
        </div>
      )}
      {extra}
    </MetricHelp>
  );
}

function RatingChart({ sheet }: { sheet: PlayerSheet }) {
  const [width, setWidth] = useState(0);
  const names = new Map(sheet.sofascoreStats.map((s) => [s.tournamentId, s.competition]));
  const data = sheet.sofascoreRatings.filter((r) => r.rating > 0).map((r) => ({ ...r, label: shortDate(r.date), competition: names.get(r.tournamentId) || '' }));
  if (data.length === 0) return null;
  const average = data.reduce((sum, r) => sum + r.rating, 0) / data.length;
  const best = data.reduce((top, r) => (r.rating > top.rating ? r : top), data[0]);
  const good = data.filter((r) => r.rating >= 7).length;
  // Cambio de competencia: una línea vertical donde empieza la nueva
  const starts = data.flatMap((r, i) => (i > 0 && r.tournamentId !== data[i - 1].tournamentId ? [i] : []));
  // El nombre va solo si entra hasta el cambio siguiente; si no, se encimarían
  const step = data.length > 1 ? Math.max(0, width - 54) / (data.length - 1) : 0;
  const switches = starts.map((at, i) => ({ ...data[at], fits: ((starts[i + 1] ?? data.length - 1) - at) * step > data[at].competition.length * 6.4 + 12 }));

  return (
    <div className="inf-card inf-rating">
      <div className="inf-card-head">
        <h3>Rating partido a partido</h3>
        <span className="inf-card-kicker">{data.length} partidos</span>
      </div>
      <div className="inf-kpis">
        <div data-tier={ratingTier(average)}><span>Promedio</span><b>{num(average, 2)}</b></div>
        <div data-tier={ratingTier(best.rating)}><span>Mejor partido</span><b>{num(best.rating, 1)}</b><small>{best.label}{best.competition ? ` · ${best.competition}` : ''}</small></div>
        <div><span>Partidos con 7 o más</span><b>{good}<em>/{data.length}</em></b><small>{Math.round((good / data.length) * 100)}% de sus partidos</small></div>
      </div>
      <div className="inf-chart">
        <ResponsiveContainer width="100%" height={300} onResize={setWidth}>
          <ComposedChart data={data} margin={{ top: 20, right: 12, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id="inf-rating-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f9bd40" stopOpacity={0.28} />
                <stop offset="100%" stopColor="#f9bd40" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1d2622" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: '#8a968f', fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#27322d' }} interval="preserveStartEnd" minTickGap={24} />
            <YAxis domain={[5, 9]} ticks={[5, 6, 7, 8, 9]} tick={{ fill: '#8a968f', fontSize: 12 }} tickLine={false} axisLine={false} />
            <ReferenceLine y={average} stroke="#f9bd40" strokeDasharray="4 4" strokeOpacity={0.7} />
            {switches.map((r) => (
              <ReferenceLine key={r.date} x={r.label} stroke="#3a4640" strokeDasharray="2 4" label={r.fits ? { value: r.competition, position: 'insideTopLeft', fill: '#8a968f', fontSize: 11 } : undefined} />
            ))}
            <Tooltip
              cursor={{ stroke: '#3a4640' }}
              contentStyle={{ background: '#101512', border: '1px solid #27322d', borderRadius: 10, color: '#f2f5f3' }}
              labelStyle={{ color: '#8a968f' }}
              formatter={(value: any, _name, item: any) => [num(Number(value), 1), item?.payload?.competition || 'Rating']}
            />
            <Area type="monotone" dataKey="rating" stroke="none" fill="url(#inf-rating-fill)" baseValue={5} isAnimationActive={false} tooltipType="none" />
            <Line
              type="monotone"
              dataKey="rating"
              stroke="#f9bd40"
              strokeOpacity={0.55}
              strokeWidth={2}
              isAnimationActive={false}
              dot={(props: any) => <circle key={props.index} cx={props.cx} cy={props.cy} r={5} fill={RATING_COLORS[ratingTier(props.payload.rating)]} stroke="#0a0e0c" strokeWidth={2} />}
              activeDot={{ r: 7, stroke: '#0a0e0c', strokeWidth: 2 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="inf-legend">
        <span><i style={{ background: RATING_COLORS.elite }} />7,5 o más</span>
        <span><i style={{ background: RATING_COLORS.good }} />7–7,4</span>
        <span><i style={{ background: RATING_COLORS.average }} />6,5–6,9</span>
        <span><i style={{ background: RATING_COLORS.low }} />Menos de 6,5</span>
        <span><i className="is-line" />Promedio</span>
        {switches.some((r) => !r.fits) && <span>Línea vertical: cambia de torneo (el nombre aparece al tocar cada punto)</span>}
      </div>
    </div>
  );
}

function CompetitionCards({ sheet, crestOf }: { sheet: PlayerSheet; crestOf: (name?: string | null) => string | undefined }) {
  const list = sheet.sofascoreStats.filter((s) => (s.statistics.minutesPlayed || 0) > 0);
  const maxMinutes = Math.max(...list.map((s) => s.statistics.minutesPlayed || 0), 1);
  return (
    <div className="inf-comps">
      {list.map((s) => {
        const st = s.statistics;
        const minutes = st.minutesPlayed || 0;
        return (
          <div key={`${s.tournamentId}-${s.seasonId}`} className="inf-comp" data-tier={ratingTier(st.rating || null)}>
            <div className="inf-comp-head">
              <ClubCrest src={crestOf(s.team || s.competition)} name={s.team || s.competition} />
              <div className="inf-comp-title">
                <b>{s.competition}</b>
                <span>{[s.season, s.team].filter(Boolean).join(' · ')}</span>
              </div>
              <div className="inf-comp-rating"><b>{fmt(st.rating || null, 'rating', false)}</b><span>Rating</span></div>
            </div>
            <div className="inf-comp-nums">
              <div><b>{st.appearances ?? '—'}</b><span>PJ</span></div>
              <div><b>{st.matchesStarted ?? '—'}</b><span>Titular</span></div>
              <div><b>{fmt(minutes, 'minutes', false)}</b><span>Min</span></div>
              <div><b>{st.goals ?? 0}</b><span>Goles</span></div>
              <div><b>{st.assists ?? 0}</b><span>Asist.</span></div>
            </div>
            <div className="inf-comp-meter"><i style={{ width: `${(minutes / maxMinutes) * 100}%` }} /></div>
            <span className="inf-comp-foot">
              {st.appearances ? `${Math.round(minutes / st.appearances)}' por partido` : 'Minutos jugados'}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Qué significa la P de las tarjetas, con la escala de colores. */
function PercentileGuide({ group, minMinutes }: { group: string; minMinutes?: number }) {
  return (
    <div className="inf-pguide">
      <div className="inf-pguide-text">
        <b>¿Qué es el percentil?</b>
        <p>
          La <strong>P</strong> compara al jugador con los {group} de su liga{minMinutes ? ` que jugaron ${minMinutes.toLocaleString('es-AR')} minutos o más` : ''}.
          Va de 0 a 100 y dice a qué porcentaje de ellos supera: <strong>P70</strong> significa que está por encima del 70%.
          <strong> P100</strong> es el mejor de la liga en esa estadística. Se mide cada 90 minutos, así no gana el que jugó más partidos.
          En las que dicen «menos es mejor» (como veces regateado), tener un número bajo sube el percentil.
        </p>
      </div>
      <ul className="inf-pguide-scale">
        <li data-tier="elite"><i />80–100 · Élite</li>
        <li data-tier="good"><i />60–79 · Bueno</li>
        <li data-tier="average"><i />40–59 · Promedio</li>
        <li data-tier="low"><i />0–39 · Bajo</li>
      </ul>
    </div>
  );
}

/** Mismo reparto que el dashboard, para ordenar el selector de la Comparativa. */
const COMPARISON_GROUPS: { group: string; keys: string[] }[] = [
  { group: 'Partidos', keys: ['rating', 'appearances', 'minutesPlayed'] },
  { group: 'Defensa', keys: ['tackles', 'tacklesWon', 'tacklesWonPercentage', 'interceptions', 'ballRecovery', 'clearances', 'blockedShots', 'dribbledPast', 'errorLeadToShot', 'ownGoals', 'saves', 'goalsPrevented', 'cleanSheet', 'goalsConceded', 'savedShotsFromInsideTheBox'] },
  { group: 'Duelos', keys: ['totalDuels', 'totalDuelsWon', 'totalDuelsWonPercentage', 'duelLost', 'groundDuels', 'groundDuelsWon', 'groundDuelsWonPercentage', 'aerialDuels', 'aerialDuelsWon', 'aerialDuelsWonPercentage', 'aerialLost'] },
  { group: 'Pases', keys: ['accuratePasses', 'accuratePassesPercentage', 'totalPasses', 'accurateFinalThirdPasses', 'accurateOppositionHalfPasses', 'totalOppositionHalfPasses', 'accurateLongBalls', 'totalLongBalls', 'accurateLongBallsPercentage', 'accurateChippedPasses', 'accurateCrosses', 'totalCross', 'accurateCrossesPercentage', 'keyPasses', 'bigChancesCreated', 'assists', 'expectedAssists', 'totalAttemptAssist', 'passToAssist', 'touches'] },
  { group: 'Con la pelota', keys: ['successfulDribbles', 'totalContest', 'successfulDribblesPercentage', 'possessionLost', 'dispossessed', 'progressiveBallCarriesCount', 'ballCarriesCount', 'totalProgressiveBallCarriesDistance', 'totalBallCarriesDistance', 'totalProgression'] },
  { group: 'Ataque', keys: ['goals', 'expectedGoals', 'totalShots', 'shotsOnTarget', 'shotsFromInsideTheBox', 'bigChancesMissed', 'goalConversionPercentage', 'penaltyGoals', 'penaltiesTaken', 'attackingActions', 'wasFouled', 'offsides'] },
  { group: 'Físico y disciplina', keys: ['kilometersCovered', 'numberOfSprints', 'fouls', 'yellowCards', 'redCards'] },
];

/** Todo lo que se puede comparar (menos lo de los arqueros). */
export const COMPARISON_KEYS = COMPARISON_GROUPS.flatMap((g) => g.keys).filter((key) => !/^(saves|goalsPrevented|cleanSheet|goalsConceded|savedShotsFromInsideTheBox)$/.test(key));

/** Selector de la Comparativa: todas las métricas que el dashboard comparó con la liga. */
function ComparisonPicker({ metrics, selected, onChange, onClose, onReset, partial, top }: {
  top?: React.ReactNode;
  metrics: SheetComparisonMetric[];
  selected: string[];
  onChange: (keys: string[]) => void;
  onClose: () => void;
  onReset: () => void;
  partial: boolean;
}) {
  const toggle = (key: string) => onChange(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]);
  const byKey = new Map(metrics.map((m) => [m.key, m]));
  const listed = new Set(COMPARISON_GROUPS.flatMap((g) => g.keys));
  const groups = [
    ...COMPARISON_GROUPS.map((g) => ({ group: g.group, keys: g.keys.filter((k) => byKey.has(k)) })),
    { group: 'Otras', keys: metrics.map((m) => m.key).filter((k) => !listed.has(k)) },
  ].filter((g) => g.keys.length > 0);
  return (
    <div className="inf-picker">
      {top}
      {groups.map(({ group, keys }) => (
        <div key={group} className="inf-picker-group">
          <span className="inf-picker-title">{group}</span>
          <div className="inf-picker-chips">
            {keys.map((key) => {
              const m = byKey.get(key)!;
              const missing = m.per90?.playerValue == null && m.total?.playerValue == null;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected.includes(key)}
                  className={missing ? 'is-missing' : undefined}
                  title={missing ? 'Sin datos del jugador en esta liga' : undefined}
                  onClick={() => toggle(key)}
                >
                  {labelOf(key)}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="inf-picker-actions">
        <span className="inf-picker-hint">
          {partial
            ? 'Esta ficha trae solo las métricas que estaban elegidas en el dashboard. Descargala de nuevo y soltala en Informes para tener todas.'
            : 'Aparecen en el orden en que las marcás. Las apagadas no tienen datos del jugador en esta liga.'}
        </span>
        <button type="button" className="ed-chip" onClick={onReset}><RotateCcw /><span>Volver a las de la ficha</span></button>
        <button type="button" className="ed-chip is-gold" onClick={onClose}><Check /><span>Listo</span></button>
      </div>
    </div>
  );
}

/** Con qué métricas arranca el gráfico de puntos: las que mejor muestran cómo juega alguien de su puesto. */
const DOT_DEFAULTS: Record<string, string[]> = {
  G: ['saves', 'goalsPrevented', 'cleanSheet', 'goalsConceded', 'accurateLongBalls'],
  D: ['tackles', 'interceptions', 'clearances', 'ballRecovery', 'aerialDuelsWon', 'totalDuelsWon', 'accuratePasses'],
  M: ['keyPasses', 'successfulDribbles', 'bigChancesCreated', 'accuratePasses', 'totalShots', 'tackles'],
  F: ['goals', 'totalShots', 'successfulDribbles', 'keyPasses', 'shotsOnTarget'],
};

type ComparisonView = 'dots' | 'percentiles';

/** "2026" → 2026 · "26/27" → 2026,5: una temporada cruzada termina después que la del año en que empieza. */
const seasonOrder = (season: string) => {
  const split = season.match(/(\d{2,4})\s*\/\s*\d{2,4}/);
  const year = Number(split?.[1] ?? season.match(/\d{4}/)?.[0] ?? 0);
  return (year && year < 100 ? 2000 + year : year) + (split ? 0.5 : 0);
};

/** Comparativa: se ve el gráfico o los percentiles, y solo los años elegidos (al abrir, el último). */
function Comparisons({ report, informe }: { report: ScoutReport; informe: PlayerInforme }) {
  const edit = useEditMode();
  const found = sheetOf(informe).leagueComparisons.filter((c) => c.playerFound);
  const seasons = [...new Set(found.map((c) => c.season))].sort((a, b) => seasonOrder(b) - seasonOrder(a));
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [view, setView] = useState<ComparisonView>('dots');
  const kept = (chosen ?? []).filter((season) => seasons.includes(season));
  const active = kept.length ? kept : seasons.slice(0, 1);
  // Siempre queda al menos un año a la vista
  const toggle = (season: string) => {
    const next = active.includes(season) ? active.filter((s) => s !== season) : [...active, season];
    if (next.length) setChosen(next);
  };
  const visible = found.filter((c) => active.includes(c.season)).sort((a, b) => seasonOrder(b.season) - seasonOrder(a.season));
  const hasDots = found.some((c) => c.points);
  const shownView: ComparisonView = hasDots ? view : 'percentiles';
  const guided = visible.find((c) => !c.points || shownView === 'percentiles');
  return (
    <>
      {edit && <ComparePicker report={report} informe={informe} />}
      {(hasDots || seasons.length > 1) && (
        <div className="inf-comp-controls">
          {hasDots && (
            <div className="inf-toggle" role="group" aria-label="Cómo ver la comparativa">
              <button type="button" aria-pressed={shownView === 'dots'} onClick={() => setView('dots')}>Gráfico</button>
              <button type="button" aria-pressed={shownView === 'percentiles'} onClick={() => setView('percentiles')}>Percentiles</button>
            </div>
          )}
          {seasons.length > 1 && (
            <div className="inf-comp-seasons">
              <span>Temporadas</span>
              <div className="inf-toggle" role="group" aria-label="Temporadas a la vista">
                {seasons.map((season) => (
                  <button key={season} type="button" aria-pressed={active.includes(season)} onClick={() => toggle(season)}>{season || 'Sin fecha'}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {guided && <PercentileGuide group={pluralOf(guided).toLowerCase()} minMinutes={guided.minMinutes} />}
      {visible.map((c) => <ComparisonBars key={`${c.tournamentId}-${c.seasonId}`} comparison={c} view={c.points ? shownView : 'percentiles'} report={report} informe={informe} />)}
    </>
  );
}

function ComparisonBars({ comparison, view, report, informe }: { comparison: SheetComparison; view: ComparisonView; report: ScoutReport; informe: PlayerInforme }) {
  const edit = useEditMode();
  const [scale, setScale] = useState<'per90' | 'total'>('per90');
  const [picking, setPicking] = useState(false);
  const all = allMetricsOf(comparison);
  const stats = informe.sheet.sofascoreStats.find((s) => s.tournamentId === comparison.tournamentId && s.seasonId === comparison.seasonId);
  const selected = informe.comparisonKeys ?? comparison.metrics.map((m) => m.key);
  const save = (keys: string[] | undefined) => updateScoutInforme(report.id, informe.id, { comparisonKeys: keys });
  const rows = selected
    .map((key) => all.find((m) => m.key === key))
    .filter((m): m is SheetComparisonMetric => Boolean(m) && m![scale]?.playerValue != null);
  const ranked = rows.map((m) => m[scale]?.percentile).filter((v): v is number => v != null);
  const avg = ranked.length ? Math.round(ranked.reduce((a, b) => a + b, 0) / ranked.length) : null;
  const above = ranked.filter((v) => v >= 60).length;
  const shownKey = (key: string) => key !== 'blockedShots' ? key : blocksAreDefensive(stats) ? 'outfielderBlocks' : 'ownBlockedShots';
  const points = comparison.points;
  const hasDot = (key: string) => all.some((m) => m.key === key && m.per90?.playerValue != null);
  const dotKeys = informe.dotKeys ?? [...new Set([...(DOT_DEFAULTS[comparison.position] || []), ...rows.map((m) => m.key)])].filter(hasDot).slice(0, 5);
  const saveDots = (keys: string[] | undefined) => {
    if (keys && keys.length > MAX_DOT_METRICS) { toast(`El gráfico lleva hasta ${MAX_DOT_METRICS} métricas: sacá una para sumar otra.`); return; }
    updateScoutInforme(report.id, informe.id, { dotKeys: keys });
  };
  const dotMetrics = dotKeys
    .map((key) => all.find((m) => m.key === key))
    .filter((m): m is SheetComparisonMetric => Boolean(m))
    .map((m) => ({ ...m, shown: shownKey(m.key), label: labelOf(shownKey(m.key)) }));
  const dots = view === 'dots';
  return (
    <div className="inf-card">
      <div className="inf-card-head">
        <h3>{comparison.competition} {comparison.season}</h3>
        <div className="inf-card-tools">
          {edit && (
            <button type="button" className="ed-chip" onClick={() => setPicking(!picking)}>
              <SlidersHorizontal /><span>{dots ? 'Elegir métricas del gráfico' : 'Elegir métricas'}</span>
            </button>
          )}
          <div className="inf-toggle" role="group" aria-label="Escala">
            <button type="button" aria-pressed={scale === 'per90'} onClick={() => setScale('per90')}>Cada 90'</button>
            <button type="button" aria-pressed={scale === 'total'} onClick={() => setScale('total')}>Totales</button>
          </div>
        </div>
      </div>
      {edit && picking && dots && (
        <ComparisonPicker metrics={all} selected={dotKeys} onChange={saveDots} onReset={() => saveDots(undefined)} onClose={() => setPicking(false)} partial={false} />
      )}
      {edit && picking && !dots && (
        <ComparisonPicker
          metrics={all}
          selected={selected}
          onChange={save}
          onReset={() => save(undefined)}
          onClose={() => setPicking(false)}
          partial={!comparison.allMetrics?.length}
          top={<PresetBar report={report} scope="comparison" selected={selected} onApply={save} labelOf={labelOf} />}
        />
      )}
      {!points && edit && (
        <p className="inf-dots-missing">Para ver el gráfico de puntos de esta liga, descargá la ficha de nuevo del dashboard y soltala en Informes.</p>
      )}
      {dots && points ? (
        <div className="inf-dots">
          <DotPlots
            points={points}
            minMinutes={comparison.minMinutes}
            per90={scale === 'per90'}
            metrics={dotMetrics}
            playerName={informe.sheet.player.name}
            group={pluralOf(comparison).toLowerCase()}
            format={fmt}
          />
        </div>
      ) : (
        <>
          <div className="inf-kpis">
            <div><span>{pluralOf(comparison)} comparados</span><b>{comparison.sampleSize}</b><small>con {comparison.minMinutes.toLocaleString('es-AR')}+ minutos</small></div>
            <div data-tier={tier(avg)}><span>Percentil promedio</span><b>{avg != null ? `P${avg}` : '—'}</b><small>en {ranked.length} métricas</small></div>
            <div><span>Por encima del 60</span><b>{above}<em>/{ranked.length}</em></b><small>métricas destacadas</small></div>
          </div>
          <div className="inf-tiles">
            {rows.map((m) => {
              const stat = m[scale] as SheetMetricStat;
              const per90 = scale === 'per90' && !m.isRate;
              const shown = shownKey(m.key);
              return (
                <Tile
                  key={m.key}
                  metric={shown}
                  name={labelOf(shown)}
                  lowerIsBetter={m.lowerIsBetter}
                  label={<>{labelOf(shown)}{m.lowerIsBetter && <em className="inf-tile-hint"> · menos es mejor</em>}</>}
                  percentile={stat.percentile}
                  value={fmt(stat.playerValue, m.key, per90)}
                  unit={per90 ? '/ 90' : undefined}
                  foot={`Prom. ${fmt(stat.average, m.key, per90)}`}
                  badge={stat.rank != null ? `${stat.rank}º de ${stat.count}` : undefined}
                  extra={stat.leader && (
                    <div className="inf-tile-leader">Líder: <b>{stat.leader.name}</b> · {fmt(stat.leader.value, m.key, per90)}</div>
                  )}
                />
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

type TileDef = { key: string; label?: string; pct?: string; unit?: string; raw?: boolean };
type BlockId = 'defense' | 'ball';

/** Todo lo que se puede mostrar, agrupado para el selector. */
export const CATALOG: { group: string; items: TileDef[] }[] = [
  {
    group: 'Defensa',
    items: [
      { key: 'clearances' },
      { key: 'interceptions' },
      { key: 'tackles' },
      { key: 'tacklesWon', label: 'Entradas ganadas', pct: 'tacklesWonPercentage' },
      { key: 'ballRecovery' },
      { key: 'outfielderBlocks' },
      { key: 'possessionWonAttThird', label: 'Recuperaciones en campo rival' },
      { key: 'defensiveContributions', label: 'Acciones defensivas' },
      { key: 'aerialDuelsWon', pct: 'aerialDuelsWonPercentage' },
      { key: 'groundDuelsWon', pct: 'groundDuelsWonPercentage' },
      { key: 'totalDuelsWon', pct: 'totalDuelsWonPercentage' },
      { key: 'aerialLost', label: 'Duelos aéreos perdidos' },
      { key: 'duelLost', label: 'Duelos perdidos' },
      { key: 'dribbledPast' },
      { key: 'errorLeadToShot' },
      { key: 'errorLeadToGoal', label: 'Errores que terminan en gol' },
    ],
  },
  {
    group: 'Con la pelota',
    items: [
      { key: 'accuratePasses', pct: 'accuratePassesPercentage' },
      { key: 'accurateOwnHalfPasses', label: 'Pases precisos en campo propio' },
      { key: 'accurateOppositionHalfPasses' },
      { key: 'accurateFinalThirdPasses' },
      { key: 'accurateLongBalls', pct: 'accurateLongBallsPercentage' },
      { key: 'accurateChippedPasses', label: 'Pases picados precisos' },
      { key: 'accurateCrosses', label: 'Centros precisos', pct: 'accurateCrossesPercentage' },
      { key: 'keyPasses' },
      { key: 'touches' },
      { key: 'successfulDribbles', pct: 'successfulDribblesPercentage' },
      { key: 'possessionLost' },
      { key: 'dispossessed', label: 'Veces desposeído' },
      { key: 'unsuccessfulTouches', label: 'Malos controles' },
    ],
  },
  {
    group: 'Ataque',
    items: [
      { key: 'goals', label: 'Goles' },
      { key: 'assists', label: 'Asistencias' },
      { key: 'expectedGoals', label: 'Goles esperados (xG)' },
      { key: 'expectedAssists', label: 'Asistencias esperadas (xA)' },
      { key: 'totalShots', label: 'Remates' },
      { key: 'shotsOnTarget', label: 'Remates al arco' },
      { key: 'headedGoals', label: 'Goles de cabeza' },
      { key: 'bigChancesCreated', label: 'Ocasiones claras creadas' },
      { key: 'touchesInOppBox', label: 'Toques en el área rival' },
    ],
  },
  {
    group: 'Físico y disciplina',
    items: [
      { key: 'kilometersCovered', label: 'Kilómetros recorridos', unit: 'km' },
      { key: 'numberOfSprints', label: 'Sprints' },
      { key: 'topSpeed', label: 'Velocidad máxima', unit: 'km/h', raw: true },
      { key: 'fouls' },
      { key: 'wasFouled', label: 'Faltas recibidas' },
      { key: 'yellowCards', label: 'Amarillas' },
      { key: 'redCards', label: 'Rojas' },
    ],
  },
];
export const ALL_TILES = new Map(CATALOG.flatMap((g) => g.items).map((d) => [d.key, d]));

const BLOCKS: { id: BlockId; title: string; defaults: string[] }[] = [
  {
    id: 'defense',
    title: 'Juego defensivo',
    defaults: ['clearances', 'interceptions', 'tackles', 'ballRecovery', 'outfielderBlocks', 'aerialDuelsWon', 'groundDuelsWon', 'totalDuelsWon', 'dribbledPast', 'errorLeadToShot', 'fouls'],
  },
  {
    id: 'ball',
    title: 'Con la pelota',
    defaults: ['accuratePasses', 'accurateLongBalls', 'accurateOppositionHalfPasses', 'accurateFinalThirdPasses', 'keyPasses', 'touches', 'successfulDribbles', 'possessionLost'],
  },
];

export const tileLabel = (d: TileDef) => d.label || labelOf(d.key);

/** Valores cada 90' de la competencia elegida, con percentil donde la liga lo tiene. */
function Tiles({ stats, comparison, keys }: { stats: Stats; comparison?: SheetComparison; keys: string[] }) {
  const minutes = stats.statistics.minutesPlayed || 0;
  const sourceOf = (key: string) => (key === 'outfielderBlocks' && blocksAreDefensive(stats) ? 'blockedShots' : key);
  const tiles = keys.map((k) => ALL_TILES.get(k) || { key: k }).filter(({ key }) => {
    if (stats.statistics[sourceOf(key)] == null) return false;
    // Si la liga no mide ese dato (viene vacío en la comparación), el 0 no significa nada
    const inLeague = allMetricsOf(comparison).find((m) => m.key === sourceOf(key));
    return !(inLeague && !Number(stats.statistics[sourceOf(key)]) && inLeague.per90?.playerValue == null);
  });
  if (tiles.length === 0 || minutes === 0) return <p className="inf-note">Sin datos de esta competencia.</p>;
  return (
    <div className="inf-tiles">
      {tiles.map((def) => {
        const { key, pct } = def;
        const total = Number(stats.statistics[sourceOf(key)]);
        const league = allMetricsOf(comparison).find((m) => m.key === sourceOf(key));
        const value = def.raw ? total : (total * 90) / minutes;
        const accuracy = pct && stats.statistics[pct] != null ? Number(stats.statistics[pct]) : null;
        return (
          <Tile
            key={key}
            metric={key}
            name={tileLabel(def)}
            lowerIsBetter={league?.lowerIsBetter}
            label={tileLabel(def)}
            percentile={league?.per90?.percentile}
            value={def.raw ? num(value, 1) : fmt(value, key, true)}
            unit={def.unit ? `${def.unit}${def.raw ? '' : ' / 90'}` : '/ 90'}
            foot={def.raw ? 'Máxima de la temporada' : `${def.unit === 'km' ? num(total, 1) : Math.round(total).toLocaleString('es-AR')} en total`}
            badge={accuracy != null ? `${fmt(accuracy, pct!, false)} acierto` : undefined}
          />
        );
      })}
    </div>
  );
}

/** Presets de métricas: guardar la selección actual con un nombre y aplicarla en cualquier jugador. */
export function PresetBar({ report, scope, selected, onApply, labelOf: nameOf }: {
  report: ScoutReport;
  scope: MetricPresetScope;
  selected: string[];
  onApply: (keys: string[]) => void;
  labelOf: (key: string) => string;
}) {
  const presets = report.metricPresets?.[scope] || [];
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const same = (keys: string[]) => keys.length === selected.length && keys.every((k, i) => k === selected[i]);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    if (selected.length === 0) { toast.error('Marcá al menos una métrica antes de guardar el preset.'); return; }
    const existing = presets.find((p) => p.name.toLowerCase() === clean.toLowerCase());
    updateScoutPresets(report.id, scope, (list) => (existing
      ? list.map((p) => (p.id === existing.id ? { ...p, keys: selected } : p))
      : [...list, { id: `pre_${Date.now().toString(36)}`, name: clean, keys: selected }]));
    toast.success(existing ? `Actualicé el preset «${clean}».` : `Guardé el preset «${clean}».`);
    setName('');
    setNaming(false);
  };
  const remove = (id: string, presetName: string) => {
    if (!window.confirm(`¿Borrar el preset «${presetName}»?`)) return;
    updateScoutPresets(report.id, scope, (list) => list.filter((p) => p.id !== id));
  };
  return (
    <div className="inf-presets">
      <span className="inf-picker-title"><Bookmark />Presets</span>
      <div className="inf-presets-row">
        {presets.length === 0 && !naming && <span className="inf-presets-empty">Todavía no guardaste ninguno.</span>}
        {presets.map((p) => (
          <span key={p.id} className={`inf-preset${same(p.keys) ? ' is-on' : ''}`}>
            <button type="button" onClick={() => onApply(p.keys)} title={p.keys.map(nameOf).join(' · ')}>
              {p.name}<em>{p.keys.length}</em>
            </button>
            <button type="button" className="inf-preset-x" aria-label={`Borrar el preset ${p.name}`} onClick={() => remove(p.id, p.name)}><X /></button>
          </span>
        ))}
        {naming ? (
          <form className="inf-preset-form" onSubmit={save}>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre (ej. Central zurdo)" maxLength={40}
              onKeyDown={(e) => { if (e.key === 'Escape') { setNaming(false); setName(''); } }} />
            <button type="submit" className="ed-chip is-gold"><Check /><span>Guardar</span></button>
            <button type="button" className="ed-chip" onClick={() => { setNaming(false); setName(''); }}><span>Cancelar</span></button>
          </form>
        ) : (
          <button type="button" className="ed-chip" onClick={() => setNaming(true)}><Plus /><span>Guardar la selección actual</span></button>
        )}
      </div>
    </div>
  );
}

/** Selector de métricas de un bloque (solo en modo edición). */
function MetricPicker({ stats, selected, onChange, onClose, onReset, top }: {
  top?: React.ReactNode;
  stats: Stats;
  selected: string[];
  onChange: (keys: string[]) => void;
  onClose: () => void;
  onReset: () => void;
}) {
  const toggle = (key: string) => onChange(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]);
  return (
    <div className="inf-picker">
      {top}
      {CATALOG.map(({ group, items }) => (
        <div key={group} className="inf-picker-group">
          <span className="inf-picker-title">{group}</span>
          <div className="inf-picker-chips">
            {items.map((d) => {
              const missing = stats.statistics[d.key === 'outfielderBlocks' && blocksAreDefensive(stats) ? 'blockedShots' : d.key] == null;
              return (
                <button
                  key={d.key}
                  type="button"
                  aria-pressed={selected.includes(d.key)}
                  className={missing ? 'is-missing' : undefined}
                  title={missing ? 'Sin datos en esta competencia' : undefined}
                  onClick={() => toggle(d.key)}
                >
                  {tileLabel(d)}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="inf-picker-actions">
        <span className="inf-picker-hint">Aparecen en el orden en que las marcás. Las apagadas no tienen datos en esta competencia.</span>
        <button type="button" className="ed-chip" onClick={onReset}><RotateCcw /><span>Volver a las de siempre</span></button>
        <button type="button" className="ed-chip is-gold" onClick={onClose}><Check /><span>Listo</span></button>
      </div>
    </div>
  );
}

function StatBlocks({ report, informe }: { report: ScoutReport; informe: PlayerInforme }) {
  const sheet = sheetOf(informe);
  const edit = useEditMode();
  const options = sheet.sofascoreStats.filter((s) => (s.statistics.minutesPlayed || 0) > 0);
  const main = mainStats(sheet);
  const [chosen, setChosen] = useState(main ? `${main.tournamentId}-${main.seasonId}` : '');
  const [picking, setPicking] = useState<BlockId | null>(null);
  const stats = options.find((s) => `${s.tournamentId}-${s.seasonId}` === chosen) || main;
  if (!stats) return null;
  const comparison = comparisonFor(sheet, stats);
  // Las selecciones y presets guardados con blockedShots pasan al dato defensivo, que es el que se quería mostrar
  const keysFor = (block: (typeof BLOCKS)[number]) => [...new Set((informe.tiles?.[block.id] ?? block.defaults).map((k) => (k === 'blockedShots' ? 'outfielderBlocks' : k)))];
  const save = (id: BlockId, keys: string[] | undefined) => {
    const tiles = { ...informe.tiles };
    if (keys) tiles[id] = keys; else delete tiles[id];
    updateScoutInforme(report.id, informe.id, { tiles });
  };
  return (
    <>
      {options.length > 1 && (
        <div className="inf-toggle is-wide" role="group" aria-label="Competencia">
          {options.map((s) => {
            const id = `${s.tournamentId}-${s.seasonId}`;
            return <button key={id} type="button" aria-pressed={id === chosen} onClick={() => setChosen(id)}>{competitionLabel(s)}</button>;
          })}
        </div>
      )}
      <p className="inf-note">
        Cada 90' en {competitionLabel(stats)} ({fmt(stats.statistics.minutesPlayed, 'minutes', false)} minutos).
        {comparison ? ` La barra y la P marcan su percentil frente a los ${pluralOf(comparison).toLowerCase()} de la liga (ver «¿Qué es el percentil?» en Comparativa).` : ' Esta temporada no tiene comparación con la liga.'}
      </p>
      {BLOCKS.map((block) => {
        const keys = keysFor(block);
        if (!edit && keys.length === 0) return null;
        return (
          <div key={block.id} className="inf-block">
            <div className="inf-block-head">
              <h3>{block.title}</h3>
              <span className="inf-block-line" />
              {edit && (
                <button type="button" className="ed-chip" onClick={() => setPicking(picking === block.id ? null : block.id)}>
                  <SlidersHorizontal /><span>Elegir métricas</span>
                </button>
              )}
            </div>
            {edit && picking === block.id && (
              <MetricPicker
                stats={stats}
                selected={keys}
                onChange={(next) => save(block.id, next)}
                onReset={() => save(block.id, undefined)}
                onClose={() => setPicking(null)}
                top={<PresetBar report={report} scope="tiles" selected={keys} onApply={(next) => save(block.id, next)} labelOf={(k) => tileLabel(ALL_TILES.get(k) || { key: k })} />}
              />
            )}
            <Tiles stats={stats} comparison={comparison} keys={keys} />
          </div>
        );
      })}
    </>
  );
}

/* ---------- Carrera ---------- */

const norm = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
const YOUTH = /\s+(u-?\d{2}|sub-?\d{2}|ii|b|reserves?|juniors?|youth)$/i;

/** Todos los clubes que aparecen en su carrera. */
function careerNames(sheet: PlayerSheet) {
  const names = [
    sheet.player.club,
    ...sheet.careerClubs.map((c) => c.clubName),
    ...sheet.trajectory.flatMap((t) => [t.fromClub, t.toClub]),
    ...sheet.sofascoreStats.map((s) => s.team),
  ];
  return [...new Set(names.filter((n): n is string => !!n && !!n.trim()))];
}

/** "Defensa" → "Defensa y Justicia", "Albion U19" → "Albion FC": el nombre completo que conoce la ficha. */
function resolveClub(name: string, sheet: PlayerSheet) {
  const known = [
    { name: sheet.player.club, league: sheet.player.league as string | undefined },
    ...sheet.sofascoreStats.filter((s) => s.team).map((s) => ({ name: s.team as string, league: s.competition })),
  ];
  const base = norm(name.replace(YOUTH, ''));
  return known.find((k) => norm(k.name) === base) || known.find((k) => norm(k.name).startsWith(base)) || { name: name.replace(YOUTH, ''), league: undefined };
}

function Career({ sheet, crestOf }: { sheet: PlayerSheet; crestOf: (name?: string | null) => string | undefined }) {
  // Las fichas viejas sumaban al PJ los partidos en que no entró: ese número no se muestra
  const counted = sheet.careerClubs.some((c) => c.playedOnly);
  const maxMinutes = Math.max(...sheet.careerClubs.map((c) => c.minutes || 0), 1);
  return (
    <div className="inf-career">
      <div className="inf-card">
        <div className="inf-card-head"><h3>Clubes</h3><span className="inf-card-kicker">{sheet.careerClubs.length} {sheet.careerClubs.length === 1 ? 'club' : 'clubes'}</span></div>
        <div className="inf-clubs">
          {sheet.careerClubs.map((c) => (
            <div key={c.clubName} className="inf-club-row">
              <ClubCrest src={crestOf(c.clubName)} name={c.clubName} />
              <div className="inf-club-main">
                <div className="inf-club-name"><b>{c.clubName}</b><span>{c.period}</span></div>
                <div className="inf-club-meter"><i style={{ width: `${((c.minutes || 0) / maxMinutes) * 100}%` }} /></div>
              </div>
              <div className="inf-club-nums" style={counted ? undefined : { gridTemplateColumns: '60px repeat(3, 40px)' }}>
                {counted && <div><b>{c.playedOnly ? c.matches : '—'}</b><span>PJ</span></div>}
                <div><b>{c.minutes.toLocaleString('es-AR')}</b><span>Min</span></div>
                <div><b>{c.goals}</b><span>G</span></div>
                <div><b>{c.assists}</b><span>A</span></div>
                <div><b>{c.yellowCards}</b><span>TA</span></div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="inf-card">
        <div className="inf-card-head"><h3>Traspasos</h3></div>
        <ol className="inf-timeline">
          {sheet.trajectory.map((t) => (
            <li key={t.id}>
              <span className="inf-timeline-season">{t.season}</span>
              <div className="inf-timeline-body">
                <div className="inf-move">
                  <span><ClubCrest src={crestOf(t.fromClub)} name={t.fromClub} />{t.fromClub}</span>
                  <ArrowRight className="inf-move-arrow" />
                  <span><ClubCrest src={crestOf(t.toClub)} name={t.toClub} />{t.toClub}</span>
                </div>
                <div className="inf-move-meta">
                  {t.date && <span>{t.date}</span>}
                  {t.transferType && <span>{t.transferType}</span>}
                  {t.fee && <span className="is-gold">Monto {prettyValue(t.fee)}</span>}
                  {t.marketValue && <span>Valor {prettyValue(t.marketValue)}</span>}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div className="inf-card-head is-second"><h3>Lesiones</h3></div>
        {sheet.injuries.length === 0 ? (
          <p className="inf-note inf-ok"><Check />Sin lesiones registradas.</p>
        ) : (
          <ul className="inf-injuries">
            {sheet.injuries.map((inj, i) => (
              <InjuryItem key={i} injury={inj} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ---------- Video ---------- */

const VIDEO_API = '/api/ib-scout/videos';

/** Link de YouTube, Vimeo o Drive → su reproductor embebido; un archivo → <video>. */
function playerFor(src: string): { kind: 'video' | 'iframe'; url: string } {
  if (src.startsWith(VIDEO_API) || src.startsWith('data:video/') || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(src)) return { kind: 'video', url: src };
  const yt = src.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return { kind: 'iframe', url: `https://www.youtube.com/embed/${yt[1]}?rel=0` };
  const vimeo = src.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return { kind: 'iframe', url: `https://player.vimeo.com/video/${vimeo[1]}` };
  const drive = src.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/);
  if (drive) return { kind: 'iframe', url: `https://drive.google.com/file/d/${drive[1]}/preview` };
  return { kind: 'iframe', url: src };
}

/**
 * En el HTML descargado los videos vienen adentro del archivo (data:). Safari de iPhone no
 * reproduce bien un video así: se pasa a un blob, que sí puede ir y venir por el video.
 */
function FileVideo({ src }: { src: string }) {
  const [url, setUrl] = useState(() => (src.startsWith('data:') ? '' : src));
  useEffect(() => {
    if (!src.startsWith('data:')) { setUrl(src); return; }
    let objectUrl = '';
    let alive = true;
    void fetch(src).then((res) => res.blob()).then((blob) => {
      if (!alive) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [src]);
  // #t=0.1 hace que el iPhone muestre el primer cuadro en vez de un recuadro negro
  return url ? <video src={`${url}#t=0.1`} controls preload="metadata" playsInline /> : <div className="inf-video-loading" />;
}

const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

function VideoSection({ report, informe }: { report: ScoutReport; informe: PlayerInforme }) {
  const edit = useEditMode();
  const videos = informe.videos || [];
  const drive = useDrive();
  const [progress, setProgress] = useState<number | null>(null);
  const [link, setLink] = useState('');
  const save = (next: InformeVideo[]) => updateScoutInforme(report.id, informe.id, { videos: next });
  const add = (src: string, title: string) => save([...videos, { id: `vid_${Date.now().toString(36)}`, title, src }]);
  const patch = (id: string, change: Partial<InformeVideo>) => save(videos.map((v) => (v.id === id ? { ...v, ...change } : v)));

  const upload = (file?: File) => {
    if (!file) return;
    const xhr = new XMLHttpRequest();
    xhr.open('POST', VIDEO_API);
    xhr.setRequestHeader('x-file-name', encodeURIComponent(file.name));
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      try {
        const json = JSON.parse(xhr.responseText);
        if (!json.success) throw new Error(json.error);
        const video = { id: `vid_${Date.now().toString(36)}`, title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), src: json.src };
        save([...videos, video]);
        // Con Drive conectado, el video se sube solo (el original queda en la compu)
        if (drive.status?.connected) {
          void uploadVideoToDrive(report.id, informe.id, video)
            .then((ok) => ok && toast.success(`"${video.title}" ya está en Drive.`))
            .catch((err) => toast.error(`No se pudo subir a Drive: ${err?.message || 'error'}`));
        }
      } catch (err: any) {
        toast.error(err?.message || 'No se pudo subir el video.');
      }
    };
    xhr.onerror = () => { setProgress(null); toast.error('No se pudo subir el video.'); };
    setProgress(0);
    xhr.send(file);
  };

  const addLink = (e: React.FormEvent) => {
    e.preventDefault();
    const url = link.trim();
    if (!/^https?:\/\//i.test(url)) return toast.error('Pegá un link que empiece con http.');
    add(url, 'Video');
    setLink('');
  };

  const remove = (video: InformeVideo) => {
    if (!window.confirm(`¿Sacar "${video.title || 'este video'}"?`)) return;
    // El archivo queda en data/videos: si se deshace, el video vuelve a andar
    save(videos.filter((v) => v.id !== video.id));
  };

  return (
    <>
      {videos.length > 0 && (
        <div className={`inf-videos${videos.length === 1 ? ' is-single' : ''}`}>
          {videos.map((video) => {
            const player = playerFor(video.src);
            return (
              <figure key={video.id} className="inf-video">
                <div className="inf-video-frame">
                  {player.kind === 'video'
                    ? <FileVideo src={player.url} />
                    // La página del link compartido no manda referrer (así el token no se filtra), pero los
                    // reproductores de Drive y YouTube quedan en negro sin él: acá va solo el dominio.
                    : <iframe src={player.url} title={video.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
                </div>
                <figcaption>
                  <div className="inf-video-head">
                    <Editable as="b" className="inf-video-title" value={video.title} placeholder="Título del video" onChange={(title) => patch(video.id, { title })} />
                    {edit && isLocalVideo(video) && (
                      video.drive
                        ? <a className="ed-chip is-drive" href={video.drive.url} target="_blank" rel="noreferrer" title="El HTML usa esta copia de Drive"><Check /><span>En Drive</span></a>
                        : drive.uploading.has(video.id)
                          ? <span className="ed-chip is-busy"><Loader2 className="lp-spin" /><span>Subiendo a Drive…</span></span>
                          : drive.status?.connected && (
                            <button type="button" className="ed-chip" onClick={() => void uploadVideoToDrive(report.id, informe.id, video).catch((err) => toast.error(err?.message || 'No se pudo subir a Drive.'))}>
                              <UploadCloud /><span>Subir a Drive</span>
                            </button>
                          )
                    )}
                    {edit && <button type="button" className="ed-chip" onClick={() => remove(video)}><Trash2 /><span>Quitar</span></button>}
                  </div>
                  {/drive\.google\.com/.test(player.url) && (
                    <a className="inf-video-ext" href={player.url.replace(/\/preview$/, '/view')} target="_blank" rel="noreferrer">{isTouch ? 'Ver en Google Drive ↗' : '¿No se ve? Abrir en Google Drive ↗'}</a>
                  )}
                  <Editable as="p" className="inf-video-note" multiline value={video.note || ''} placeholder="Qué mirar en este video (opcional)" onChange={(note) => patch(video.id, { note })} />
                </figcaption>
              </figure>
            );
          })}
        </div>
      )}
      {edit && (
        <div className="inf-video-add">
          <label className={`ed-chip is-gold${progress != null ? ' is-busy' : ''}`}>
            <Upload /><span>{progress != null ? `Subiendo… ${progress}%` : 'Subir video'}</span>
            <input type="file" accept="video/mp4,video/webm,video/quicktime,.m4v" hidden disabled={progress != null} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          <span className="inf-video-or">o</span>
          <form onSubmit={addLink}>
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Pegá un link de YouTube, Vimeo o Google Drive" />
            <button type="submit" className="ed-chip"><LinkIcon /><span>Agregar</span></button>
          </form>
          {progress != null && <span className="inf-video-progress"><i style={{ width: `${progress}%` }} /></span>}
        </div>
      )}
    </>
  );
}

/* ---------- Pestañas del informe ---------- */

function ReportTabs({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  const ids = items.map((i) => i.id).join(',');
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }),
      { rootMargin: '-35% 0px -60% 0px' },
    );
    items.forEach((i) => { const el = document.getElementById(i.id); if (el) observer.observe(el); });
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  return (
    <nav className="inf-tabs" aria-label="Partes del informe">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-current={active === item.id ? 'true' : undefined}
          onClick={() => document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}

/* ---------- Desglose ---------- */

export const BREAKDOWN: { field: BreakdownField; title: string; placeholder: string }[] = [
  { field: 'technical', title: 'Aspectos técnicos', placeholder: 'Control, pase, regate, definición, pierna menos hábil, juego aéreo…' },
  { field: 'physical', title: 'Aspectos físicos', placeholder: 'Velocidad, potencia, resistencia, fuerza en el duelo, lesiones…' },
  { field: 'mental', title: 'Aspectos mentales', placeholder: 'Toma de decisiones, concentración, carácter, reacción al error, trabajo sin la pelota…' },
  { field: 'other', title: 'Otras observaciones', placeholder: 'Lo que no entra en los otros: contexto, adaptación, entorno, dudas por resolver…' },
];

/** Aspectos técnicos, físicos, mentales y otras observaciones. Los vacíos solo se ven al editar. */
function Breakdown({ report, informe }: { report: ScoutReport; informe: PlayerInforme }) {
  const edit = useEditMode();
  return (
    <div className="inf-breakdown">
      {BREAKDOWN.filter(({ field }) => edit || informe.breakdown?.[field]).map(({ field, title, placeholder }) => (
        <div key={field} className="inf-card inf-quote">
          <div className="inf-card-head"><h3>{title}</h3></div>
          <Editable
            as="p"
            className="inf-text"
            multiline
            rich
            value={informe.breakdown?.[field] || ''}
            placeholder={placeholder}
            onChange={(text) => updateScoutInforme(report.id, informe.id, { breakdown: { ...informe.breakdown, [field]: text } })}
          />
        </div>
      ))}
    </div>
  );
}

/* ---------- Página del informe ---------- */

export function InformePage({ report, informe }: { report: ScoutReport; informe: PlayerInforme }) {
  const edit = useEditMode();
  const sheet = sheetOf(informe);
  const p = informePlayer(informe);
  const original = sheet.player as Record<string, unknown>;
  // Guardar un dato a mano; vacío o igual al de la ficha = vuelve el de la ficha
  const editPlayer = (field: PlayerEditField, value: string) => {
    const edits = { ...informe.playerEdits };
    const clean = value.trim();
    if (!clean || clean === String(original[field] ?? '')) delete edits[field]; else edits[field] = clean;
    updateScoutInforme(report.id, informe.id, { playerEdits: edits });
  };
  const edited = (field: PlayerEditField) => Boolean(informe.playerEdits?.[field]);
  const photoInput = React.useRef<HTMLInputElement>(null);
  const pick = informe.key ? report.neto?.find((item) => item.key === informe.key) : undefined;

  useEffect(() => { window.scrollTo(0, 0); }, [informe.id]);
  // El escudo del club actual sale del catálogo del dashboard (una vez)
  useEffect(() => {
    if (informe.crest || informe.crestChecked || !edit) return;
    void findClubCrest(p.club, p.league).then((crest) => updateScoutInforme(report.id, informe.id, { crest, crestChecked: true }, true));
  }, [informe.id, edit]);
  // Y los de los clubes de su carrera, también una vez por club
  useEffect(() => {
    if (!edit) return;
    const missing = careerNames(sheet).filter((name) => informe.clubCrests?.[name] === undefined);
    if (missing.length === 0) return;
    let alive = true;
    void (async () => {
      const found: Record<string, string> = {};
      for (const name of missing) {
        const club = resolveClub(name, sheet);
        found[name] = (norm(club.name) === norm(p.club) && informe.crest) || (await findClubCrest(club.name, club.league)) || '';
      }
      if (alive) updateScoutInforme(report.id, informe.id, { clubCrests: { ...informe.clubCrests, ...found } }, true);
    })();
    return () => { alive = false; };
  }, [informe.id, edit, informe.crest]);
  const crestOf = (name?: string | null) => (name ? informe.clubCrests?.[name] || (norm(name) === norm(p.club) ? informe.crest : undefined) || undefined : undefined);
  // Escudo elegido a mano: vale para ese nombre y, si es el club actual, también para la cabecera
  const [crestFor, setCrestFor] = useState<string | null>(null);
  const setCrest = (name: string, crest: string) => {
    const isCurrent = norm(resolveClub(name, sheet).name) === norm(p.club) || norm(name) === norm(p.club);
    const clubCrests = { ...informe.clubCrests };
    // Todos los nombres del mismo club (ej. "Defensa" y "Defensa y Justicia") toman el mismo escudo
    for (const other of careerNames(sheet)) {
      if (other === name || norm(resolveClub(other, sheet).name) === norm(resolveClub(name, sheet).name)) clubCrests[other] = crest;
    }
    clubCrests[name] = crest;
    updateScoutInforme(report.id, informe.id, isCurrent ? { clubCrests, crest: crest || undefined, crestChecked: true } : { clubCrests });
    setCrestFor(null);
    toast.success(crest ? `Listo el escudo de ${name}.` : `${name} quedó sin escudo.`);
  };
  const preferredCountries = [...new Set(sheet.sofascoreStats.map((s) => (s.competition || '').toLowerCase()).flatMap((c) =>
    /uruguay|auf/.test(c) ? ['uruguay'] : /argentin|lpf|profesional|primera nacional/.test(c) ? ['argentina'] : /brasil|brazil|serie a/.test(c) ? ['brazil'] : /paraguay/.test(c) ? ['paraguay'] : /chile/.test(c) ? ['chile'] : []))];

  // [etiqueta, campo, cómo se ve, el texto que se edita]
  const ageText = p.age ? String(p.age).replace(/\s*años?$/i, '') : '';
  const data: [string, PlayerEditField, React.ReactNode, string][] = [
    ['Edad', 'age', ageText ? `${ageText} años` : '', ageText],
    [splitNationalities(p.nationality).length > 1 ? 'Nacionalidades' : 'Nacionalidad', 'nationality', p.nationality ? <Nationalities text={p.nationality} /> : '', p.nationality || ''],
    ['Altura', 'height', p.height, p.height || ''],
    ['Pie hábil', 'foot', p.foot, p.foot || ''],
    ['Valor de mercado', 'marketValue', prettyValue(p.marketValue), prettyValue(p.marketValue)],
    ['Contrato hasta', 'contractUntil', p.contractUntil, p.contractUntil || ''],
    ['En el club desde', 'joinedClub', p.joinedClub, p.joinedClub || ''],
    ['Representante', 'agent', p.agent, p.agent || ''],
  ];
  const visibleData = edit ? data : data.filter(([, , value]) => value && value !== '—');
  const roleLabel = informe.roleLabel ?? p.role ?? '';
  const positionLabel = informe.positionLabel ?? p.position ?? '';

  const sections: { id: string; tab: string; title: string; sub?: string; body: React.ReactNode }[] = [
    // Primero verlo jugar; los números vienen después
    ...(edit || informe.videos?.length ? [{
      id: 'inf-video',
      tab: 'Video',
      title: 'Video',
      sub: 'Sus acciones, para verlo jugar',
      body: <VideoSection report={report} informe={informe} />,
    }] : []),
    {
      id: 'inf-rendimiento',
      tab: 'Rendimiento',
      title: 'Rendimiento',
      sub: 'Temporada por competencia y rating partido a partido',
      body: <><CompetitionCards sheet={sheet} crestOf={crestOf} /><RatingChart sheet={sheet} /></>,
    },
    ...(sheet.leagueComparisons.some((c) => c.playerFound) ? [{
      id: 'inf-comparativa',
      tab: 'Comparativa',
      title: 'Comparativa',
      sub: `Frente a los ${pluralOf(sheet.leagueComparisons.find((c) => c.playerFound)).toLowerCase()} de su liga`,
      body: <Comparisons key={informe.id} report={report} informe={informe} />,
    }] : []),
    { id: 'inf-juego', tab: 'Juego', title: 'Juego defensivo y con la pelota', body: (
      <>
        <StatBlocks report={report} informe={informe} />
        {(edit || informe.metricsNote) && (
          <div className="inf-card inf-quote inf-overview">
            <div className="inf-card-head"><h3>Qué dicen las métricas</h3></div>
            <Editable
              as="p"
              className="inf-text"
              multiline
              rich
              value={informe.metricsNote || ''}
              placeholder="Explicá las métricas para alguien que no las conoce: en qué se destaca, dónde está flojo y qué significa eso en la cancha. Lo que va entre **dos asteriscos** queda resaltado."
              onChange={(metricsNote) => updateScoutInforme(report.id, informe.id, { metricsNote })}
            />
          </div>
        )}
      </>
    ) },
    { id: 'inf-carrera', tab: 'Carrera', title: 'Carrera', body: <Career sheet={sheet} crestOf={crestOf} /> },
    ...(edit || Object.values(informe.breakdown || {}).some(Boolean) ? [{
      id: 'inf-desglose',
      tab: 'Desglose',
      title: 'Desglose',
      sub: 'El jugador, aspecto por aspecto',
      body: <Breakdown report={report} informe={informe} />,
    }] : []),
    {
      id: 'inf-feedback',
      tab: 'Feedback',
      title: 'Feedback',
      body: (
        <div className="inf-feedback">
          {pick && (
            <div className="inf-card inf-quote">
              <div className="inf-card-head"><h3>Por qué está en el neto</h3></div>
              <Editable
                as="p"
                className="inf-text"
                multiline
                value={pick.review}
                placeholder="Reseña del scouting neto"
                onChange={(review) => updateScoutNeto(report.id, (neto) => neto.map((item) => (item.key === pick.key ? { ...item, review } : item)))}
              />
            </div>
          )}
          {(edit || informe.observation) && (
            <div className="inf-card inf-quote">
              <div className="inf-card-head"><h3>Observación</h3></div>
              <Editable
                as="p"
                className="inf-text"
                multiline
                value={informe.observation}
                placeholder="Lo que viste del jugador: virtudes, aspectos a mejorar, encaje en el equipo…"
                onChange={(observation) => updateScoutInforme(report.id, informe.id, { observation })}
              />
            </div>
          )}
        </div>
      ),
    },
    ...(edit || hasSocial(informe.social) ? [{
      id: 'inf-redes',
      tab: 'Redes',
      title: 'Redes sociales',
      sub: 'Cómo se maneja fuera de la cancha',
      body: <SocialSection key={informe.id} report={report} informe={informe} />,
    }] : []),
  ];

  return (
    <CrestEditContext.Provider value={edit ? setCrestFor : null}>
    <article className="inf">
      <div className="inf-back">
        {!exportedInformeId && <a href="#informes"><ArrowLeft /><span>Volver al informe del puesto</span></a>}
        {edit && (
          <button
            type="button"
            className="ed-chip"
            onClick={() => {
              if (!window.confirm(`¿Sacar el informe de ${p.name}?`)) return;
              removeScoutInforme(report.id, informe.id);
              window.location.hash = '#informes';
            }}
          >
            <Trash2 /><span>Quitar informe</span>
          </button>
        )}
      </div>

      {/* Ficha */}
      <section className="inf-hero" id="inf-ficha">
        <div className="inf-hero-main">
          {edit ? (
            <button type="button" className="inf-photo-edit" title="Cambiar la foto" onClick={() => photoInput.current?.click()}>
              {p.photoUrl ? <img className="inf-photo" src={p.photoUrl} alt="" /> : <span className="inf-photo is-empty" />}
              <span className="inf-photo-tag"><ImageUp />Cambiar foto</span>
              <input ref={photoInput} type="file" accept="image/*" hidden onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                try { editPlayer('photoUrl', await resizeImageFile(f, 600)); } catch (err: any) { toast.error(err?.message || 'No se pudo leer la imagen.'); }
              }} />
            </button>
          ) : p.photoUrl && <img className="inf-photo" src={p.photoUrl} alt="" />}
          {edit && edited('photoUrl') && (
            <button type="button" className="ed-chip inf-photo-reset" onClick={() => editPlayer('photoUrl', '')}><RotateCcw /><span>Foto de la ficha</span></button>
          )}
          <div className="inf-hero-text">
            <span className="inf-kicker">Informe de scouting</span>
            <h1>
              {edit ? <Editable value={p.name} placeholder="Nombre" onChange={(value) => editPlayer('name', value)} /> : (() => {
                const words = p.name.trim().split(/\s+/);
                if (words.length < 2) return p.name;
                return <>{words.slice(0, -1).join(' ')} <span className="inf-h1-last">{words[words.length - 1]}</span></>;
              })()}
            </h1>
            <div className="inf-club">
              {edit
                ? <ClubCrest src={informe.crest} name={p.club} />
                : informe.crest && <img src={informe.crest} alt="" />}
              {edit ? <Editable value={p.club} placeholder="Club" onChange={(value) => editPlayer('club', value)} /> : <span>{p.club}</span>}
            </div>
            {(edit || roleLabel || positionLabel) && (
              <div className="inf-chips">
                <Editable as="span" className="is-gold" value={roleLabel} placeholder="Rol" onChange={(value) => updateScoutInforme(report.id, informe.id, { roleLabel: value })} />
                <Editable as="span" value={positionLabel} placeholder="Posición" onChange={(value) => updateScoutInforme(report.id, informe.id, { positionLabel: value })} />
              </div>
            )}
          </div>
        </div>
        <div className="inf-hero-grid">
          <div className="inf-data">
            {visibleData.map(([label, field, value, text]) => (
              <DataItem key={label} label={label} edited={edit && edited(field)}>
                {edit ? <Editable value={text} placeholder="—" onChange={(next) => editPlayer(field, next)} /> : value}
              </DataItem>
            ))}
          </div>
          <Heatmap report={report} informe={informe} />
        </div>
        {(edit || informe.overview) && (
          <div className="inf-card inf-quote inf-overview">
            <div className="inf-card-head"><h3>Primer paneo</h3></div>
            <Editable
              as="p"
              className="inf-text"
              multiline
              rich
              value={informe.overview || ''}
              placeholder="Quién es el jugador en pocas líneas: perfil, cómo juega y por qué mirarlo. Lo que va entre **dos asteriscos** queda resaltado."
              onChange={(overview) => updateScoutInforme(report.id, informe.id, { overview })}
            />
          </div>
        )}
      </section>

      <ReportTabs items={[{ id: 'inf-ficha', label: 'Ficha' }, ...sections.map((s) => ({ id: s.id, label: s.tab }))]} />

      {sections.map((s, i) => (
        <section key={s.id} className="lp-section inf-section" id={s.id}>
          <SectionHead number={String(i + 1).padStart(2, '0')} title={s.title}>{s.sub}</SectionHead>
          {s.body}
        </section>
      ))}
    </article>
      {edit && crestFor && (
        <CrestPicker
          club={crestFor}
          current={crestOf(crestFor)}
          preferred={preferredCountries}
          onPick={(crest) => setCrest(crestFor, crest)}
          onClose={() => setCrestFor(null)}
        />
      )}
    </CrestEditContext.Provider>
  );
}

/* ---------- Sección 04 de la landing ---------- */

/** Lee una o varias fichas HTML del dashboard y crea (o actualiza) sus informes. */
async function importFichas(report: ScoutReport, files: File[]) {
  const htmls = files.filter((f) => /\.html?$/i.test(f.name) || f.type === 'text/html');
  if (htmls.length === 0) { toast.error('Soltá la ficha en HTML que descargás del dashboard.'); return; }
  let lastId = '';
  for (const file of htmls) {
    const sheet = parseSheetHtml(await file.text());
    if (!sheet) { toast.error(`${file.name}: no es una ficha del dashboard (no trae los datos del jugador).`); continue; }
    const result = upsertScoutInformeFromSheet(report.id, sheet);
    if (!result) continue;
    lastId = result.id;
    toast.success(result.updated ? `Actualicé el informe de ${sheet.player.name}.` : `Listo el informe de ${sheet.player.name}.`);
  }
  // Con una sola ficha, abre su informe
  if (lastId && htmls.length === 1) window.location.hash = `#informe/${lastId}`;
}

function FichaDrop({ report, compact }: { report: ScoutReport; compact?: boolean }) {
  const [over, setOver] = useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  return (
    <div
      className={`inf-import${over ? ' is-over' : ''}${compact ? ' is-compact' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); void importFichas(report, [...e.dataTransfer.files]); }}
      onClick={() => input.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') input.current?.click(); }}
    >
      <FileUp />
      <div>
        <b>{compact ? 'Sumar o actualizar un informe' : 'Cargá la ficha del jugador'}</b>
        <span>Soltá acá la ficha HTML que descargás del dashboard (o tocá para elegirla). Si el jugador ya tiene informe, se actualizan sus datos y se mantiene lo que agregaste.</span>
      </div>
      <input
        ref={input}
        type="file"
        accept=".html,.htm,text/html"
        multiple
        hidden
        onChange={(e) => { void importFichas(report, [...(e.target.files || [])]); e.target.value = ''; }}
      />
    </div>
  );
}

export function Informes({ report }: { report: ScoutReport }) {
  const edit = useEditMode();
  const list = report.informes || [];
  if (!edit && list.length === 0) return null;
  return (
    <section className="lp-section" id="informes">
      <SectionHead number="04" title="Informes">
        {list.length > 0 ? 'El informe completo de cada jugador' : 'Ficha, rendimiento, comparativa, juego defensivo, con la pelota, carrera y feedback'}
      </SectionHead>
      {list.length === 0 ? (
        <FichaDrop report={report} />
      ) : (
        <>
          <div className="inf-list">
            {list.map((inf) => {
              const p = informePlayer(inf);
              const flags = splitNationalities(p.nationality).map((n) => getCountryCode(n)).filter((c) => c !== 'un');
              const league = (p.league as string | undefined) || mainStats(inf.sheet)?.competition;
              return (
                <a key={inf.id} className="inf-list-card" href={`#informe/${inf.id}`}>
                  {p.photoUrl ? <img className="inf-list-photo" src={p.photoUrl} alt="" /> : <span className="inf-list-photo" />}
                  <div className="inf-list-text">
                    <b>{p.name}</b>
                    <span className="inf-list-meta">
                      {[niceCase(inf.roleLabel ?? p.role), p.age && `${String(p.age).replace(/\s*años?$/i, '')} años`].filter(Boolean).join(' · ')}
                      {flags.map((c) => <span key={c} className={`fi fi-${c}`} />)}
                    </span>
                    <span className="inf-list-club">
                      {inf.crest ? <img src={inf.crest} alt="" /> : <Shield />}
                      <span>{p.club}</span>
                    </span>
                    {league && <span className="inf-list-league">{!leagueFlag(league) && <Trophy />}<LeagueLabel league={league} /></span>}
                    <span className="inf-list-go">Ver informe <ArrowRight /></span>
                  </div>
                </a>
              );
            })}
          </div>
          {edit && <FichaDrop report={report} compact />}
        </>
      )}
    </section>
  );
}
