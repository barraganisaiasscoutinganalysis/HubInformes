import React, { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import type { ScoutContext } from '../../utils/scoutGenerator';
import { splitBold } from '../../utils/scoutGenerator';

/** 'slide': filmina fija de 1080×1350. 'web': misma pieza con alto libre, para la landing. */
export type SlideVariant = 'slide' | 'web';

export const SLIDE_W = 1080;
export const SLIDE_H = 1350;

export function Rich({ text }: { text: string }) {
  return (
    <>
      {splitBold(text).map((part, index) => (part.bold ? <b key={index}>{part.text}</b> : <React.Fragment key={index}>{part.text}</React.Fragment>))}
    </>
  );
}

/** Arco de cancha y regla con el punto central, como en las plantillas del Figma. */
function PitchDecor() {
  const ticks = Array.from({ length: 27 }, (_, i) => 20 + i * 40);
  return (
    <svg className="ibsg-decor" viewBox="0 0 1080 460" aria-hidden="true">
      <defs>
        <linearGradient id="ibsg-glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f9bd40" stopOpacity="0" />
          <stop offset="1" stopColor="#f9bd40" stopOpacity="0.16" />
        </linearGradient>
      </defs>
      <rect x="0" y="370" width="1080" height="90" fill="url(#ibsg-glow)" />
      <circle cx="540" cy="460" r="370" fill="none" stroke="#f9bd40" strokeOpacity="0.22" strokeWidth="2" />
      <line x1="0" y1="370" x2="1080" y2="370" stroke="#f9bd40" strokeOpacity="0.35" strokeWidth="2" />
      {ticks.map((x, i) => (
        <line key={x} x1={x} x2={x} y1={i % 3 === 1 ? 352 : 360} y2="370" stroke="#f9bd40" strokeOpacity={i % 3 === 1 ? 0.45 : 0.3} strokeWidth="2" />
      ))}
      <circle cx="540" cy="370" r="7" fill="#f9bd40" />
    </svg>
  );
}

interface ShellProps {
  variant: SlideVariant;
  kind: string;
  image?: string;
  cta?: boolean;
  /** Sin la decoración de cancha (arco y regla). */
  plain?: boolean;
  children: React.ReactNode;
}

export const Shell = forwardRef<HTMLDivElement, ShellProps>(function Shell({ variant, kind, image, cta = true, plain = false, children }, ref) {
  return (
    <div ref={ref} className="ibsg-slide" data-variant={variant} data-kind={kind}>
      {image && <div className="ibsg-photo" style={{ backgroundImage: `url("${image}")` }} />}
      {image && <div className="ibsg-veil" />}
      {!plain && <PitchDecor />}
      <img className="ibsg-logo" src="/Logoscouting.png" alt="Isaías Barragán — Scouting and Video Analysis" crossOrigin="anonymous" />
      {children}
      {cta && (
        <div className="ibsg-cta" aria-hidden="true">
          <span>Deslizá para ver más</span>
          <i>→</i>
        </div>
      )}
    </div>
  );
});

/** Marca el cuerpo en rojo si el contenido no entra en la filmina. */
export function useOverflow(variant: SlideVariant, onOverflow?: (overflow: boolean) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || variant !== 'slide') return;
    const check = () => {
      const next = el.scrollHeight > el.clientHeight + 2;
      setOverflow(next);
      onOverflow?.(next);
    };
    check();
    const observer = new ResizeObserver(check);
    Array.from(el.children).forEach((child) => observer.observe(child));
    observer.observe(el);
    document.fonts?.ready.then(check).catch(() => {});
    return () => observer.disconnect();
  });
  return { ref, overflow };
}

interface SlideProps {
  context: ScoutContext;
  variant: SlideVariant;
  onOverflow?: (overflow: boolean) => void;
}

export const CoverSlide = forwardRef<HTMLDivElement, SlideProps>(function CoverSlide({ context, variant }, ref) {
  return (
    <Shell ref={ref} variant={variant} kind="cover" image={context.coverImage}>
      <div className="ibsg-cover-top">
        {context.coverKicker && <span className="k">{context.coverKicker}</span>}
        {context.coverHeadline && <span className="h">{context.coverHeadline}</span>}
      </div>
      {context.client && <div className="ibsg-cover-client">Para {context.client}</div>}
      <div className="ibsg-cover-focus">
        {context.focusKicker && <span className="k">{context.focusKicker}</span>}
        {context.focusTitle && <span className="h">{context.focusTitle}</span>}
        {context.coverSummary && <p className="s"><Rich text={context.coverSummary} /></p>}
      </div>
    </Shell>
  );
});

export const ContextSlide = forwardRef<HTMLDivElement, SlideProps>(function ContextSlide({ context, variant, onOverflow }, ref) {
  const { ref: bodyRef, overflow } = useOverflow(variant, onOverflow);
  const hasLeagues = Boolean(context.leagues.trim());
  const hasFlags = context.nationalities.length > 0;
  return (
    <Shell ref={ref} variant={variant} kind="context">
      <div className="ibsg-body" ref={bodyRef} data-overflow={overflow}>
        <h2 className="ibsg-title">{context.filtersTitle}</h2>
        {context.filtersSubtitle && <p className="ibsg-subtitle">{context.filtersSubtitle}</p>}
        <div className="ibsg-card">
          {context.filters.map((row) => (
            <div className="ibsg-row" key={row.id}>
              <span className="ibsg-row-label">{row.label}</span>
              <span className="ibsg-row-value" data-accent={Boolean(row.accent)}>{row.value}</span>
            </div>
          ))}
          {hasLeagues && (
            <div className="ibsg-block">
              <div className="ibsg-block-label">Ligas</div>
              <div className="ibsg-block-value">{context.leagues}</div>
            </div>
          )}
          {hasFlags && (
            <div className="ibsg-block">
              <div className="ibsg-block-label">Nacionalidad</div>
              <div className="ibsg-flags">
                {context.nationalities.map((nation) => (
                  <div className="ibsg-flag" key={`${nation.code}-${nation.name}`}>
                    <span className={`fi fi-${nation.code}`} />
                    <span>{nation.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        {context.objective && <p className="ibsg-rich ibsg-callout"><Rich text={context.objective} /></p>}
      </div>
    </Shell>
  );
});

function NumberedCard({ title, pill, items }: { title: string; pill?: string; items: string[] }) {
  return (
    <div className="ibsg-card" data-tone="quiet">
      <div className="ibsg-list-head">
        <span>{title}</span>
        {pill && <span className="ibsg-pill">{pill}</span>}
      </div>
      {items.map((item, index) => (
        <div className="ibsg-item" key={`${index}-${item}`}>
          <span className="ibsg-item-num">{String(index + 1).padStart(2, '0')}</span>
          <span>{item}</span>
        </div>
      ))}
    </div>
  );
}

export const RequirementsSlide = forwardRef<HTMLDivElement, SlideProps>(function RequirementsSlide({ context, variant, onOverflow }, ref) {
  const { ref: bodyRef, overflow } = useOverflow(variant, onOverflow);
  const requirements = context.requirements.filter((item) => item.trim());
  const virtues = context.virtues.filter((item) => item.trim());
  return (
    <Shell ref={ref} variant={variant} kind="requirements">
      <div className="ibsg-body" ref={bodyRef} data-overflow={overflow}>
        <h2 className="ibsg-title"><span className="is-light">Lo que se </span>busca</h2>
        <p className="ibsg-subtitle">
          {context.client ? <>Lo que pide <b>{context.client}</b> y las virtudes que priorizo.</> : 'Requerimientos del pedido y virtudes que priorizo.'}
        </p>
        <div className="ibsg-two">
          {requirements.length > 0 && <NumberedCard title="Requerimientos" pill="El pedido" items={requirements} />}
          {virtues.length > 0 && <NumberedCard title="Virtudes buscadas" items={virtues} />}
        </div>
      </div>
    </Shell>
  );
});

/** Muestra una pieza de 1080 de ancho achicada al ancho disponible. */
export function Scaled({ width = SLIDE_W, children }: { width?: number; children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ scale: 0.4, height: 0 });
  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const update = () => {
      const scale = o.clientWidth / width;
      setBox({ scale, height: i.offsetHeight * scale });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(o);
    observer.observe(i);
    return () => observer.disconnect();
  }, [width]);
  return (
    <div className="ibsg-scaled" ref={outer} style={{ height: box.height || undefined }}>
      <div ref={inner} style={{ width, transform: `scale(${box.scale})` }}>{children}</div>
    </div>
  );
}
