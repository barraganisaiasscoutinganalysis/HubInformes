import React, { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, RotateCcw, SlidersHorizontal, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import type { BrutoRow, ContextNationality, NetoPick, ScoutReport } from '../utils/scoutGenerator';
import { getCountryCode } from '../utils/countryFlags';
import { updateScoutBruto, updateScoutNeto, updateScoutNetoMetrics } from '../utils/scoutGenerator';
import { PresetBar } from './Informe';
import { Editable, useEditMode } from './Editable';
import { SectionHead } from './SectionHead';
import { LeagueLabel, PlayerPhoto } from './PlayerBits';

const tier = (percentile: number | null) =>
  percentile === null ? 'none' : percentile >= 80 ? 'elite' : percentile >= 60 ? 'good' : percentile >= 40 ? 'average' : 'low';

const clubOf = (row: BrutoRow) => row.club ?? row.team.split(' · ')[0] ?? '';
const leagueOf = (row: BrutoRow) => row.league ?? row.team.split(' · ').slice(1).join(' · ');

/** Columnas de métricas de la tabla bruta (sin el puntaje). */
const metricColumns = (report: ScoutReport) => (report.bruto?.columns || []).filter((col) => !col.key.startsWith('__'));

/** Las métricas que muestran todas las tarjetas: las elegidas o, si no, las 3 primeras de la tabla. */
function netoKeys(report: ScoutReport) {
  const columns = metricColumns(report);
  const chosen = (report.netoMetrics || []).filter((key) => columns.some((col) => col.key === key));
  return report.netoMetrics ? chosen : columns.slice(0, 3).map((col) => col.key);
}

function cardMetrics(report: ScoutReport, row: BrutoRow) {
  const columns = metricColumns(report);
  return netoKeys(report).map((key) => ({ col: columns.find((col) => col.key === key)!, cell: row.metrics[key] }));
}

/** Elegir qué métricas muestran las tarjetas (iguales para todos, así se comparan). */
function NetoMetricPicker({ report, onClose }: { report: ScoutReport; onClose: () => void }) {
  const columns = metricColumns(report);
  const selected = netoKeys(report);
  const set = (keys: string[]) => updateScoutNetoMetrics(report.id, keys);
  const toggle = (key: string) => set(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]);
  const labelOf = (key: string) => columns.find((col) => col.key === key)?.label || key;
  return (
    <div className="inf-picker lp-neto-picker">
      <PresetBar report={report} scope="neto" selected={selected} onApply={set} labelOf={labelOf} />
      <div className="inf-picker-group">
        <span className="inf-picker-title">Métricas de la tabla</span>
        <div className="inf-picker-chips">
          {columns.map((col) => (
            <button key={col.key} type="button" aria-pressed={selected.includes(col.key)} onClick={() => toggle(col.key)}>{col.label}</button>
          ))}
        </div>
      </div>
      <div className="inf-picker-actions">
        <span className="inf-picker-hint">Todas las tarjetas muestran las mismas, en el orden en que las marcás. Para sumar otras, agregalas como columna en la tabla del scouting bruto.</span>
        <button type="button" className="ed-chip" onClick={() => updateScoutNetoMetrics(report.id, undefined)}><RotateCcw /><span>Volver a las 3 primeras</span></button>
        <button type="button" className="ed-chip is-gold" onClick={onClose}><Check /><span>Listo</span></button>
      </div>
    </div>
  );
}

/** Un dato del meta es un país si no tiene números y se reconoce como tal ("Argentina", "Uruguay"). */
const countryOf = (part: string) => (/\d/.test(part) ? null : getCountryCode(part.trim()));

function Flags({ list, onChange }: { list: ContextNationality[]; onChange: (next: ContextNationality[]) => void }) {
  const edit = useEditMode();
  const [text, setText] = useState('');
  const add = () => {
    const typed = text.trim();
    if (!typed) return;
    const code = getCountryCode(typed);
    if (code === 'un') {
      toast.error(`No reconozco "${typed}". Probá con el país en español o su código (uy).`);
      return;
    }
    if (!list.some((item) => item.code === code)) {
      onChange([...list, { code, name: typed.length <= 3 ? typed.toUpperCase() : typed.charAt(0).toUpperCase() + typed.slice(1) }]);
    }
    setText('');
  };
  if (!edit && list.length === 0) return null;
  return (
    <span className="lp-neto-flags">
      {list.map((item) => (
        <span key={item.code} className="lp-neto-flag" title={item.name}>
          <span className={`fi fi-${item.code}`} />
          {edit && (
            <button type="button" title={`Sacar ${item.name}`} onClick={() => onChange(list.filter((other) => other.code !== item.code))}><X /></button>
          )}
        </span>
      ))}
      {edit && (
        <input
          className="lp-neto-flag-add"
          value={text}
          placeholder="+ país"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          onBlur={add}
        />
      )}
    </span>
  );
}

function NetoCard({ report, row, pick, index, total }: { report: ScoutReport; row: BrutoRow; pick: NetoPick; index: number; total: number }) {
  const edit = useEditMode();
  const change = (fn: (neto: NetoPick[]) => NetoPick[]) => updateScoutNeto(report.id, fn);
  const move = (delta: number) => change((neto) => {
    const next = [...neto];
    const from = next.findIndex((item) => item.key === pick.key);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= next.length) return neto;
    [next[from], next[to]] = [next[to], next[from]];
    return next;
  });
  const club = clubOf(row);
  const league = leagueOf(row);
  const updateRow = (patch: Partial<BrutoRow>) =>
    updateScoutBruto(report.id, (t) => ({ ...t, rows: t.rows.map((r) => (r.key === row.key ? { ...r, ...patch } : r)) }));
  // El puesto es lo primero del meta ("Central · 23 años · …"): se edita aparte y la tabla lo sigue
  // El valor de mercado ("€515 mil") va en su propio renglón, debajo del puesto
  const [position = '', ...rest] = row.meta.split(' · ');
  const others = rest.join(' · ');
  const value = (others.match(/[€$£]\s*[\d.,]+(?:\s*(?:mil(?:lones)?|mill\.?|M|K))?/i)?.[0] || '').trim();
  // Lo que queda sin el precio, sin separadores sueltos ni espacios de más
  const otherParts = (value ? others.replace(value, ' ') : others)
    .split('·')
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  // Los países escritos se muestran como bandera, no como texto
  const isCountry = (part: string) => { const code = countryOf(part); return Boolean(code && code !== 'un'); };
  const details = otherParts.filter((part) => !isCountry(part)).join(' · ');
  const nationalities: ContextNationality[] = row.nationalities ?? otherParts
    .filter(isCountry)
    .map((part) => ({ code: countryOf(part)!, name: part }));
  const setMeta = (next: { position?: string; details?: string; value?: string }) => {
    const parts = [next.position ?? position, next.details ?? details, next.value ?? value];
    // Al editar se guardan las banderas aparte, así no dependen más del texto
    updateRow({ meta: parts.map((part) => part.trim()).filter(Boolean).join(' · '), nationalities });
  };

  return (
    <article className="lp-neto-card">
      {edit && (
        <div className="lp-neto-tools">
          <button type="button" title="Mover antes" disabled={index === 0} onClick={() => move(-1)}><ChevronLeft /></button>
          <button type="button" title="Mover después" disabled={index === total - 1} onClick={() => move(1)}><ChevronRight /></button>
          <button type="button" title="Sacar del scouting neto" onClick={() => change((neto) => neto.filter((item) => item.key !== pick.key))}><X /></button>
        </div>
      )}
      <div className="lp-neto-top">
        <span className="lp-neto-num">{String(index + 1).padStart(2, '0')}</span>
        <PlayerPhoto className="lp-neto-photo" src={row.photo} onChange={(photo) => updateRow({ photo })} />
      </div>
      <h3 className="lp-neto-name">{row.name}</h3>
      <div className="lp-neto-meta">
        <Editable className="lp-neto-pos" value={position} placeholder="Puesto" onChange={(next) => setMeta({ position: next })} />
        {(edit || details) && (
          <>
            <span className="lp-sep"> · </span>
            <Editable value={details} placeholder="Edad · altura" onChange={(next) => setMeta({ details: next })} />
          </>
        )}
        <Flags list={nationalities} onChange={(next) => updateRow({ nationalities: next })} />
      </div>
      {(edit || value) && (
        <Editable as="div" className="lp-neto-price" value={value} placeholder="Valor de mercado (€…)" onChange={(next) => setMeta({ value: next })} />
      )}
      {(club || league) && (
        <div className="lp-neto-team">
          {row.crest && <img src={row.crest} alt="" />}
          <span>{club}{club && league && ' · '}<LeagueLabel league={league} /></span>
        </div>
      )}

      <div className="lp-neto-stats">
        <div>
          <span className="lp-neto-label">Min</span>
          <b className="lp-neto-min">{row.minutes != null ? row.minutes.toLocaleString('es-AR') : '—'}</b>
        </div>
        {(edit || row.height) && (
          <div>
            <span className="lp-neto-label">Altura</span>
            <Editable className="lp-neto-value" value={row.height || ''} placeholder="1,85 m" onChange={(height) => updateRow({ height: height || undefined })} />
          </div>
        )}
        {(edit || row.foot) && (
          <div>
            <span className="lp-neto-label">Pierna</span>
            <Editable className="lp-neto-value" value={row.foot || ''} placeholder="Derecha" onChange={(foot) => updateRow({ foot: foot || undefined })} />
          </div>
        )}
      </div>

      {cardMetrics(report, row).length > 0 && (
        <ul className="lp-neto-best">
          {cardMetrics(report, row).map(({ col, cell }) => (
            <li key={col.key} data-tier={tier(cell?.percentile ?? null)}>
              <span>{col.label}</span>
              <b>{cell?.text || '—'}</b>
              {cell?.percentile != null && <sup>{cell.percentile}</sup>}
            </li>
          ))}
        </ul>
      )}


      {(edit || pick.review) && (
        <Editable
          as="p"
          className="lp-neto-review"
          multiline
          value={pick.review}
          placeholder="Escribí una breve reseña…"
          onChange={(review) => change((neto) => neto.map((item) => (item.key === pick.key ? { ...item, review } : item)))}
        />
      )}
    </article>
  );
}

export function Neto({ report }: { report: ScoutReport }) {
  const edit = useEditMode();
  const rows = report.bruto?.rows || [];
  // Solo los que siguen en la tabla bruta
  const picks = (report.neto || []).filter((pick) => rows.some((row) => row.key === pick.key));
  const [picking, setPicking] = useState(false);
  if (!edit && picks.length === 0) return null;

  return (
    <section className="lp-section" id="neto">
      <SectionHead number="03" title="Scouting neto">
        {picks.length > 0
          ? `${picks.length} ${picks.length === 1 ? 'opción elegida' : 'opciones elegidas'} de ${rows.length} candidatos`
          : 'Las mejores opciones del puesto'}
      </SectionHead>
      {edit && picks.length > 0 && metricColumns(report).length > 0 && (
        <div className="lp-neto-tools">
          <button type="button" className="ed-chip" aria-pressed={picking} onClick={() => setPicking((open) => !open)}>
            <SlidersHorizontal /><span>Elegir métricas</span>
          </button>
        </div>
      )}
      {edit && picking && <NetoMetricPicker report={report} onClose={() => setPicking(false)} />}
      {picks.length === 0 ? (
        <div className="lp-upcoming">
          {rows.length > 0
            ? <>Tocá la <Star className="lp-inline-icon" /> de un jugador en la tabla del scouting bruto para sumarlo acá.</>
            : 'Primero importá la tabla del scouting bruto.'}
        </div>
      ) : (
        // Filas parejas: 4 → 2 + 2, 5 → 3 + 2 centradas, 6 → 3 + 3
        <div className="lp-neto-grid" style={{ '--cols': picks.length === 4 ? 2 : Math.min(picks.length, 3) } as React.CSSProperties}>
          {picks.map((pick, index) => (
            <NetoCard key={pick.key} report={report} row={rows.find((row) => row.key === pick.key)!} pick={pick} index={index} total={picks.length} />
          ))}
        </div>
      )}
    </section>
  );
}
