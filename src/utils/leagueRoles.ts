/**
 * Contra quién se compara un jugador dentro de su liga. Sofascore solo distingue 4 posiciones
 * (un extremo puede figurar como mediocampista), así que acá se elige el grupo a mano. La liga
 * completa y la posición exacta de cada jugador son las que ya guardó el dashboard en Ligas.
 */
import type { PlayerInforme, SheetComparison, SheetComparisonMetric, SheetMetricStat } from './scoutGenerator';
import { supabase } from './hub';

type Generic = 'G' | 'D' | 'M' | 'F';
export interface CompareRole { id: string; label: string; plural: string; generic: Generic; codes?: string[] }

/** Los mismos roles que el dashboard. */
export const EXACT_ROLES: CompareRole[] = [
  { id: 'central', label: 'Centrales', plural: 'Centrales', generic: 'D', codes: ['DC'] },
  { id: 'lateral', label: 'Laterales', plural: 'Laterales', generic: 'D', codes: ['DL', 'DR'] },
  { id: 'pivote', label: 'Pivotes', plural: 'Pivotes', generic: 'M', codes: ['DM'] },
  { id: 'mediocentro', label: 'Mediocentros', plural: 'Mediocentros', generic: 'M', codes: ['MC'] },
  { id: 'mediapunta', label: 'Mediapuntas', plural: 'Mediapuntas', generic: 'M', codes: ['AM'] },
  { id: 'volante', label: 'Volantes por banda', plural: 'Volantes por banda', generic: 'M', codes: ['ML', 'MR'] },
  { id: 'extremo', label: 'Extremos', plural: 'Extremos', generic: 'F', codes: ['LW', 'RW'] },
  { id: 'delantero', label: 'Delanteros centro', plural: 'Delanteros centro', generic: 'F', codes: ['ST', 'CF'] },
];
/** Los grupos grandes de Sofascore: sirven si en esa liga faltan las posiciones exactas. */
export const WIDE_ROLES: CompareRole[] = [
  { id: 'todos-d', label: 'Todos los defensores', plural: 'Defensores', generic: 'D' },
  { id: 'todos-m', label: 'Todos los mediocampistas', plural: 'Mediocampistas', generic: 'M' },
  { id: 'todos-f', label: 'Todos los delanteros', plural: 'Delanteros', generic: 'F' },
];
const ROLES = [...EXACT_ROLES, ...WIDE_ROLES];
const KNOWN_CODES = new Set(['GK', ...EXACT_ROLES.flatMap((role) => role.codes || [])]);

export interface LeagueRow { id: number; name: string; team: string; position: Generic; minutes: number; values: Record<string, number> }
export type Positions = Record<string, string[]>;

const LOWER_IS_BETTER = new Set(['bigChancesMissed', 'dribbledPast', 'goalsConceded', 'duelLost', 'aerialLost', 'possessionLost', 'dispossessed', 'fouls', 'yellowCards', 'redCards', 'errorLeadToShot', 'ownGoals', 'offsides']);
const isRate = (key: string) => key === 'rating' || key === 'appearances' || key === 'minutesPlayed' || key.endsWith('Percentage');
const round = (value: number) => Math.round(value * 100) / 100;

/** Sofascore da duelos ganados y perdidos, no los disputados (igual que en el dashboard). */
const withDerived = (row: LeagueRow): LeagueRow => {
  const v = row.values || {};
  const values = { ...v };
  if (v.totalDuelsWon != null && v.duelLost != null) values.totalDuels = v.totalDuelsWon + v.duelLost;
  if (v.aerialDuelsWon != null && v.aerialLost != null) values.aerialDuels = v.aerialDuelsWon + v.aerialLost;
  if (v.groundDuelsWon != null && v.duelLost != null && v.aerialLost != null) values.groundDuels = v.groundDuelsWon + Math.max(0, v.duelLost - v.aerialLost);
  return { ...row, values };
};

function summarize(pool: LeagueRow[], player: LeagueRow, key: string, per90: boolean, minMinutes: number): SheetMetricStat | null {
  const valueOf = (row: LeagueRow) => {
    const raw = row.values[key];
    if (raw == null) return null;
    if (!per90 || isRate(key)) return raw;
    return row.minutes > 0 ? (raw / row.minutes) * 90 : null;
  };
  const ranked = pool.filter((row) => row.minutes >= minMinutes)
    .map((row) => ({ row, value: valueOf(row) }))
    .filter((item): item is { row: LeagueRow; value: number } => item.value !== null)
    .sort((a, b) => (LOWER_IS_BETTER.has(key) ? a.value - b.value : b.value - a.value));
  if (ranked.length === 0) return null;
  const own = valueOf(player);
  const index = ranked.findIndex((item) => item.row.id === player.id);
  const rank = index >= 0 ? index + 1 : null;
  return {
    playerValue: own === null ? null : round(own),
    leader: { name: ranked[0].row.name, team: ranked[0].row.team, value: round(ranked[0].value) },
    average: round(ranked.reduce((sum, item) => sum + item.value, 0) / ranked.length),
    rank,
    count: ranked.length,
    percentile: rank ? (ranked.length > 1 ? Math.round(((ranked.length - rank) / (ranked.length - 1)) * 100) : 100) : null,
  };
}

/** Rehace la comparación de una liga contra el grupo elegido. null si el jugador no está o no hay con quién compararlo. */
export function compareWithRole(base: SheetComparison, rows: LeagueRow[], positions: Positions, playerId: number, role: CompareRole, keys: string[]): SheetComparison | null {
  const all = rows.map(withDerived);
  const player = all.find((row) => row.id === playerId);
  if (!player) return null;
  const mainOf = (id: number) => (positions[String(id)] || []).find((code) => KNOWN_CODES.has(code));
  const others = all.filter((row) => row.id !== playerId && row.position !== 'G'
    && (role.codes ? role.codes.includes(mainOf(row.id) || '') : row.position === role.generic));
  // El jugador entra siempre, aunque figure en otra posición: así tiene su lugar entre ellos
  const pool = [...others, player];
  if (others.filter((row) => row.minutes >= base.minMinutes).length < 2) return null;
  const allMetrics: SheetComparisonMetric[] = keys.map((key) => ({
    key,
    lowerIsBetter: LOWER_IS_BETTER.has(key),
    isRate: isRate(key),
    total: summarize(pool, player, key, false, base.minMinutes),
    per90: summarize(pool, player, key, true, base.minMinutes),
  }));
  const drawn = pool.filter((row) => row.minutes >= base.minMinutes || row.id === playerId);
  return {
    tournamentId: base.tournamentId,
    seasonId: base.seasonId,
    competition: base.competition,
    season: base.season,
    minMinutes: base.minMinutes,
    playerFound: true,
    position: role.generic,
    group: role.plural,
    sampleSize: pool.filter((row) => row.minutes >= base.minMinutes).length,
    metrics: base.metrics.flatMap((m) => allMetrics.find((item) => item.key === m.key) || []),
    allMetrics,
    points: {
      playerId,
      players: drawn.map(({ id, name, team, minutes }) => ({ id, name, team, minutes })),
      values: Object.fromEntries(keys.filter((key) => drawn.some((row) => row.values[key] != null)).map((key) => [key, drawn.map((row) => row.values[key] ?? null)])),
    },
  };
}

const tables = new Map<string, LeagueRow[] | null>();
let positionsLoad: Promise<Positions> | null = null;

async function loadTable(tournamentId: number, seasonId: number): Promise<LeagueRow[] | null> {
  const key = `${tournamentId}-${seasonId}`;
  if (tables.has(key)) return tables.get(key)!;
  const { data, error } = await supabase.from('league_stats').select('players').eq('tournament_id', tournamentId).eq('season_id', seasonId).maybeSingle();
  if (error) throw new Error(`No se pudo leer la liga guardada en el dashboard: ${error.message}`);
  const rows = Array.isArray(data?.players) && data.players.length ? (data.players as LeagueRow[]) : null;
  // Si falta no se recuerda: puede bajarse en el dashboard y volver a probar
  if (rows) tables.set(key, rows);
  return rows;
}

function loadPositions(): Promise<Positions> {
  positionsLoad ??= (async () => {
    const { data, error } = await supabase.from('player_general_reports').select('summary_notes').eq('player_id', '__player_positions__').maybeSingle();
    if (error) throw new Error(`No se pudieron leer las posiciones del dashboard: ${error.message}`);
    try { return JSON.parse(data?.summary_notes || '{}') as Positions; } catch { return {}; }
  })();
  positionsLoad.catch(() => { positionsLoad = null; });
  return positionsLoad;
}

const sofascoreId = (informe: PlayerInforme) =>
  informe.sheet.leagueComparisons.find((c) => c.points?.playerId)?.points?.playerId
  || (informe.sheet.sofascoreStats as { playerId?: number }[]).find((s) => s.playerId)?.playerId;

/** La elección ya calculada para guardar en el informe. Las ligas que no se pudieron comparar siguen con el grupo de la ficha. */
export async function buildCompare(informe: PlayerInforme, roleId: string, keys: string[]): Promise<{ compare: NonNullable<PlayerInforme['compare']>; missing: string[] }> {
  const role = ROLES.find((item) => item.id === roleId);
  const playerId = sofascoreId(informe);
  if (!role) throw new Error('Esa posición no existe.');
  if (!playerId) throw new Error('La ficha es vieja y no trae los datos para esto. Descargala de nuevo del dashboard y soltala en Informes.');
  const found = informe.sheet.leagueComparisons.filter((c) => c.playerFound);
  const [positions, ...rows] = await Promise.all([role.codes ? loadPositions() : Promise.resolve({} as Positions), ...found.map((c) => loadTable(c.tournamentId, c.seasonId))]);
  const comparisons: SheetComparison[] = [];
  const missing: string[] = [];
  found.forEach((c, i) => {
    const table = rows[i];
    const next = table && compareWithRole(c, table, positions, playerId, role, keys);
    if (next) comparisons.push(next); else missing.push(`${c.competition} ${c.season}`);
  });
  if (!comparisons.length) {
    throw new Error(role.codes
      ? `No hay suficientes ${role.plural.toLowerCase()} con posición cargada en esa liga. Actualizá las posiciones en Ligas (dashboard) o elegí un grupo más grande.`
      : 'Esa liga no está guardada en el dashboard. Abrila en Ligas, sincronizala y volvé a probar.');
  }
  return { compare: { roleId, plural: role.plural, forSheet: informe.sheet.generatedAt, comparisons }, missing };
}
