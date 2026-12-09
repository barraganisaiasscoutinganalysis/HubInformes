/**
 * Edición sobre la página: en modo edición cada texto se toca y se escribe ahí mismo.
 * En modo vista (y en el HTML que se manda) se ve limpio, sin controles.
 */
import React, { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import { Plus, Star, X } from 'lucide-react';
import { splitBold } from '../utils/scoutGenerator';

export const EditMode = createContext(false);
export const useEditMode = () => useContext(EditMode);

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

/** "texto con **negrita**": lo que va entre asteriscos sale en dorado. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {splitBold(text).map((part, index) => (part.bold ? <b key={index}>{part.text}</b> : <React.Fragment key={index}>{part.text}</React.Fragment>))}
    </>
  );
}

interface EditableProps {
  value: string;
  onChange: (value: string) => void;
  as?: keyof React.JSX.IntrinsicElements;
  className?: string;
  placeholder?: string;
  /** Permite saltos de línea (Enter). Si no, Enter confirma. */
  multiline?: boolean;
  /** Interpreta **negrita**. */
  rich?: boolean;
}

export function Editable({ value, onChange, as = 'span', className, placeholder = 'Escribí acá', multiline = false, rich = false }: EditableProps) {
  const edit = useEditMode();
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const Tag = as as any;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!editing || !el) return;
    el.innerText = value;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    // Solo al entrar en edición: mientras se escribe no se pisa el texto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const shown = value ? (rich ? <Rich text={value} /> : value) : null;

  if (!edit) return value ? <Tag className={className}>{shown}</Tag> : null;

  if (editing) {
    return (
      <Tag
        // key distinta: React arma un elemento nuevo y no mezcla lo escrito a mano con el texto formateado
        key="editing"
        ref={ref}
        className={cx(className, 'ed', 'is-editing', multiline && 'is-multi')}
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        onBlur={() => {
          const next = (ref.current?.innerText || '').replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
          if (next !== value) onChange(next);
          setEditing(false);
        }}
        onKeyDown={(e: React.KeyboardEvent) => {
          if (e.key === 'Enter' && !multiline) {
            e.preventDefault();
            ref.current?.blur();
          }
          if (e.key === 'Escape') {
            if (ref.current) ref.current.innerText = value;
            ref.current?.blur();
          }
        }}
      />
    );
  }

  return (
    <Tag
      key="view"
      className={cx(className, 'ed', !value && 'is-empty', multiline && 'is-multi')}
      tabIndex={0}
      title="Clic para editar"
      onClick={() => setEditing(true)}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          setEditing(true);
        }
      }}
    >
      {shown ?? placeholder}
    </Tag>
  );
}

/** Botones chiquitos que aparecen al pasar el mouse, solo en modo edición. */
export function RowTools({ onRemove, accent, onAccent, accentTitle = 'Resaltar en dorado' }: { onRemove?: () => void; accent?: boolean; onAccent?: () => void; accentTitle?: string }) {
  if (!useEditMode()) return null;
  return (
    <span className="ed-tools">
      {onAccent && (
        <button type="button" aria-pressed={Boolean(accent)} title={accentTitle} onClick={onAccent}><Star /></button>
      )}
      {onRemove && <button type="button" title="Quitar" onClick={onRemove}><X /></button>}
    </span>
  );
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  if (!useEditMode()) return null;
  return (
    <button type="button" className="ed-add" onClick={onClick}>
      <Plus /><span>{label}</span>
    </button>
  );
}

/** Lista de textos editable (requerimientos, virtudes...). */
export function TextList({ items, onChange, placeholder, addLabel, numbered = false, className }: {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
  addLabel: string;
  numbered?: boolean;
  className?: string;
}) {
  const edit = useEditMode();
  const shown = items.map((text, index) => ({ text, index })).filter((item) => edit || item.text.trim());
  return (
    <>
      <ol className={cx('lp-list', numbered && 'is-numbered', className)}>
        {shown.map(({ text, index }, position) => (
          <li key={index}>
            {numbered && <span className="lp-list-num">{String(position + 1).padStart(2, '0')}</span>}
            <Editable value={text} placeholder={placeholder} onChange={(value) => onChange(items.map((old, i) => (i === index ? value : old)))} />
            <RowTools onRemove={() => onChange(items.filter((_, i) => i !== index))} />
          </li>
        ))}
      </ol>
      <AddButton label={addLabel} onClick={() => onChange([...items, ''])} />
    </>
  );
}
