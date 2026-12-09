import React from 'react';
import type { ScoutReport } from '../../utils/scoutGenerator';
import { ContextSlide, CoverSlide, RequirementsSlide, SlideVariant } from './Slides';
import { PlayerCareerSlide, PlayerProfileSlide } from './PlayerSlides';

export interface SlideRenderProps {
  variant: SlideVariant;
  slideRef: (node: HTMLDivElement | null) => void;
  onOverflow?: (overflow: boolean) => void;
}

export interface ReportSlide {
  key: string;
  label: string;
  render: (props: SlideRenderProps) => React.ReactElement;
}

/** Todas las filminas del informe en orden: contexto y, por cada jugador, su ficha. */
export function reportSlides(report: ScoutReport): ReportSlide[] {
  const context = report.context;
  const slides: ReportSlide[] = [
    { key: 'cover', label: 'Portada', render: ({ variant, slideRef, onOverflow }) => <CoverSlide ref={slideRef} context={context} variant={variant} onOverflow={onOverflow} /> },
    { key: 'context', label: 'Contexto · Filtros', render: ({ variant, slideRef, onOverflow }) => <ContextSlide ref={slideRef} context={context} variant={variant} onOverflow={onOverflow} /> },
  ];
  if (context.requirements.some((item) => item.trim()) || context.virtues.some((item) => item.trim())) {
    slides.push({ key: 'requirements', label: 'Contexto · Requerimientos y virtudes', render: ({ variant, slideRef, onOverflow }) => <RequirementsSlide ref={slideRef} context={context} variant={variant} onOverflow={onOverflow} /> });
  }
  for (const player of report.players) {
    slides.push(
      { key: `${player.id}-profile`, label: `${player.name} · Ficha técnica`, render: ({ variant, slideRef, onOverflow }) => <PlayerProfileSlide ref={slideRef} player={player} variant={variant} onOverflow={onOverflow} /> },
      { key: `${player.id}-career`, label: `${player.name} · Trayectoria y lesiones`, render: ({ variant, slideRef, onOverflow }) => <PlayerCareerSlide ref={slideRef} player={player} variant={variant} onOverflow={onOverflow} /> },
    );
  }
  return slides;
}
