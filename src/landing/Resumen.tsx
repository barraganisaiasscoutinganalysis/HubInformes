/**
 * Resumen debajo de la portada: a quién se recomienda, sin tener que bajar hasta la conclusión.
 * Sale de la selección final; la frase es la primera de "por qué" hasta que se escriba otra.
 */
import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { BrutoRow, ConclusionPick, ScoutReport } from '../utils/scoutGenerator';
import { informePlayer, updateScoutConclusion } from '../utils/scoutGenerator';
import { Editable, useEditMode } from './Editable';
import { LeagueLabel, metaWithoutCountries } from './PlayerBits';

const RANK = ['Primera opción', 'Segunda opción', 'Tercera opción', 'Cuarta opción', 'Quinta opción'];
const firstSentence = (text: string) => (text.trim().match(/^[\s\S]+?[.!?](?=\s|$)/)?.[0] || text.trim()).replace(/\*\*/g, '');

type Shown = ConclusionPick & { row: BrutoRow };
const picksOf = (report: ScoutReport): Shown[] => (report.conclusion?.picks || []).flatMap((pick) => {
  const row = report.bruto?.rows.find((item) => item.key === pick.key);
  return row ? [{ ...pick, row }] : [];
});
export const hasResumen = (report: ScoutReport) => picksOf(report).some((pick) => pick.group !== 'alt');

export function Resumen({ report }: { report: ScoutReport }) {
  const edit = useEditMode();
  const picks = picksOf(report);
  const finals = picks.filter((pick) => pick.group !== 'alt');
  const alts = picks.filter((pick) => pick.group === 'alt');
  if (finals.length === 0) return null;
  const setSummary = (key: string, summary: string | undefined) => updateScoutConclusion(report.id, {
    ...report.conclusion!,
    picks: report.conclusion!.picks.map((pick) => (pick.key === key ? { ...pick, summary } : pick)),
  });
  return (
    <section className="lp-sum" id="resumen" aria-labelledby="resumen-title">
      <h2 id="resumen-title">La recomendación</h2>
      <div className="lp-sum-grid" data-count={Math.min(finals.length, 3)}>
        {finals.map((pick, index) => {
          const informe = report.informes?.find((inf) => inf.key === pick.key);
          const contract = informe && informePlayer(informe).contractUntil;
          const auto = firstSentence(pick.reason);
          return (
            <article key={pick.key} className="lp-sum-card">
              {pick.row.photo ? <img src={pick.row.photo} alt="" /> : <span className="lp-sum-photo" />}
              <div>
                <span className="lp-sum-rank">{RANK[index] || `Opción ${index + 1}`}</span>
                <h3>{pick.row.name}</h3>
                <span className="lp-sum-club">{pick.row.club ?? pick.row.team.split(' · ')[0]}{pick.row.league && <>{' · '}<LeagueLabel league={pick.row.league} /></>}</span>
                <span className="lp-sum-facts">{[metaWithoutCountries(pick.row.meta), contract && contract !== '—' && `Contrato hasta ${contract}`].filter(Boolean).join(' · ')}</span>
                {(edit || pick.summary || auto) && (
                  <Editable
                    as="p"
                    className="lp-sum-why"
                    multiline
                    rich
                    value={pick.summary || auto}
                    placeholder="Por qué, en una frase"
                    onChange={(text) => setSummary(pick.key, text.trim() && text.trim() !== auto ? text.trim() : undefined)}
                  />
                )}
                {informe && <a href={`#informe/${encodeURIComponent(informe.id)}`}>Ver su informe <ArrowRight aria-hidden /></a>}
              </div>
            </article>
          );
        })}
      </div>
      {alts.length > 0 && <p className="lp-sum-alts"><b>Alternativas:</b> {alts.map((pick) => pick.row.name).join(', ')}.</p>}
    </section>
  );
}
