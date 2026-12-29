import React, { useEffect, useState } from 'react';
import { shownRows } from '../utils/brutoPercentiles';
import { ChevronDown, Download, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { BrutoColumn, BrutoRow, BrutoTable, ScoutReport } from '../utils/scoutGenerator';
import { BRUTO_FIXED_COLUMNS, setScoutBruto, updateScoutBruto, updateScoutNeto } from '../utils/scoutGenerator';
import { findClubCrest } from '../utils/dashCrests';
import { Editable, RowTools, useEditMode } from './Editable';
import { SectionHead } from './SectionHead';
import { MetricHelp } from './MetricHelp';
import { CountryFlags, LeagueLabel, metaWithoutCountries, PlayerPhoto, rowNationalities } from './PlayerBits';
import { leagueFlag } from '../utils/leagueFlag';

/** Mismo criterio de colores que la tabla del dashboard. */
const tier = (percentile: number | null) =>
  percentile === null ? 'none' : percentile >= 80 ? 'elite' : percentile >= 60 ? 'good' : percentile >= 40 ? 'average' : 'low';

interface ImportItem { sourceId: string; title: string; rows: number; exportedAt: string }

const when = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

async function fetchImport(sourceId: string): Promise<BrutoTable> {
  const res = await fetch(`/api/ib-scout/imports/${encodeURIComponent(sourceId)}`);
  const data = await res.json();
  if (!res.ok || !data?.table) throw new Error(data?.error || 'No se pudo leer la tabla.');
  return data.table;
}

/** Elegir una preselección mandada desde el dashboard. Solo en modo edición. */
function ImportPicker({ report }: { report: ScoutReport }) {
  const [items, setItems] = useState<ImportItem[] | null>(null);
  const load = () => fetch('/api/ib-scout/imports').then((res) => res.json()).then((data) => setItems(data?.imports || [])).catch(() => setItems([]));
  // Se revisa seguido: así aparece lo que se manda desde el dashboard sin recargar
  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 4000);
    const onBack = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onBack);
    window.addEventListener('focus', onBack);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onBack);
      window.removeEventListener('focus', onBack);
    };
  }, []);

  const current = report.bruto;
  const newer = current && items?.find((item) => item.sourceId === current.sourceId && item.exportedAt > current.exportedAt);

  const use = async (sourceId: string) => {
    try {
      const table = await fetchImport(sourceId);
      // Si se actualiza la misma tabla, se conservan el título y la bajada que se editaron acá
      // y las columnas que se sacaron siguen afuera
      const same = current && current.sourceId === sourceId;
      const gone = new Set((same && current.removed || []).map((col) => col.key));
      const keep = same ? {
        title: current.title,
        caption: current.caption,
        removed: (current.removed || []).filter((col) => [...BRUTO_FIXED_COLUMNS, ...table.columns].some((c) => c.key === col.key)),
        columns: table.columns.filter((col) => !gone.has(col.key)),
      } : {};
      setScoutBruto(report.id, { ...table, ...keep });
      toast.success(`Scouting bruto: ${table.title}`, { description: `${table.rows.length} jugadores.` });
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo importar.');
    }
  };

  return (
    <div className="lp-bruto-tools">
      {newer && (
        <button type="button" className="ed-chip is-gold" onClick={() => void use(newer.sourceId)} title={`Hay una versión mandada el ${when(newer.exportedAt)}`}>
          <RefreshCw /><span>Actualizar con lo último del dashboard</span>
        </button>
      )}
      <label className="ed-chip">
        <Download />
        <select
          value=""
          onFocus={() => void load()}
          onMouseDown={() => void load()}
          onChange={(e) => { if (e.target.value) void use(e.target.value); }}
          aria-label="Importar una preselección"
        >
          <option value="">{current ? 'Cambiar por otra preselección…' : 'Importar preselección…'}</option>
          {(items || []).map((item) => (
            <option key={item.sourceId} value={item.sourceId}>{item.title} · {item.rows} jug. · {when(item.exportedAt)}</option>
          ))}
        </select>
      </label>
      {current && (
        <button type="button" className="ed-chip" onClick={() => { if (window.confirm('¿Sacar la tabla del informe?')) setScoutBruto(report.id, undefined); }}>
          <Trash2 /><span>Quitar tabla</span>
        </button>
      )}
      {items && items.length === 0 && !current && (
        <span className="ed-hint">Todavía no mandaste ninguna. En el dashboard: Preselecciones → abrí la lista → <b>Mandar al informe</b>.</span>
      )}
    </div>
  );
}

/** Club y liga por separado (las tablas viejas los traían juntos en `team`). */
const clubOf = (row: BrutoRow) => row.club ?? row.team.split(' · ')[0] ?? '';
const leagueOf = (row: BrutoRow) => row.league ?? row.team.split(' · ').slice(1).join(' · ');

function TeamLine({ row, onChange }: { row: BrutoRow; onChange: (change: Partial<BrutoRow>) => void }) {
  const edit = useEditMode();
  const [loading, setLoading] = useState(false);
  const club = clubOf(row);
  const league = leagueOf(row);

  const changeClub = async (next: string) => {
    onChange({ club: next, team: [next, league].filter(Boolean).join(' · ') });
    if (!next.trim()) { onChange({ club: next, crest: undefined, teamId: undefined }); return; }
    setLoading(true);
    try {
      const crest = await findClubCrest(next, league);
      // Escudo de otro equipo sería peor que ninguno: si no está, queda sin escudo
      onChange({ club: next, team: [next, league].filter(Boolean).join(' · '), crest, teamId: undefined });
      if (!crest) toast.message(`No hay escudo de "${next}" en el catálogo del dashboard.`, { description: 'Subilo en el dashboard (tocando el escudo vacío del club) y volvé a mandar la preselección.' });
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo buscar el escudo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lp-who-team">
      {loading ? <RefreshCw className="lp-crest-loading" /> : row.crest ? <img src={row.crest} alt="" /> : null}
      <Editable value={club} placeholder="Equipo" onChange={(next) => void changeClub(next)} />
      {(edit || league) && <span className="lp-sep">·</span>}
      {edit ? (
        <>
          {leagueFlag(league) && <span className={`fi fi-${leagueFlag(league)}`} />}
          <Editable value={league} placeholder="Liga" onChange={(next) => onChange({ league: next, team: [club, next].filter(Boolean).join(' · ') })} />
        </>
      ) : <LeagueLabel league={league} />}
    </div>
  );
}

/**
 * Solo en el celular: la tabla pasa a ser una lista de jugadores. Al tocar uno se abren
 * sus estadísticas hacia abajo (de a un jugador por vez). En la compu se sigue viendo la tabla.
 */
function PhoneList({ table, inNeto, showMinutes, showScore }: { table: BrutoTable; inNeto: Set<string>; showMinutes: boolean; showScore: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ol className="lp-bruto-phone">
      {table.rows.map((row, index) => {
        const isOpen = open === row.key;
        const club = clubOf(row);
        const league = leagueOf(row);
        const panelId = `bruto-phone-${index}`;
        return (
          <li key={row.key} className={`${inNeto.has(row.key) ? 'is-neto' : ''}${isOpen ? ' is-open' : ''}`}>
            <button type="button" className="lp-bp-head" aria-expanded={isOpen} aria-controls={panelId} onClick={() => setOpen(isOpen ? null : row.key)}>
              <b className="lp-bp-rank">{index + 1}</b>
              {row.photo ? <img className="lp-photo" src={row.photo} alt="" /> : <span className="lp-photo is-empty" />}
              <span className="lp-bp-who">
                <strong>{row.name}</strong>
                {row.meta && (
                  <span className="lp-bp-meta">
                    {[row.meta.split(' · ')[0], metaWithoutCountries(row.meta.split(' · ').slice(1).join(' · '))].filter(Boolean).join(' · ')}
                    {rowNationalities(row).map((n) => <span key={n.code} className={`fi fi-${n.code} lp-meta-flag`} title={n.name} />)}
                  </span>
                )}
                {(club || league) && (
                  <span className="lp-bp-team">
                    {row.crest && <img src={row.crest} alt="" />}
                    <span>{club}{club && league && ' · '}<LeagueLabel league={league} /></span>
                  </span>
                )}
              </span>
              <ChevronDown className="lp-bp-chevron" aria-hidden />
            </button>
            {isOpen && (
              <dl className="lp-bp-stats" id={panelId}>
                {showMinutes && (
                  <div>
                    <dt>Minutos</dt>
                    <dd>{row.minutes != null ? <b>{row.minutes.toLocaleString('es-AR')}{row.lowMinutes && <small> pocos</small>}</b> : <b className="is-none">—</b>}</dd>
                  </div>
                )}
                {showScore && (
                  <div>
                    <dt>Puntaje</dt>
                    <dd><span className="lp-score" data-tier={tier(row.score ?? null)}>{row.score ?? '—'}</span></dd>
                  </div>
                )}
                {table.columns.map((col) => {
                  const cell = row.metrics[col.key];
                  const pct = cell?.percentile ?? null;
                  return (
                    <div key={col.key} data-tier={tier(pct)}>
                      <dt><MetricHelp metric={col.key} name={col.label} lowerIsBetter={col.lowerIsBetter}>{col.label}</MetricHelp></dt>
                      <dd><b>{cell?.text ?? '—'}</b>{pct !== null && <sup>{pct}</sup>}</dd>
                    </div>
                  );
                })}
                {row.note && <p className="lp-bp-note">{row.note}</p>}
              </dl>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Encabezado de columna: en edición lleva una X para sacarla de la tabla. */
function ColumnHead({ col, className, onRemove }: { col: BrutoColumn; className: string; onRemove: () => void }) {
  const edit = useEditMode();
  return (
    <th className={className}>
      {edit && (
        <button type="button" className="lp-col-x" title={`Sacar la columna ${col.label}`} onClick={onRemove}><X /></button>
      )}
      <MetricHelp metric={col.key} name={col.label} lowerIsBetter={col.lowerIsBetter}>{col.label}</MetricHelp>
    </th>
  );
}

export function Bruto({ report }: { report: ScoutReport }) {
  const edit = useEditMode();
  const table = report.bruto;
  if (!table && !edit) return null;
  const change = (fn: (table: BrutoTable) => BrutoTable) => updateScoutBruto(report.id, fn);
  const inNeto = new Set((report.neto || []).map((pick) => pick.key));
  const toggleNeto = (key: string) => updateScoutNeto(report.id, (neto) => (
    neto.some((pick) => pick.key === key) ? neto.filter((pick) => pick.key !== key) : [...neto, { key, review: '' }]
  ));
  const isRemoved = (key: string) => Boolean(table?.removed?.some((col) => col.key === key));
  const showMinutes = !isRemoved('__minutes');
  const showScore = !isRemoved('__score');
  const removeColumn = (col: BrutoColumn) => change((t) => ({
    ...t,
    columns: t.columns.filter((c) => c.key !== col.key),
    removed: [...(t.removed || []).filter((c) => c.key !== col.key), { ...col, at: Math.max(0, t.columns.findIndex((c) => c.key === col.key)) }],
  }));
  // Vuelve a su lugar (las fijas, Min y Pts, no están en `columns`)
  const restoreColumn = ({ at, ...col }: BrutoColumn) => change((t) => {
    const columns = [...t.columns];
    if (!col.key.startsWith('__')) columns.splice(Math.min(at ?? columns.length, columns.length), 0, col);
    return { ...t, columns, removed: (t.removed || []).filter((c) => c.key !== col.key) };
  });

  return (
    <section className={`lp-section${table && table.columns.length > 5 ? ' is-wide' : ''}`} id="bruto">
      <SectionHead number="02" title="Scouting bruto">
        {table ? (
          <span>
            <Editable value={table.title} placeholder="Nombre de la lista" onChange={(title) => change((t) => ({ ...t, title }))} />
            {' · '}{table.rows.length} {table.rows.length === 1 ? 'candidato' : 'candidatos'}
          </span>
        ) : 'Todos los candidatos del puesto'}
      </SectionHead>

      {edit && <ImportPicker report={report} />}

      {!table ? (
        <div className="lp-upcoming">Importá una preselección para armar la tabla con todos los candidatos.</div>
      ) : (
        <>
          <div className="lp-table-wrap">
            <table className="lp-table">
              <thead>
                <tr>
                  <th className="c-rank">#</th>
                  <th className="c-player">Jugador</th>
                  {showMinutes && <ColumnHead col={BRUTO_FIXED_COLUMNS[0]} className="c-num" onRemove={() => removeColumn(BRUTO_FIXED_COLUMNS[0])} />}
                  {showScore && <ColumnHead col={BRUTO_FIXED_COLUMNS[1]} className="c-num" onRemove={() => removeColumn(BRUTO_FIXED_COLUMNS[1])} />}
                  {table.columns.map((col) => (
                    <ColumnHead key={col.key} col={col} className="c-num c-metric" onRemove={() => removeColumn(col)} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {shownRows(report).map((row, index) => (
                  <tr key={row.key} className={inNeto.has(row.key) ? 'is-neto' : undefined}>
                    <td className="c-rank"><b>{index + 1}</b></td>
                    <td className="c-player">
                      <RowTools
                        accent={inNeto.has(row.key)}
                        accentTitle={inNeto.has(row.key) ? 'Sacar del scouting neto' : 'Pasar al scouting neto'}
                        onAccent={() => toggleNeto(row.key)}
                        onRemove={() => change((t) => ({ ...t, rows: t.rows.filter((r) => r.key !== row.key) }))}
                      />
                      <div className="lp-who">
                        <PlayerPhoto className="lp-photo" src={row.photo} onChange={(photo) => change((t) => ({ ...t, rows: t.rows.map((r) => (r.key === row.key ? { ...r, photo } : r)) }))} />
                        <div className="lp-who-text">
                          <div className="lp-who-line"><strong>{row.name}</strong><span>{(() => {
                            // El puesto es lo primero del meta: se edita acá y el scouting neto lo sigue.
                            // Las nacionalidades van como banderas y se agregan o sacan como en el neto.
                            const [position = '', ...rest] = row.meta.split(' · ');
                            const details = metaWithoutCountries(rest.join(' · '));
                            const setRow = (patch: Partial<BrutoRow>) => change((t) => ({ ...t, rows: t.rows.map((r) => (r.key === row.key ? { ...r, ...patch } : r)) }));
                            return (
                              <>
                                {edit
                                  ? <Editable className="lp-who-pos" value={position} placeholder="Puesto" onChange={(next) => setRow({ meta: [next.trim(), ...rest].filter(Boolean).join(' · ') })} />
                                  : position}
                                {details && <>{' · '}{details}</>}
                                <CountryFlags list={rowNationalities(row)} onChange={(nationalities) => setRow({ nationalities })} />
                              </>
                            );
                          })()}</span></div>
                          <TeamLine row={row} onChange={(patch) => change((t) => ({ ...t, rows: t.rows.map((r) => (r.key === row.key ? { ...r, ...patch } : r)) }))} />
                          {(edit || row.note) && (
                            <Editable
                              as="div"
                              className="lp-who-note"
                              value={row.note || ''}
                              placeholder="+ nota"
                              onChange={(note) => change((t) => ({ ...t, rows: t.rows.map((r) => (r.key === row.key ? { ...r, note: note || undefined } : r)) }))}
                            />
                          )}
                        </div>
                      </div>
                    </td>
                    {showMinutes && (
                      <td className="c-num c-min">
                        {row.minutes != null ? <>{row.minutes.toLocaleString('es-AR')}{row.lowMinutes && <small> pocos</small>}</> : <span className="lp-dash" title={row.missing}>—</span>}
                      </td>
                    )}
                    {showScore && <td className="c-num"><span className="lp-score" data-tier={tier(row.score)} title={row.missing}>{row.score ?? '—'}</span></td>}
                    {table.columns.map((col) => {
                      const cell = row.metrics[col.key];
                      const pct = cell?.percentile ?? null;
                      return (
                        <td key={col.key} className="c-num c-metric" data-tier={tier(pct)}>
                          <b>{cell?.text ?? '—'}</b>{pct !== null && <sup>{pct}</sup>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!edit && <PhoneList table={{ ...table, rows: shownRows(report) }} inNeto={inNeto} showMinutes={showMinutes} showScore={showScore} />}
          {edit && table.removed && table.removed.length > 0 && (
            <div className="lp-bruto-tools lp-removed">
              <span className="ed-hint">Columnas sacadas:</span>
              {table.removed.map((col) => (
                <button key={col.key} type="button" className="ed-chip" title="Volver a mostrarla" onClick={() => restoreColumn(col)}>
                  <Plus /><span>{col.label}</span>
                </button>
              ))}
            </div>
          )}
          <Editable as="p" className="lp-caption" multiline value={table.caption} placeholder="Aclaración debajo de la tabla" onChange={(caption) => change((t) => ({ ...t, caption }))} />
        </>
      )}
    </section>
  );
}
