import React from 'react';
import { Copy, RotateCcw, X } from 'lucide-react';
import { toast } from 'sonner';
import type { FontRole, FontSettings, FontStyleSetting, ScoutReport } from '../utils/scoutGenerator';
import { updateScoutFonts } from '../utils/scoutGenerator';

/** Fuentes disponibles y los pesos que tiene cada una. */
export const FONT_FAMILIES: { name: string; weights: number[] }[] = [
  { name: 'Tactic Sans', weights: [400, 500, 700, 800, 900] },
  { name: 'Tactic Sans Expanded', weights: [400, 500, 700, 800, 900] },
  { name: 'Tactic Sans Extra Expanded', weights: [400, 500, 700, 800, 900] },
  { name: 'Saira', weights: [400, 500, 600, 700, 800, 900] },
  { name: 'Geist', weights: [300, 400, 500, 600, 700, 800, 900] },
];

const WEIGHT_NAMES: Record<number, string> = { 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Black', 900: 'Ultra' };

export const FONT_ROLES: { id: FontRole; label: string; hint: string; sample: string }[] = [
  { id: 'title', label: 'Títulos', hint: 'Títulos de sección, nombre del informe y del jugador', sample: 'Scouting neto' },
  { id: 'subtitle', label: 'Subtítulos', hint: 'Títulos de tarjetas y bloques', sample: 'Juego defensivo' },
  { id: 'number', label: 'Números', hint: 'Valores, ratings, percentiles y rankings', sample: '01 · 4,14 · 7,13' },
  { id: 'name', label: 'Nombres y datos', hint: 'Jugadores, clubes, datos de la ficha y nombres de métricas', sample: 'Ezequiel Burdín' },
  { id: 'label', label: 'Etiquetas', hint: 'Textos chicos: encabezados de tabla, pestañas, rótulos', sample: 'Liga AUF Uruguaya 2026' },
  { id: 'body', label: 'Texto', hint: 'Párrafos, reseñas y notas', sample: 'Defensor central de ambos perfiles.' },
];

/** Cómo quedó el lavado de cara de Match Wrapped. */
export const FONT_DEFAULTS: Record<FontRole, Required<FontStyleSetting>> = {
  title: { family: 'Tactic Sans', weight: 800, italic: true, size: 100, track: -1, upper: true },
  subtitle: { family: 'Tactic Sans', weight: 800, italic: true, size: 100, track: 1, upper: true },
  number: { family: 'Tactic Sans', weight: 900, italic: true, size: 100, track: -1, upper: false },
  name: { family: 'Tactic Sans', weight: 800, italic: false, size: 100, track: 1, upper: true },
  label: { family: 'Tactic Sans', weight: 600, italic: false, size: 100, track: 20, upper: true },
  body: { family: 'Tactic Sans', weight: 400, italic: false, size: 100, track: 0, upper: false },
};

const resolve = (fonts: FontSettings | undefined, role: FontRole): Required<FontStyleSetting> => ({ ...FONT_DEFAULTS[role], ...fonts?.[role] });

/** Las variables CSS que lee fonts.css. */
export function fontVars(fonts?: FontSettings): React.CSSProperties {
  const vars: Record<string, string> = {};
  for (const { id } of FONT_ROLES) {
    const f = resolve(fonts, id);
    vars[`--f-${id}-family`] = `'${f.family}', 'Geist', system-ui, sans-serif`;
    vars[`--f-${id}-weight`] = String(f.weight);
    vars[`--f-${id}-style`] = f.italic ? 'italic' : 'normal';
    vars[`--f-${id}-size`] = String(f.size / 100);
    vars[`--f-${id}-track`] = `${f.track / 100}em`;
    vars[`--f-${id}-case`] = f.upper ? 'uppercase' : 'none';
  }
  return vars as React.CSSProperties;
}

/** Todas las fuentes están en el proyecto (fonts.css): el navegador baja solo las que se usan. */
export function useFontLoader(_fonts?: FontSettings) {}

export function FontPanel({ reportId, fonts, others = [], onClose }: { reportId: string; fonts?: FontSettings; others?: ScoutReport[]; onClose: () => void }) {
  /** Trae las fuentes y tamaños de otro informe (reemplaza las de este; se puede deshacer). */
  const copyFrom = (sourceId: string) => {
    const source = others.find((item) => item.id === sourceId);
    if (!source) return;
    const before = JSON.parse(JSON.stringify(fonts || {})) as FontSettings;
    updateScoutFonts(reportId, () => JSON.parse(JSON.stringify(source.fonts || {})));
    toast.success(`Fuentes copiadas de "${source.name}".`, {
      duration: 12000,
      action: { label: 'Deshacer', onClick: () => updateScoutFonts(reportId, () => before) },
    });
  };

  const set = (role: FontRole, change: Partial<FontStyleSetting>) =>
    updateScoutFonts(reportId, (all) => ({ ...all, [role]: { ...all[role], ...change } }));
  const reset = (role: FontRole) => updateScoutFonts(reportId, (all) => { const next = { ...all }; delete next[role]; return next; });

  return (
    <div className="lp-fonts" role="dialog" aria-label="Fuentes">
      <div className="lp-fonts-head">
        <b>Fuentes</b>
        <button type="button" className="lp-fonts-link" onClick={() => updateScoutFonts(reportId, () => ({}))}><RotateCcw /><span>Todo como estaba</span></button>
        <button type="button" className="lp-fonts-close" onClick={onClose} aria-label="Cerrar"><X /></button>
      </div>
      {others.length > 0 && (
        <label className="lp-fonts-copy">
          <Copy />
          <span>Copiar de otro informe</span>
          <select value="" onChange={(event) => { if (event.target.value) copyFrom(event.target.value); }}>
            <option value="">Elegir…</option>
            {others.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      )}
      <div className="lp-fonts-list">
        {FONT_ROLES.map((role) => {
          const f = resolve(fonts, role.id);
          const family = FONT_FAMILIES.find((item) => item.name === f.family) || FONT_FAMILIES[0];
          const changed = Boolean(fonts?.[role.id] && Object.keys(fonts[role.id]!).length);
          return (
            <section key={role.id} className="lp-fonts-role">
              <div className="lp-fonts-role-head">
                <div>
                  <b>{role.label}</b>
                  <span>{role.hint}</span>
                </div>
                {changed && <button type="button" className="lp-fonts-link" onClick={() => reset(role.id)}><RotateCcw /><span>Volver</span></button>}
              </div>
              <div
                className="lp-fonts-sample"
                style={{
                  fontFamily: `'${f.family}', 'Geist', sans-serif`,
                  fontWeight: f.weight,
                  fontStyle: f.italic ? 'italic' : 'normal',
                  letterSpacing: `${f.track / 100}em`,
                  textTransform: f.upper ? 'uppercase' : 'none',
                }}
              >
                {role.sample}
              </div>
              <div className="lp-fonts-row">
                <select
                  value={family.name}
                  aria-label={`Fuente de ${role.label}`}
                  onChange={(e) => {
                    const next = FONT_FAMILIES.find((item) => item.name === e.target.value)!;
                    // Si el peso elegido no existe en la fuente nueva, el más cercano
                    const weight = next.weights.reduce((best, w) => (Math.abs(w - f.weight) < Math.abs(best - f.weight) ? w : best), next.weights[0]);
                    set(role.id, { family: next.name, weight });
                  }}
                >
                  {FONT_FAMILIES.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
                </select>
                <select value={f.weight} aria-label={`Peso de ${role.label}`} onChange={(e) => set(role.id, { weight: Number(e.target.value) })}>
                  {family.weights.map((w) => <option key={w} value={w}>{WEIGHT_NAMES[w] || w}</option>)}
                </select>
                <button type="button" className="lp-fonts-toggle is-italic" aria-pressed={f.italic} title="Itálica" onClick={() => set(role.id, { italic: !f.italic })}>I</button>
                <button type="button" className="lp-fonts-toggle" aria-pressed={f.upper} title="Mayúsculas" onClick={() => set(role.id, { upper: !f.upper })}>AA</button>
              </div>
              <div className="lp-fonts-row">
                <label className="lp-fonts-range">
                  <span>Tamaño <em>{f.size}%</em></span>
                  <input type="range" min={60} max={160} step={5} value={f.size} onChange={(e) => set(role.id, { size: Number(e.target.value) })} />
                </label>
                <label className="lp-fonts-range">
                  <span>Espaciado <em>{(f.track / 100).toLocaleString('es-AR')}</em></span>
                  <input type="range" min={-6} max={40} step={1} value={f.track} onChange={(e) => set(role.id, { track: Number(e.target.value) })} />
                </label>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
