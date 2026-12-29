/**
 * Los percentiles de la tabla bruta vienen del dashboard, contra la posición que da Sofascore.
 * Si el jugador tiene informe, valen los del informe (la posición elegida en "Comparar con"):
 * así el bruto, el neto y la Comparativa dicen lo mismo que su informe.
 */
import type { BrutoCell, BrutoRow, ScoutReport } from './scoutGenerator';
import { sheetOf } from './scoutGenerator';

const GROUPS: Record<string, string> = { G: 'arqueros', D: 'defensores', M: 'mediocampistas', F: 'delanteros' };

function alignRow(report: ScoutReport, row: BrutoRow): BrutoRow {
  const informe = (report.informes || []).find((inf) => inf.key === row.key);
  if (!informe || !row.minutes) return row;
  const sheet = sheetOf(informe);
  // La misma temporada que la tabla: se reconoce por los minutos (la ficha puede tener algún partido más)
  const comparison = sheet.leagueComparisons
    .filter((c) => c.playerFound)
    .map((c) => {
      const minutes = sheet.sofascoreStats.find((s) => s.tournamentId === c.tournamentId && s.seasonId === c.seasonId)?.statistics.minutesPlayed || 0;
      return { c, gap: Math.abs(minutes - row.minutes!) / row.minutes! };
    })
    .filter((item) => item.gap <= 0.15)
    .sort((a, b) => a.gap - b.gap)[0]?.c;
  if (!comparison) return row;
  const all = comparison.allMetrics?.length ? comparison.allMetrics : comparison.metrics;
  const group = (comparison.group || GROUPS[comparison.position] || '').toLowerCase() || undefined;
  let changed = false;
  const metrics: Record<string, BrutoCell> = Object.fromEntries(Object.entries(row.metrics).map(([key, cell]) => {
    const percentile = all.find((m) => m.key === key)?.per90?.percentile;
    // Sin puesto en el informe (le faltan minutos): queda el de la tabla
    if (percentile == null || !cell) return [key, cell];
    changed = true;
    return [key, { ...cell, percentile, group }];
  }));
  if (!changed) return row;
  // El puntaje es el promedio de sus percentiles
  const values = Object.values(metrics).map((cell) => cell?.percentile).filter((v): v is number => v != null);
  return { ...row, metrics, score: row.score == null ? row.score : Math.round(values.reduce((a, b) => a + b, 0) / values.length) };
}

/** Las filas de la tabla bruta para mostrar. Para guardar cambios se usan siempre las originales. */
export const shownRows = (report: ScoutReport): BrutoRow[] => (report.bruto?.rows || []).map((row) => alignRow(report, row));
