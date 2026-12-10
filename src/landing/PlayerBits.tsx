import React, { useRef, useState } from 'react';
import { ImageUp, X } from 'lucide-react';
import { toast } from 'sonner';
import { leagueFlag, leagueWithoutCountry } from '../utils/leagueFlag';
import { getCountryCode } from '../utils/countryFlags';
import { resizeImageFile } from '../utils/scoutGeneratorExport';
import { useEditMode } from './Editable';
import type { BrutoRow, ContextNationality } from '../utils/scoutGenerator';

/** Liga con la bandera de su país en vez del nombre del país: 🇦🇷 Primera Nacional. */
export function LeagueLabel({ league, keepText = false }: { league?: string | null; keepText?: boolean }) {
  if (!league) return null;
  const code = leagueFlag(league);
  if (!code) return <>{league}</>;
  return (
    <span className="lp-league">
      <span className={`fi fi-${code}`} aria-hidden />
      <span>{keepText ? league : leagueWithoutCountry(league)}</span>
    </span>
  );
}

/** Foto del jugador: en modo edición se cambia con un clic (se achica antes de guardarla). */
export function PlayerPhoto({ src, className, onChange }: { src?: string; className: string; onChange: (photo: string) => void }) {
  const edit = useEditMode();
  const input = useRef<HTMLInputElement>(null);
  const img = src ? <img className={className} src={src} alt="" /> : <span className={`${className} is-empty`} />;
  if (!edit) return img;
  return (
    <button type="button" className="lp-photo-edit" title="Cambiar la foto" onClick={() => input.current?.click()}>
      {img}
      <span className="lp-photo-edit-tag"><ImageUp /></span>
      <input ref={input} type="file" accept="image/*" hidden onChange={async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try { onChange(await resizeImageFile(file, 400)); } catch (err: any) { toast.error(err?.message || 'No se pudo leer la imagen.'); }
      }} />
    </button>
  );
}

/** "Central · 23 años · Argentina · €205 mil" con los países como bandera: Central · 23 años · 🇦🇷 · €205 mil. */
export function MetaWithFlags({ meta }: { meta: string }) {
  const parts = meta.split(/\s*·\s*/).filter(Boolean);
  return (
    <>
      {parts.map((part, i) => {
        const code = /\d/.test(part) ? 'un' : getCountryCode(part);
        return (
          <React.Fragment key={i}>
            {i > 0 && ' · '}
            {code !== 'un' ? <span className={`fi fi-${code} lp-meta-flag`} title={part} role="img" aria-label={part} /> : part}
          </React.Fragment>
        );
      })}
    </>
  );
}

/** Nacionalidades de una fila: las guardadas aparte o, si no hay, los países escritos en el meta. */
export function rowNationalities(row: BrutoRow): ContextNationality[] {
  if (row.nationalities) return row.nationalities;
  return row.meta.split(/\s*·\s*/)
    .filter((part) => part && !/\d/.test(part) && getCountryCode(part) !== 'un')
    .map((part) => ({ code: getCountryCode(part), name: part }));
}

/** El meta sin los países (van como bandera aparte). */
export const metaWithoutCountries = (meta: string) =>
  meta.split(/\s*·\s*/).filter((part) => part && (/\d/.test(part) || getCountryCode(part) === 'un')).join(' · ');

export function CountryFlags({ list, onChange }: { list: ContextNationality[]; onChange: (next: ContextNationality[]) => void }) {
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

