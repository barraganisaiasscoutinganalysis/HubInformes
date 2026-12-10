/**
 * Cierre del informe: la conclusión del analista y los jugadores que recomienda, en orden.
 */
import React from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import type { BrutoRow, ScoutReport } from '../utils/scoutGenerator';
import { updateScoutConclusion } from '../utils/scoutGenerator';
import { Editable, useEditMode } from './Editable';
import { SectionHead } from './SectionHead';
import { LeagueLabel } from './PlayerBits';

const RANK = ['Primera opción', 'Segunda opción', 'Tercera opción', 'Cuarta opción', 'Quinta opción'];

export function Conclusion({ report, number = '06' }: { report: ScoutReport; number?: string }) {
  const edit = useEditMode();
  const conclusion = report.conclusion || { text: '', picks: [] };
  const rows = report.bruto?.rows || [];
  const netoRows = (report.neto || []).map((pick) => rows.find((row) => row.key === pick.key)).filter((row): row is BrutoRow => Boolean(row));
  const picks = conclusion.picks
    .map((pick) => ({ ...pick, row: rows.find((row) => row.key === pick.key) }))
    .filter((pick): pick is typeof pick & { row: BrutoRow } => Boolean(pick.row));
  const available = netoRows.filter((row) => !picks.some((pick) => pick.key === row.key));

  const save = (change: Partial<typeof conclusion>) => updateScoutConclusion(report.id, { ...conclusion, ...change });
  const setPicks = (next: { key: string; reason: string }[]) => save({ picks: next });
  const move = (index: number, delta: number) => {
    const next = picks.map(({ key, reason }) => ({ key, reason }));
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setPicks(next);
  };

  if (!edit && !conclusion.text.trim() && picks.length === 0) return null;

  return (
    <section className="lp-section" id="conclusion">
      <SectionHead number={number} title="Conclusión">
        {edit
          ? <Editable value={conclusion.subtitle ?? ''} placeholder="Mi recomendación para el club" onChange={(subtitle) => save({ subtitle })} />
          : conclusion.subtitle || 'Mi recomendación para el club'}
      </SectionHead>

      <div className={`lp-concl${picks.length || edit ? '' : ' is-text-only'}`}>
        {(edit || conclusion.text.trim()) && (
          <div className="lp-concl-text">
            <Editable
              as="div"
              className="lp-concl-body"
              multiline
              rich
              value={conclusion.text}
              placeholder="Escribí acá tu conclusión: qué perfil conviene, por qué y qué riesgos ves. Lo que pongas entre **asteriscos** sale en dorado."
              onChange={(text) => save({ text })}
            />
          </div>
        )}

        {(edit || picks.length > 0) && (
          <div className="lp-concl-picks">
            <span className="lp-concl-kicker">Recomendados</span>
            {picks.map((pick, index) => (
              <article key={pick.key} className={`lp-concl-pick${index === 0 ? ' is-first' : ''}`}>
                {pick.row.photo ? <img src={pick.row.photo} alt="" /> : <span className="lp-concl-photo" />}
                <div>
                  <span className="lp-concl-rank">{RANK[index] || `Opción ${index + 1}`}</span>
                  <b>{pick.row.name}</b>
                  <span className="lp-concl-club">{pick.row.club ?? pick.row.team.split(' · ')[0]}{pick.row.league && <>{' · '}<LeagueLabel league={pick.row.league} /></>}</span>
                  <Editable
                    as="p"
                    className="lp-concl-reason"
                    multiline
                    rich
                    value={pick.reason}
                    placeholder="Por qué (una o dos líneas)"
                    onChange={(reason) => setPicks(picks.map((p) => ({ key: p.key, reason: p.key === pick.key ? reason : p.reason })))}
                  />
                </div>
                {edit && (
                  <span className="lp-concl-tools">
                    {index > 0 && <button type="button" title="Subir" onClick={() => move(index, -1)}><ArrowUp /></button>}
                    {index < picks.length - 1 && <button type="button" title="Bajar" onClick={() => move(index, 1)}><ArrowDown /></button>}
                    <button type="button" title="Quitar de los recomendados" onClick={() => setPicks(picks.filter((p) => p.key !== pick.key).map(({ key, reason }) => ({ key, reason })))}><X /></button>
                  </span>
                )}
              </article>
            ))}
            {edit && (
              available.length > 0 ? (
                <div className="lp-concl-add">
                  <span>Sumar a los recomendados:</span>
                  {available.map((row) => (
                    <button key={row.key} type="button" className="ed-chip" onClick={() => setPicks([...picks.map(({ key, reason }) => ({ key, reason })), { key: row.key, reason: '' }])}>
                      <Plus /><span>{row.name}</span>
                    </button>
                  ))}
                </div>
              ) : netoRows.length === 0 && <p className="lp-concl-empty">Sumá jugadores al scouting neto para poder recomendarlos.</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
