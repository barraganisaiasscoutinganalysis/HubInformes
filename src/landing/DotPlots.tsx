import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SheetLeaguePoints } from '../utils/scoutGenerator';
import { MetricHelp } from './MetricHelp';

/** Más filas que estas ya no se leen de un vistazo. */
export const MAX_DOT_METRICS = 6;

interface DotMetric { key: string; shown: string; label: string; lowerIsBetter: boolean; isRate: boolean }
interface Dot { id: number; name: string; team: string; value: number; rank: number | null; x: number; y: number }

const PAD = 14;
const TOP = 24;
const BAND = 64;
const HEIGHT = TOP + BAND + 24;
const MID = TOP + BAND / 2;

/** Ubica los puntos por su valor y separa en vertical los que caen en el mismo lugar. */
function layout(points: SheetLeaguePoints, metric: DotMetric, per90: boolean, minMinutes: number, width: number) {
  const raw = points.values[metric.key] || [];
  const rows = points.players.flatMap((player, i) => {
    const total = raw[i];
    if (total == null || (per90 && !metric.isRate && !player.minutes)) return [];
    return [{ ...player, value: per90 && !metric.isRate ? (total / player.minutes) * 90 : total }];
  });
  if (rows.length < 2) return null;
  const sign = metric.lowerIsBetter ? 1 : -1;
  rows.sort((a, b) => sign * (a.value - b.value));
  // El jugador puede tener menos minutos que el mínimo: se lo dibuja, pero no entra en el puesto ni en el promedio
  const pool = rows.filter((row) => row.minutes >= minMinutes);
  if (pool.length === 0) return null;
  const values = rows.map((row) => row.value);
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  // A la derecha, siempre lo mejor
  const scale = (value: number) => {
    const t = (value - min) / span;
    return PAD + (metric.lowerIsBetter ? 1 - t : t) * (width - PAD * 2);
  };
  const r = width < 480 ? 3 : 4;
  const gap = r * 2 + 1;
  const slots: number[] = [0];
  for (let y = gap / 2; y <= BAND / 2 - r; y += gap / 2) slots.push(y, -y);
  const placed: { x: number; y: number }[] = [];
  const dots: Dot[] = rows.map((row) => {
    const x = scale(row.value);
    const near = placed.filter((p) => Math.abs(p.x - x) < gap);
    const free = slots.find((slot) => near.every((p) => (p.x - x) ** 2 + (p.y - slot) ** 2 >= gap * gap - 0.01));
    // Si muchos comparten valor (por ejemplo, 0 goles) y no queda lugar, se encima dentro de la franja
    const y = free ?? slots[near.length % slots.length];
    placed.push({ x, y });
    const rank = pool.findIndex((p) => p.id === row.id);
    return { id: row.id, name: row.name, team: row.team, value: row.value, rank: rank >= 0 ? rank + 1 : null, x, y: MID + y };
  });
  const average = pool.reduce((sum, row) => sum + row.value, 0) / pool.length;
  const tied = pool.filter((row) => row.value === pool[0].value).length;
  return { dots, r, count: pool.length, tied, leader: dots.find((dot) => dot.id === pool[0].id)!, averageX: scale(average), average };
}

/** El texto se corre hacia adentro cerca de los bordes. */
const anchorAt = (x: number, width: number, text: string) => {
  const half = text.length * 3.9;
  return x - half < 2 ? { x: 2, textAnchor: 'start' as const } : x + half > width - 2 ? { x: width - 2, textAnchor: 'end' as const } : { x, textAnchor: 'middle' as const };
};

function DotRow({ points, metric, per90, minMinutes, width, playerName, format, active, onActive }: {
  points: SheetLeaguePoints;
  metric: DotMetric;
  per90: boolean;
  minMinutes: number;
  width: number;
  playerName: string;
  format: (value: number, key: string, per90: boolean) => string;
  active: number | null;
  onActive: (id: number | null) => void;
}) {
  const data = useMemo(() => layout(points, metric, per90, minMinutes, width), [points, metric.key, metric.lowerIsBetter, metric.isRate, per90, minMinutes, width]);
  const [here, setHere] = useState(false);
  if (!data) return null;
  const { dots, r, count, tied, leader, average, averageX } = data;
  const scaled = per90 && !metric.isRate;
  const show = (value: number) => format(value, metric.key, scaled);
  const me = dots.find((dot) => dot.id === points.playerId);
  const isLeader = me?.id === leader.id;
  const hovered = active == null ? undefined : dots.find((dot) => dot.id === active);

  const pick = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * width;
    const py = ((event.clientY - box.top) / box.height) * HEIGHT;
    let best: Dot | undefined;
    let distance = 22 ** 2;
    for (const dot of dots) {
      const d = (dot.x - px) ** 2 + (dot.y - py) ** 2;
      if (d < distance) { best = dot; distance = d; }
    }
    setHere(Boolean(best));
    onActive(best?.id ?? null);
  };
  const leave = () => { setHere(false); onActive(null); };
  // Con el teclado se recorre el ranking: derecha es mejor
  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? -1 : event.key === 'ArrowLeft' ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    const from = dots.findIndex((dot) => dot.id === (active ?? points.playerId));
    setHere(true);
    onActive(dots[Math.max(0, Math.min(dots.length - 1, from + step))].id);
  };

  const meText = me ? `${playerName} · ${show(me.value)}` : '';
  const leaderText = `${tied > 1 ? `${tied} empatados en el 1º` : isLeader ? 'Es el mejor' : `El mejor: ${leader.name}`} · ${show(leader.value)}`;
  const averageText = `Prom. ${show(average)}`;
  const leaderAt = anchorAt(leader.x, width, leaderText);
  const leaderStart = leaderAt.textAnchor === 'end' ? leaderAt.x - leaderText.length * 7.8 : leaderAt.textAnchor === 'middle' ? leaderAt.x - leaderText.length * 3.9 : leaderAt.x;
  const averageFits = averageX + averageText.length * 3.9 + 10 < leaderStart || averageX - averageText.length * 3.9 - 10 > leaderStart + leaderText.length * 7.8;
  const tipX = hovered ? Math.max(100, Math.min(width - 100, hovered.x)) : 0;

  return (
    <div className="inf-dot-row">
      <div className="inf-dot-head">
        <MetricHelp metric={metric.shown} name={metric.label} lowerIsBetter={metric.lowerIsBetter} className="inf-dot-name">{metric.label}</MetricHelp>
        <span>{me?.rank ? <><b>{me.rank}º</b> de {count}</> : me ? 'Sin puesto: le faltan minutos' : 'Sin datos'}</span>
        {metric.lowerIsBetter && <small>Menos es mejor</small>}
      </div>
      <div className="inf-dot-plot">
        <svg
          viewBox={`0 0 ${width} ${HEIGHT}`}
          width={width}
          height={HEIGHT}
          role="img"
          tabIndex={0}
          aria-label={`${metric.label}. ${me ? `${playerName}: ${show(me.value)}${me.rank ? `, ${me.rank}º de ${count}` : ''}. ` : ''}${leaderText}. Promedio: ${show(average)}.`}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={(event) => { if (event.pointerType === 'mouse') leave(); }}
          onKeyDown={onKeyDown}
          onBlur={leave}
        >
          <line className="inf-dot-axis" x1={PAD} x2={width - PAD} y1={TOP + BAND + 2} y2={TOP + BAND + 2} />
          <line className="inf-dot-avg" x1={averageX} x2={averageX} y1={TOP - 2} y2={TOP + BAND + 2} />
          {dots.map((dot) => dot.id !== me?.id && (tied > 1 || dot.id !== leader.id) && <circle key={dot.id} className="inf-dot" cx={dot.x} cy={dot.y} r={r} />)}
          {!isLeader && tied === 1 && <circle className="inf-dot is-leader" cx={leader.x} cy={leader.y} r={r + 2} />}
          {me && <line className="inf-dot-stem" x1={me.x} x2={me.x} y1={TOP - 5} y2={me.y} />}
          {me && <circle className="inf-dot is-me" cx={me.x} cy={me.y} r={r + 4} />}
          {hovered && <circle className="inf-dot-ring" cx={hovered.x} cy={hovered.y} r={(hovered.id === me?.id ? r + 4 : hovered.id === leader.id ? r + 2 : r) + 3} />}
          {me && <text className="inf-dot-label is-me" y={TOP - 10} {...anchorAt(me.x, width, meText)}>{meText}</text>}
          <text className="inf-dot-label" y={HEIGHT - 5} {...leaderAt}>{leaderText}</text>
          {averageFits && <text className="inf-dot-label is-avg" y={HEIGHT - 5} {...anchorAt(averageX, width, averageText)}>{averageText}</text>}
        </svg>
        {here && hovered && (
          <div className="inf-dot-tip" style={{ left: tipX, top: hovered.y - 14 }} role="status">
            <b>{hovered.name}</b>
            <span>{hovered.team}</span>
            <span>{show(hovered.value)}{scaled ? " cada 90'" : ''}{hovered.rank ? ` · ${hovered.rank}º de ${count}` : ''}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/** Cada punto es un jugador de la liga: el del informe en dorado y el mejor en blanco. */
export function DotPlots({ points, metrics, per90, minMinutes, playerName, group, format }: {
  points: SheetLeaguePoints;
  metrics: DotMetric[];
  per90: boolean;
  minMinutes: number;
  playerName: string;
  group: string;
  format: (value: number, key: string, per90: boolean) => string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  /** El mismo jugador se marca en todas las métricas a la vez. */
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const measure = () => setWidth(Math.round((el.querySelector('.inf-dot-plot') ?? el.querySelector('.inf-dot-probe'))?.clientWidth || 0));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="inf-dots-body" ref={host}>
      <div className="inf-dots-key">
        <span><i className="is-me" />{playerName}</span>
        <span><i className="is-leader" />El mejor</span>
        <span><i />Los demás {group}</span>
        <em>Más a la derecha, mejor. Pasá el mouse o tocá un punto para ver quién es.</em>
      </div>
      <div className="inf-dot-row is-probe" aria-hidden="true"><div /><div className="inf-dot-probe" /></div>
      {width > 0 && metrics.map((metric) => (
        <DotRow
          key={metric.key}
          points={points}
          metric={metric}
          per90={per90}
          minMinutes={minMinutes}
          width={width}
          playerName={playerName}
          format={format}
          active={active}
          onActive={setActive}
        />
      ))}
    </div>
  );
}
