/**
 * Cierre del informe: la conclusión del analista, la selección final y las alternativas analizadas (cada una en orden).
 */
import React from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, Plus, X } from 'lucide-react';
import type { BrutoRow, ConclusionPick, ScoutReport } from '../utils/scoutGenerator';
import { updateScoutConclusion } from '../utils/scoutGenerator';
import { Editable, useEditMode } from './Editable';
import { SectionHead } from './SectionHead';
import { LeagueLabel } from './PlayerBits';

const RANK = ['Primera opción', 'Segunda opción', 'Tercera opción', 'Cuarta opción', 'Quinta opción'];
const ALT_RANK = (index: number) => `Alternativa ${index + 1}`;

type Group = 'final' | 'alt';
const groupOf = (pick: ConclusionPick): Group => (pick.group === 'alt' ? 'alt' : 'final');
const clean = (pick: ConclusionPick): ConclusionPick => ({ key: pick.key, reason: pick.reason, ...(pick.summary ? { summary: pick.summary } : {}), ...(pick.group === 'alt' ? { group: 'alt' as const } : {}) });

export function Conclusion({ report, number = '06' }: { report: ScoutReport; number?: string }) {
  const edit = useEditMode();
  const conclusion = report.conclusion || { text: '', picks: [] };
  const rows = report.bruto?.rows || [];
  const netoRows = (report.neto || []).map((pick) => rows.find((row) => row.key === pick.key)).filter((row): row is BrutoRow => Boolean(row));
  const picks = conclusion.picks
    .map((pick) => ({ ...pick, row: rows.find((row) => row.key === pick.key) }))
    .filter((pick): pick is typeof pick & { row: BrutoRow } => Boolean(pick.row));
  const finals = picks.filter((pick) => groupOf(pick) === 'final');
  const alts = picks.filter((pick) => groupOf(pick) === 'alt');
  const available = netoRows.filter((row) => !picks.some((pick) => pick.key === row.key));

  const save = (change: Partial<typeof conclusion>) => updateScoutConclusion(report.id, { ...conclusion, ...change });
  /** Se guarda siempre primero la selección final y después las alternativas, cada una en su orden. */
  const saveGroups = (final: ConclusionPick[], alt: ConclusionPick[]) =>
    save({ picks: [...final.map((p) => clean({ ...p, group: undefined })), ...alt.map((p) => clean({ ...p, group: 'alt' }))] });
  const listOf = (group: Group) => (group === 'final' ? finals : alts).map(clean);
  const setGroup = (group: Group, next: ConclusionPick[]) =>
    group === 'final' ? saveGroups(next, alts.map(clean)) : saveGroups(finals.map(clean), next);
  const move = (group: Group, index: number, delta: number) => {
    const next = listOf(group);
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setGroup(group, next);
  };
  const switchGroup = (group: Group, key: string) => {
    const from = listOf(group);
    const item = from.find((p) => p.key === key)!;
    const rest = from.filter((p) => p.key !== key);
    // Pasa al final de la otra lista
    if (group === 'final') saveGroups(rest, [...alts.map(clean), item]);
    else saveGroups([...finals.map(clean), item], rest);
  };
  const remove = (group: Group, key: string) => setGroup(group, listOf(group).filter((p) => p.key !== key));
  const add = (group: Group, key: string) => setGroup(group, [...listOf(group), { key, reason: '' }]);
  const setReason = (key: string, reason: string) =>
    save({ picks: conclusion.picks.map((p) => clean(p.key === key ? { ...p, reason } : p)) });

  if (!edit && !conclusion.text.trim() && picks.length === 0) return null;

  const renderGroup = (group: Group, list: typeof picks, title: string, hint: string) => {
    if (!edit && list.length === 0) return null;
    return (
      <div className={`lp-concl-group is-${group}`}>
        <span className="lp-concl-kicker">{title}</span>
        {list.map((pick, index) => (
          <article key={pick.key} className={`lp-concl-pick${group === 'final' ? ' is-first' : ' is-alt'}`}>
            {pick.row.photo ? <img src={pick.row.photo} alt="" /> : <span className="lp-concl-photo" />}
            <div>
              <span className="lp-concl-rank">{group === 'final' ? (RANK[index] || `Opción ${index + 1}`) : ALT_RANK(index)}</span>
              <b>{pick.row.name}</b>
              <span className="lp-concl-club">{pick.row.club ?? pick.row.team.split(' · ')[0]}{pick.row.league && <>{' · '}<LeagueLabel league={pick.row.league} /></>}</span>
              <Editable
                as="p"
                className="lp-concl-reason"
                multiline
                rich
                value={pick.reason}
                placeholder={group === 'final' ? 'Por qué (una o dos líneas)' : 'Cuándo conviene (si se cae…)'}
                onChange={(reason) => setReason(pick.key, reason)}
              />
            </div>
            {edit && (
              <span className="lp-concl-tools">
                {index > 0 && <button type="button" title="Subir" onClick={() => move(group, index, -1)}><ArrowUp /></button>}
                {index < list.length - 1 && <button type="button" title="Bajar" onClick={() => move(group, index, 1)}><ArrowDown /></button>}
                <button type="button" title={group === 'final' ? 'Pasar a alternativas analizadas' : 'Pasar a la selección final'} onClick={() => switchGroup(group, pick.key)}>
                  <ArrowLeftRight />
                </button>
                <button type="button" title="Quitar de la conclusión" onClick={() => remove(group, pick.key)}><X /></button>
              </span>
            )}
          </article>
        ))}
        {edit && list.length === 0 && <p className="lp-concl-empty">{hint}</p>}
        {edit && available.length > 0 && (
          <div className="lp-concl-add">
            <span>Sumar a {group === 'final' ? 'la selección final' : 'las alternativas'}:</span>
            {available.map((row) => (
              <button key={row.key} type="button" className="ed-chip" onClick={() => add(group, row.key)}>
                <Plus /><span>{row.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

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
            {netoRows.length === 0 && edit && picks.length === 0
              ? <p className="lp-concl-empty">Sumá jugadores al scouting neto para poder recomendarlos.</p>
              : (
                <>
                  {renderGroup('final', finals, 'Selección final', 'Pasá acá los jugadores que recomendás.')}
                  {renderGroup('alt', alts, 'Alternativas analizadas', 'Con las flechas ⇄ de cada jugador lo pasás acá.')}
                </>
              )}
          </div>
        )}
      </div>
    </section>
  );
}
