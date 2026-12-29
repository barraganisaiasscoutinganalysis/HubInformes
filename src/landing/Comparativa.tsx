/**
 * Comparativa entre los jugadores del scouting neto: las métricas que elijas,
 * con el percentil de cada uno frente a los de su puesto en su liga.
 */
import React, { useMemo, useState } from 'react';
import { BarChart3, Check, CircleDot, PieChart, RotateCcw, SlidersHorizontal, Star, Swords } from 'lucide-react';
import type { BrutoCell, BrutoColumn, BrutoRow, ScoutReport } from '../utils/scoutGenerator';
import { updateScoutCompare } from '../utils/scoutGenerator';
import { shownRows } from '../utils/brutoPercentiles';
import { useEditMode } from './Editable';
import { PresetBar } from './Informe';
import { SectionHead } from './SectionHead';
import { MetricHelp, metricHelp } from './MetricHelp';

/** Un color por jugador, en orden fijo (validado para daltónicos sobre el fondo oscuro). */
const PLAYER_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];

interface Player { row: BrutoRow; color: string; short: string }

const metricColumns = (report: ScoutReport) => (report.bruto?.columns || []).filter((col) => !col.key.startsWith('__'));

/** "Gerónimo Spina" → "Spina"; si dos comparten apellido, va con la inicial. */
function shortNames(rows: BrutoRow[]) {
  const last = rows.map((row) => row.name.trim().split(/\s+/).slice(-1)[0] || row.name);
  return rows.map((row, i) => (last.filter((l) => l === last[i]).length > 1 ? `${row.name.trim()[0]}. ${last[i]}` : last[i]));
}

const pct = (cell?: BrutoCell) => (cell && cell.percentile != null ? cell.percentile : null);

/** Tooltip que sigue al mouse. */
interface Tip { x: number; y: number; title: string; lines: string[]; color: string }
function useTip() {
  const [tip, setTip] = useState<Tip | null>(null);
  const bind = (make: () => Omit<Tip, 'x' | 'y'>) => ({
    onMouseMove: (e: React.MouseEvent) => setTip({ ...make(), x: e.clientX, y: e.clientY }),
    onMouseLeave: () => setTip(null),
  });
  const node = tip && (
    <div className="lp-cmp-tip" style={{ left: tip.x, top: tip.y }} role="tooltip">
      <b><i style={{ background: tip.color }} />{tip.title}</b>
      {tip.lines.map((line) => <span key={line}>{line}</span>)}
    </div>
  );
  return { bind, node };
}

function MetricPicker({ report, selected, onClose }: { report: ScoutReport; selected: string[]; onClose: () => void }) {
  const columns = metricColumns(report);
  const set = (keys: string[]) => updateScoutCompare(report.id, { compareMetrics: keys });
  const toggle = (key: string) => set(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]);
  const labelOf = (key: string) => columns.find((col) => col.key === key)?.label || key;
  return (
    <div className="inf-picker lp-cmp-picker">
      <PresetBar report={report} scope="compare" selected={selected} onApply={set} labelOf={labelOf} />
      <div className="inf-picker-group">
        <span className="inf-picker-title">Métricas de la tabla</span>
        <div className="inf-picker-chips">
          {columns.map((col) => (
            <button key={col.key} type="button" aria-pressed={selected.includes(col.key)} onClick={() => toggle(col.key)}>{col.label}</button>
          ))}
        </div>
      </div>
      <div className="inf-picker-actions">
        <span className="inf-picker-hint">Se comparan en el orden en que las marcás. Para sumar otras, agregalas como columna en la tabla del scouting bruto.</span>
        <button type="button" className="ed-chip" onClick={() => updateScoutCompare(report.id, { compareMetrics: undefined })}><RotateCcw /><span>Todas las de la tabla</span></button>
        <button type="button" className="ed-chip is-gold" onClick={onClose}><Check /><span>Listo</span></button>
      </div>
    </div>
  );
}

/** Ranking: el promedio de percentil de cada jugador en las métricas elegidas. */
function AverageChart({ players, columns, tipBind }: { players: Player[]; columns: BrutoColumn[]; tipBind: ReturnType<typeof useTip>['bind'] }) {
  const rows = players
    .map((p) => {
      const values = columns.map((col) => pct(p.row.metrics[col.key])).filter((v): v is number => v != null);
      return { p, avg: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null, n: values.length };
    })
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
  return (
    <figure className="lp-cmp-card lp-cmp-avg">
      <figcaption>
        <b>Promedio de percentil</b>
        <span>En las {columns.length} métricas elegidas</span>
      </figcaption>
      <div className="lp-cmp-bars">
        {rows.map(({ p, avg, n }, i) => (
          <div key={p.row.key} className="lp-cmp-bar-row is-big"
            {...tipBind(() => ({ title: p.row.name, color: p.color, lines: [avg == null ? 'Sin datos en estas métricas' : `Promedio: percentil ${avg}`, `Con datos en ${n} de ${columns.length} métricas`] }))}>
            <span className="lp-cmp-who">{i === 0 && avg != null && <Star className="lp-cmp-star" />}{p.short}</span>
            <span className="lp-cmp-track">
              <span className="lp-cmp-mid" />
              {avg != null && <span className="lp-cmp-fill" style={{ width: `${Math.max(avg, 1.5)}%`, background: p.color }} />}
            </span>
            <span className="lp-cmp-val">{avg ?? '—'}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

/** Una tarjeta por métrica: el percentil de cada jugador, del mejor al peor. */
function MetricChart({ col, players, tipBind }: { col: BrutoColumn; players: Player[]; tipBind: ReturnType<typeof useTip>['bind'] }) {
  const sorted = [...players].sort((a, b) => (pct(b.row.metrics[col.key]) ?? -1) - (pct(a.row.metrics[col.key]) ?? -1));
  return (
    <figure className="lp-cmp-card">
      <figcaption><MetricHelp metric={col.key} name={col.label} lowerIsBetter={col.lowerIsBetter} as="b">{col.label}</MetricHelp>{col.lowerIsBetter && <span>Menos es mejor</span>}</figcaption>
      <div className="lp-cmp-bars">
        {sorted.map((p, i) => {
          const cell = p.row.metrics[col.key];
          const value = pct(cell);
          return (
            <div key={p.row.key} className="lp-cmp-bar-row"
              {...tipBind(() => ({
                title: p.row.name,
                color: p.color,
                lines: value == null
                  ? ['Sin datos en esta métrica']
                  : [`${col.label}: ${cell!.text}`, `Percentil ${value} entre los ${cell!.group || 'de su puesto'}`, [p.row.league, p.row.minutes ? `${p.row.minutes.toLocaleString('es-AR')}'` : ''].filter(Boolean).join(' · ')].filter(Boolean),
              }))}>
              <span className="lp-cmp-who">{i === 0 && value != null && <Star className="lp-cmp-star" />}{p.short}</span>
              <span className="lp-cmp-track">
                <span className="lp-cmp-mid" />
                {value != null && <span className="lp-cmp-fill" style={{ width: `${Math.max(value, 1.5)}%`, background: p.color }} />}
              </span>
              <span className="lp-cmp-val">{value == null ? '—' : <>{cell!.text}<sup>{value}</sup></>}</span>
            </div>
          );
        })}
      </div>
    </figure>
  );
}

/** Tabla: el dato exacto de cada uno, con el fondo más dorado cuanto más alto el percentil. */
function CompareTable({ players, columns }: { players: Player[]; columns: BrutoColumn[] }) {
  const best = Object.fromEntries(columns.map((col) => [col.key, Math.max(-1, ...players.map((p) => pct(p.row.metrics[col.key]) ?? -1))]));
  return (
    <div className="lp-cmp-table-wrap">
      <table className="lp-cmp-table">
        <thead>
          <tr>
            <th scope="col">Jugador</th>
            {columns.map((col) => <th key={col.key} scope="col"><MetricHelp metric={col.key} name={col.label} lowerIsBetter={col.lowerIsBetter}>{col.label}</MetricHelp></th>)}
          </tr>
        </thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.row.key}>
              <th scope="row"><i style={{ background: p.color }} />{p.row.name}</th>
              {columns.map((col) => {
                const cell = p.row.metrics[col.key];
                const value = pct(cell);
                const top = value != null && value === best[col.key];
                return (
                  <td key={col.key} className={top ? 'is-top' : undefined}
                    style={value != null ? { background: `rgba(249, 189, 64, ${(0.04 + (value / 100) * 0.34).toFixed(3)})` } : undefined}>
                    {value == null ? <span className="lp-cmp-none">—</span> : <>{cell!.text}<sup>{value}</sup></>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Bind = ReturnType<typeof useTip>['bind'];
type Style = 'bars' | 'dots' | 'pizza' | 'duel';
const STYLES: { id: Style; label: string; hint: string; Icon: typeof BarChart3 }[] = [
  { id: 'bars', label: 'Barras', hint: 'Una tarjeta por métrica, del mejor al peor', Icon: BarChart3 },
  { id: 'dots', label: 'Puntos', hint: 'Todas las métricas en un solo gráfico', Icon: CircleDot },
  { id: 'pizza', label: 'Pizza', hint: 'El perfil de cada jugador', Icon: PieChart },
  { id: 'duel', label: 'Cara a cara', hint: 'Dos jugadores, métrica por métrica', Icon: Swords },
];

const average = (p: Player, columns: BrutoColumn[]) => {
  const values = columns.map((col) => pct(p.row.metrics[col.key])).filter((v): v is number => v != null);
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
};

const tipFor = (p: Player, col: BrutoColumn): Omit<Tip, 'x' | 'y'> => {
  const cell = p.row.metrics[col.key];
  const value = pct(cell);
  return {
    title: p.row.name,
    color: p.color,
    lines: value == null
      ? [`${col.label}: sin datos`]
      : [`${col.label}: ${cell!.text}`, `Percentil ${value} entre los ${cell!.group || 'de su puesto'}`, [p.row.league, p.row.minutes ? `${p.row.minutes.toLocaleString('es-AR')}'` : ''].filter(Boolean).join(' · ')].filter(Boolean),
  };
};

/** Puntos: cada métrica es un renglón de 0 a 100 y cada jugador un punto de su color. */
function DotChart({ players, columns, tipBind }: { players: Player[]; columns: BrutoColumn[]; tipBind: Bind }) {
  return (
    <figure className="lp-cmp-card lp-cmp-dots">
      <figcaption><b>Percentil por métrica</b><span>Más a la derecha, mejor</span></figcaption>
      <div className="lp-cmp-dots-head" aria-hidden="true">
        <span />
        <span className="lp-cmp-dots-scale">{[0, 25, 50, 75, 100].map((n) => <i key={n} style={{ left: `${n}%` }}>{n}</i>)}</span>
        <span>Mejor</span>
      </div>
      {columns.map((col) => {
        const ranked = players
          .map((p) => ({ p, value: pct(p.row.metrics[col.key]) }))
          .filter((x): x is { p: Player; value: number } => x.value != null)
          .sort((a, b) => b.value - a.value);
        const best = ranked[0];
        return (
          <div key={col.key} className="lp-cmp-dots-row">
            <MetricHelp metric={col.key} name={col.label} lowerIsBetter={col.lowerIsBetter} className="lp-cmp-dots-label">{col.label}</MetricHelp>
            <span className="lp-cmp-dots-track">
              {[25, 50, 75].map((n) => <i key={n} className={n === 50 ? 'is-mid' : undefined} style={{ left: `${n}%` }} />)}
              {/* El mejor va arriba de todo para que no lo tape otro punto */}
              {[...ranked].reverse().map(({ p, value }) => (
                <span key={p.row.key} className="lp-cmp-dot-mark" style={{ left: `${value}%`, background: p.color }} {...tipBind(() => tipFor(p, col))} />
              ))}
            </span>
            <span className="lp-cmp-dots-best">
              {best ? <><i style={{ background: best.p.color }} />{best.p.short}<b>{best.p.row.metrics[col.key]!.text}</b></> : '—'}
            </span>
          </div>
        );
      })}
    </figure>
  );
}

/** Divide un texto en renglones cortos para las etiquetas de la pizza. */
function wrapLabel(text: string, max = 13) {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + word).length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.slice(0, 3);
}

/** Pizza: el perfil de un jugador; cada porción es una métrica y llega tan lejos como su percentil. */
function PizzaChart({ p, columns, tipBind }: { p: Player; columns: BrutoColumn[]; tipBind: Bind }) {
  const size = 330, c = size / 2, inner = 16, outer = 108;
  const n = columns.length;
  const step = (Math.PI * 2) / n;
  const gap = n > 1 ? 0.025 : 0;
  const pt = (r: number, a: number) => `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  const slice = (r: number, a0: number, a1: number) =>
    `M ${pt(inner, a0)} L ${pt(r, a0)} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${pt(r, a1)} L ${pt(inner, a1)} A ${inner} ${inner} 0 0 0 ${pt(inner, a0)} Z`;
  const avg = average(p, columns);
  return (
    <figure className="lp-cmp-card lp-cmp-pizza">
      <figcaption className="lp-cmp-pizza-head">
        {p.row.photo ? <img src={p.row.photo} alt="" style={{ borderColor: p.color }} /> : <span className="lp-cmp-dot" style={{ background: p.color }} />}
        <span>
          <b>{p.row.name}</b>
          <em>{[p.row.club ?? p.row.team.split(' · ')[0], p.row.minutes ? `${p.row.minutes.toLocaleString('es-AR')}'` : ''].filter(Boolean).join(' · ')}</em>
        </span>
        <strong title="Promedio de percentil">{avg ?? '—'}</strong>
      </figcaption>
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Perfil de ${p.row.name}`}>
        {[25, 50, 75, 100].map((ring) => (
          <circle key={ring} cx={c} cy={c} r={inner + ((outer - inner) * ring) / 100} className={ring === 50 ? 'is-mid' : undefined} />
        ))}
        {columns.map((col, i) => {
          const a0 = -Math.PI / 2 + i * step + gap;
          const a1 = -Math.PI / 2 + (i + 1) * step - gap;
          const mid = (a0 + a1) / 2;
          const value = pct(p.row.metrics[col.key]);
          const r = inner + ((outer - inner) * (value ?? 0)) / 100;
          const lx = c + (outer + 16) * Math.cos(mid);
          const ly = c + (outer + 16) * Math.sin(mid);
          const anchor = Math.abs(Math.cos(mid)) < 0.25 ? 'middle' : Math.cos(mid) > 0 ? 'start' : 'end';
          const lines = wrapLabel(col.label);
          const vx = c + (Math.max(r, inner + 26) - 12) * Math.cos(mid);
          const vy = c + (Math.max(r, inner + 26) - 12) * Math.sin(mid);
          return (
            <g key={col.key} {...tipBind(() => { const tip = tipFor(p, col); const help = metricHelp(col.key); return help ? { ...tip, lines: [...tip.lines, help] } : tip; })}>
              <path d={slice(outer, a0, a1)} className="lp-cmp-pizza-bg" />
              {value != null && <path d={slice(Math.max(r, inner + 2), a0, a1)} fill={p.color} />}
              {value != null && <text x={vx} y={vy} className="lp-cmp-pizza-val" textAnchor="middle" dominantBaseline="central">{value}</text>}
              <text x={lx} y={ly - ((lines.length - 1) * 12.5) / 2} textAnchor={anchor} className="lp-cmp-pizza-label">
                {lines.map((line, k) => <tspan key={k} x={lx} dy={k === 0 ? 0 : 12.5}>{line}</tspan>)}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/** Cara a cara: dos jugadores enfrentados, métrica por métrica. */
function DuelChart({ players, columns, tipBind }: { players: Player[]; columns: BrutoColumn[]; tipBind: Bind }) {
  const ranked = [...players].sort((a, b) => (average(b, columns) ?? -1) - (average(a, columns) ?? -1));
  const [leftKey, setLeftKey] = useState(ranked[0]?.row.key);
  const [rightKey, setRightKey] = useState(ranked[1]?.row.key);
  const left = players.find((p) => p.row.key === leftKey) || ranked[0];
  const right = players.find((p) => p.row.key === rightKey && p.row.key !== left?.row.key) || ranked.find((p) => p.row.key !== left?.row.key);
  if (!left || !right) return null;
  let wins = [0, 0];
  for (const col of columns) {
    const a = pct(left.row.metrics[col.key]);
    const b = pct(right.row.metrics[col.key]);
    if (a != null && (b == null || a > b)) wins[0] += 1;
    else if (b != null && (a == null || b > a)) wins[1] += 1;
  }
  const side = (p: Player, value: string, onChange: (key: string) => void, other: Player, align: 'left' | 'right') => (
    <label className={`lp-cmp-duel-pick is-${align}`}>
      {p.row.photo ? <img src={p.row.photo} alt="" style={{ borderColor: p.color }} /> : <span className="lp-cmp-dot" style={{ background: p.color }} />}
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={align === 'left' ? 'Jugador de la izquierda' : 'Jugador de la derecha'}>
        {players.filter((x) => x.row.key !== other.row.key).map((x) => <option key={x.row.key} value={x.row.key}>{x.row.name}</option>)}
      </select>
      <b>{wins[align === 'left' ? 0 : 1]}</b>
    </label>
  );
  return (
    <figure className="lp-cmp-card lp-cmp-duel">
      <div className="lp-cmp-duel-head">
        {side(left, left.row.key, setLeftKey, right, 'left')}
        <span className="lp-cmp-duel-vs">métricas<br />ganadas</span>
        {side(right, right.row.key, setRightKey, left, 'right')}
      </div>
      {columns.map((col) => {
        const a = pct(left.row.metrics[col.key]);
        const b = pct(right.row.metrics[col.key]);
        return (
          <div key={col.key} className="lp-cmp-duel-row">
            <span className={`lp-cmp-duel-val${a != null && (b == null || a > b) ? ' is-win' : ''}`}>
              {a == null ? '—' : <>{left.row.metrics[col.key]!.text}<sup>{a}</sup></>}
            </span>
            <span className="lp-cmp-duel-track is-left" {...tipBind(() => tipFor(left, col))}>
              {a != null && <span style={{ width: `${Math.max(a, 1.5)}%`, background: left.color }} />}
            </span>
            <MetricHelp metric={col.key} name={col.label} lowerIsBetter={col.lowerIsBetter} className="lp-cmp-duel-label">{col.label}</MetricHelp>
            <span className="lp-cmp-duel-track" {...tipBind(() => tipFor(right, col))}>
              {b != null && <span style={{ width: `${Math.max(b, 1.5)}%`, background: right.color }} />}
            </span>
            <span className={`lp-cmp-duel-val${b != null && (a == null || b > a) ? ' is-win' : ''}`}>
              {b == null ? '—' : <>{right.row.metrics[col.key]!.text}<sup>{b}</sup></>}
            </span>
          </div>
        );
      })}
    </figure>
  );
}

export function Comparativa({ report, number = '05' }: { report: ScoutReport; number?: string }) {
  const edit = useEditMode();
  const [picking, setPicking] = useState(false);
  const { bind, node: tip } = useTip();
  const [localStyle, setLocalStyle] = useState<Style | null>(null);
  const style: Style = (edit ? null : localStyle) || report.compareStyle || 'bars';
  const chooseStyle = (next: Style) => {
    if (edit) updateScoutCompare(report.id, { compareStyle: next });
    else setLocalStyle(next);
  };
  const rows = shownRows(report);
  const allColumns = metricColumns(report);
  const picked = (report.neto || []).map((pick) => rows.find((row) => row.key === pick.key)).filter((row): row is BrutoRow => Boolean(row));
  const shorts = useMemo(() => shortNames(picked), [picked.map((r) => r.name).join('|')]);
  // El color va con el jugador (su lugar en el neto), no con su posición en un gráfico
  const everyone: Player[] = picked.map((row, i) => ({ row, color: PLAYER_COLORS[i % PLAYER_COLORS.length], short: shorts[i] }));
  const hidden = new Set(report.compareHidden || []);
  const [localHidden, setLocalHidden] = useState<Set<string> | null>(null);
  const off = edit ? hidden : (localHidden ?? hidden);
  const players = everyone.filter((p) => !off.has(p.row.key));
  const selected = report.compareMetrics ? report.compareMetrics.filter((key) => allColumns.some((col) => col.key === key)) : allColumns.map((col) => col.key);
  const columns = selected.map((key) => allColumns.find((col) => col.key === key)!).filter(Boolean);

  if (picked.length < 2 || allColumns.length === 0) {
    if (!edit) return null;
    return (
      <section className="lp-section" id="comparativa">
        <SectionHead number={number} title="Comparativa">Los jugadores del neto, frente a frente</SectionHead>
        <div className="lp-upcoming">Sumá al menos dos jugadores al scouting neto para compararlos.</div>
      </section>
    );
  }

  const toggle = (key: string) => {
    const next = new Set(off);
    if (next.has(key)) next.delete(key); else next.add(key);
    if (edit) updateScoutCompare(report.id, { compareHidden: [...next] });
    else setLocalHidden(next);
  };

  return (
    <section className="lp-section" id="comparativa">
      <SectionHead number={number} title="Comparativa">
        Percentil de cada jugador frente a los de su puesto en su propia liga
      </SectionHead>

      <div className="lp-cmp-bar">
        <div className="lp-cmp-legend" role="group" aria-label="Jugadores comparados">
          {everyone.map((p) => (
            <button key={p.row.key} type="button" aria-pressed={!off.has(p.row.key)} onClick={() => toggle(p.row.key)}
              title={off.has(p.row.key) ? `Sumar a ${p.row.name}` : `Sacar a ${p.row.name} de la comparación`}>
              {p.row.photo ? <img src={p.row.photo} alt="" style={{ borderColor: p.color }} /> : <span className="lp-cmp-dot" style={{ background: p.color }} />}
              <span>{p.row.name}</span>
            </button>
          ))}
        </div>
        {edit && (
          <button type="button" className="ed-chip" aria-pressed={picking} onClick={() => setPicking((open) => !open)}>
            <SlidersHorizontal /><span>Elegir métricas</span>
          </button>
        )}
      </div>
      {edit && picking && <MetricPicker report={report} selected={selected} onClose={() => setPicking(false)} />}

      {players.length === 0 || columns.length === 0 ? (
        <div className="lp-upcoming">{columns.length === 0 ? 'Elegí al menos una métrica para comparar.' : 'Tocá un jugador de arriba para sumarlo a la comparación.'}</div>
      ) : (
        <>
          <div className="lp-cmp-styles" role="radiogroup" aria-label="Estilo de los gráficos">
            {STYLES.map(({ id, label, hint, Icon }) => (
              <button key={id} type="button" role="radio" aria-checked={style === id} title={hint} onClick={() => chooseStyle(id)}>
                <Icon /><span>{label}</span>
              </button>
            ))}
            {edit && <span className="lp-cmp-styles-hint">El que dejes marcado es con el que abre; el club igual puede cambiarlo.</span>}
          </div>
          {style === 'bars' && (
            <div className="lp-cmp-grid">
              <AverageChart players={players} columns={columns} tipBind={bind} />
              {columns.map((col) => <MetricChart key={col.key} col={col} players={players} tipBind={bind} />)}
            </div>
          )}
          {style === 'dots' && (
            <div className="lp-cmp-stack">
              <DotChart players={players} columns={columns} tipBind={bind} />
              <AverageChart players={players} columns={columns} tipBind={bind} />
            </div>
          )}
          {style === 'pizza' && (
            <div className="lp-cmp-grid is-pizza">
              {players.map((p) => <PizzaChart key={p.row.key} p={p} columns={columns} tipBind={bind} />)}
            </div>
          )}
          {style === 'duel' && (
            players.length < 2
              ? <div className="lp-upcoming">Hacen falta dos jugadores para el cara a cara.</div>
              : <DuelChart players={players} columns={columns} tipBind={bind} />
          )}
          <p className="lp-cmp-note">
            {style === 'pizza'
              ? 'Cada porción es una métrica y llega tan lejos como su percentil (0 en el centro, 100 en el borde); el círculo punteado marca la mitad.'
              : 'Todo se mide en percentil (0 a 100) y la línea punteada marca la mitad: a la derecha está por encima de la mayoría de su puesto.'}
            Cada jugador se compara con los de <b>su</b> liga, así que un percentil alto en una liga más floja no vale lo mismo que en una más fuerte.
          </p>
          <CompareTable players={players} columns={columns} />
        </>
      )}
      {tip}
    </section>
  );
}
