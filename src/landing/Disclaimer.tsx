/**
 * Aviso al pie: los videos son de sus autores; si se sabe quién es, va el crédito.
 */
import React from 'react';
import type { ScoutReport } from '../utils/scoutGenerator';
import { updateScoutDisclaimer } from '../utils/scoutGenerator';
import { Editable, TextList, useEditMode } from './Editable';

export const DEFAULT_DISCLAIMER =
  'Los videos utilizados en este informe pertenecen a sus respectivos autores y se usan únicamente con fines de análisis y evaluación deportiva. Cuando se conoce al autor de un video, se le da el crédito correspondiente.';

export function Disclaimer({ report }: { report: ScoutReport }) {
  const edit = useEditMode();
  const disclaimer = report.disclaimer || {};
  const text = disclaimer.text ?? DEFAULT_DISCLAIMER;
  const credits = disclaimer.credits || [];
  const shownCredits = credits.filter((c) => c.trim());
  const save = (change: Partial<NonNullable<ScoutReport['disclaimer']>>) => updateScoutDisclaimer(report.id, { ...disclaimer, ...change });

  if (!edit && !text.trim() && shownCredits.length === 0) return null;

  return (
    <aside className="lp-disclaimer" aria-label="Aviso sobre los videos">
      <span className="lp-disclaimer-title">Aviso sobre los videos</span>
      <Editable as="p" className="lp-disclaimer-text" multiline value={text} placeholder={DEFAULT_DISCLAIMER} onChange={(value) => save({ text: value })} />
      {(edit || shownCredits.length > 0) && (
        <div className="lp-disclaimer-credits">
          <span className="lp-disclaimer-sub">Créditos de los videos</span>
          <TextList
            className="lp-disclaimer-list"
            items={credits}
            onChange={(next) => save({ credits: next })}
            placeholder="Autor — qué video (ej. @canal — goles de Burdín)"
            addLabel="Sumar un crédito"
          />
        </div>
      )}
    </aside>
  );
}
