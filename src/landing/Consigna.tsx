import React, { useState } from 'react';
import { toast } from 'sonner';
import type { ContextFilter, ScoutContext } from '../utils/scoutGenerator';
import { newId } from '../utils/scoutGenerator';
import { getCountryCode } from '../utils/countryFlags';
import { GROUP_EXAMPLES, findCountryGroup } from '../utils/countryGroups';
import type { ContextNationality } from '../utils/scoutGenerator';
import { AddButton, Editable, Rich, RowTools, TextList, useEditMode } from './Editable';
import { SectionHead } from './SectionHead';

interface Props {
  context: ScoutContext;
  onChange: (change: Partial<ScoutContext>) => void;
}

/** Campo para sumar un país o un grupo entero (Sudamérica, comunitario, Balcanes...). */
function AddCountry({ current, onChange }: { current: ContextNationality[]; onChange: (next: ContextNationality[]) => void }) {
  const [text, setText] = useState('');
  if (!useEditMode()) return null;
  const add = () => {
    const typed = text.trim();
    if (!typed) return;
    const group = findCountryGroup(typed);
    if (group) {
      const fresh = group.countries.filter((country) => !current.some((item) => item.code === country.code));
      onChange([...current, ...fresh]);
      toast.success(fresh.length ? `${group.name}: sumé ${fresh.length} ${fresh.length === 1 ? 'país' : 'países'}.` : `${group.name}: ya estaban todos.`);
      setText('');
      return;
    }
    const code = getCountryCode(typed);
    if (code === 'un') {
      toast.error(`No reconozco "${typed}". Probá con un país en español, su código (uy) o un grupo: ${GROUP_EXAMPLES}.`);
      return;
    }
    if (!current.some((item) => item.code === code)) {
      onChange([...current, { code, name: typed.length <= 3 ? typed.toUpperCase() : typed.charAt(0).toUpperCase() + typed.slice(1) }]);
    }
    setText('');
  };
  return (
    <input
      className="ed-input"
      value={text}
      placeholder="+ País o región"
      title={`Un país o un grupo entero: ${GROUP_EXAMPLES}…`}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
      onBlur={add}
    />
  );
}

export function Consigna({ context, onChange }: Props) {
  const edit = useEditMode();
  const setFilters = (filters: ContextFilter[]) => onChange({ filters });
  const updateFilter = (id: string, change: Partial<ContextFilter>) =>
    setFilters(context.filters.map((row) => (row.id === id ? { ...row, ...change } : row)));
  const filters = context.filters.filter((row) => edit || row.label.trim() || row.value.trim());
  const hasReq = edit || context.requirements.some((item) => item.trim());
  const hasVirtues = edit || context.virtues.some((item) => item.trim());

  return (
    <section className="lp-section" id="consigna">
      <SectionHead number="01" title="Consigna">
        <Editable value={context.filtersSubtitle} placeholder="Bajada de la sección" onChange={(filtersSubtitle) => onChange({ filtersSubtitle })} />
      </SectionHead>

      <div className="lp-consigna">
        <div className="lp-card is-gold">
          <Editable as="h3" className="lp-card-title" value={context.filtersTitle} placeholder="Título" onChange={(filtersTitle) => onChange({ filtersTitle })} />
          <dl className="lp-rows">
            {filters.map((row) => (
              <div className="lp-row" key={row.id}>
                <dt><Editable value={row.label} placeholder="Etiqueta" onChange={(label) => updateFilter(row.id, { label })} /></dt>
                <dd data-accent={Boolean(row.accent)}><Editable value={row.value} placeholder="Valor" onChange={(value) => updateFilter(row.id, { value })} /></dd>
                <RowTools
                  accent={row.accent}
                  onAccent={() => updateFilter(row.id, { accent: !row.accent })}
                  onRemove={() => setFilters(context.filters.filter((other) => other.id !== row.id))}
                />
              </div>
            ))}
          </dl>
          <AddButton label="Agregar filtro" onClick={() => setFilters([...context.filters, { id: newId('f'), label: '', value: '' }])} />

          {(edit || context.leagues.trim()) && (
            <div className="lp-block">
              <div className="lp-block-label">Ligas</div>
              <Editable className="lp-block-value" value={context.leagues} placeholder="Argentina (1ª y 2ª) · Uruguay (1ª y 2ª)" onChange={(leagues) => onChange({ leagues })} />
            </div>
          )}

          {(edit || context.nationalities.length > 0) && (
            <div className="lp-block">
              <div className="lp-block-label">Nacionalidad</div>
              <div className="lp-flags">
                {context.nationalities.map((nation, index) => (
                  <div className="lp-flag" key={`${nation.code}-${index}`}>
                    <span className={`fi fi-${nation.code}`} />
                    <span>{nation.name}</span>
                    <RowTools onRemove={() => onChange({ nationalities: context.nationalities.filter((_, i) => i !== index) })} />
                  </div>
                ))}
                <AddCountry current={context.nationalities} onChange={(nationalities) => onChange({ nationalities })} />
              </div>
              {edit && (
                <span className="ed-hint">
                  Escribí un país o una región entera: {GROUP_EXAMPLES}…
                  {context.nationalities.length > 3 && (
                    <> · <button type="button" className="ed-link" onClick={() => onChange({ nationalities: [] })}>Quitar todas</button></>
                  )}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="lp-consigna-side">
          {hasReq && (
            <div className="lp-card">
              <div className="lp-card-head"><span>Requerimientos</span><span className="lp-pill">El pedido</span></div>
              <TextList numbered items={context.requirements} placeholder="Ej: Zurdo natural" addLabel="Agregar requerimiento" onChange={(requirements) => onChange({ requirements })} />
            </div>
          )}
          {hasVirtues && (
            <div className="lp-card">
              <div className="lp-card-head"><span>Virtudes buscadas</span></div>
              <TextList numbered items={context.virtues} placeholder="Ej: Desborde en uno contra uno" addLabel="Agregar virtud" onChange={(virtues) => onChange({ virtues })} />
            </div>
          )}
        </div>
      </div>

      {(edit || context.objective.trim()) && (
        <div className="lp-objective">
          <span className="lp-kicker">Objetivo</span>
          <Editable as="p" rich multiline value={context.objective} placeholder="El objetivo es encontrar un jugador que…" onChange={(objective) => onChange({ objective })} />
          {edit && <span className="ed-hint">Lo que va entre **dos asteriscos** sale en dorado.</span>}
        </div>
      )}
    </section>
  );
}

export { Rich };
