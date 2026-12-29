/**
 * Redes sociales: capturas de los perfiles del jugador y el veredicto del scout sobre
 * cómo se maneja fuera de la cancha. Las capturas viajan adentro del informe (también en el HTML).
 */
import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Eye, ImageUp, Loader2, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { PlayerInforme, PlayerSocial, ScoutReport, SocialLevel, SocialShot } from '../utils/scoutGenerator';
import { updateScoutInforme } from '../utils/scoutGenerator';
import { resizeImageFile } from '../utils/scoutGeneratorExport';
import { Editable, useEditMode } from './Editable';

const NETWORKS = ['Instagram', 'TikTok', 'X', 'Facebook', 'YouTube', 'LinkedIn', 'Otra'];

const LEVELS: { id: SocialLevel; label: string; icon: React.ReactNode }[] = [
  { id: 'good', label: 'Buen manejo', icon: <Check /> },
  { id: 'watch', label: 'A tener en cuenta', icon: <Eye /> },
  { id: 'risk', label: 'Señal de alerta', icon: <AlertTriangle /> },
];

export const hasSocial = (social?: PlayerSocial) => Boolean(social?.shots?.length || social?.verdict?.trim() || social?.level);

/** Si es más ancha que alta (captura de compu), ocupa dos lugares de la grilla. */
const isWide = (src: string) => new Promise<boolean>((resolve) => {
  const img = new Image();
  img.onload = () => resolve(img.width > img.height);
  img.onerror = () => resolve(false);
  img.src = src;
});

const shotName = (shot: SocialShot) => (shot.network && shot.network !== 'Otra' ? shot.network : 'Redes sociales');

function Viewer({ shots, index, onIndex, onClose }: { shots: SocialShot[]; index: number; onIndex: (index: number) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const box = dialog.current;
    if (box && !box.open) box.showModal();
    return () => box?.close();
  }, []);
  const shot = shots[index];
  const go = (delta: number) => onIndex((index + delta + shots.length) % shots.length);
  return (
    <dialog
      ref={dialog}
      className="inf-social-view"
      aria-label={`Captura de ${shotName(shot)}`}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
        if (shots.length < 2) return;
        if (e.key === 'ArrowLeft') go(-1);
        if (e.key === 'ArrowRight') go(1);
      }}
    >
      <img src={shot.src} alt={shot.note || `Captura de ${shotName(shot)}`} />
      <div className="inf-social-view-bar">
        {shots.length > 1 && <button type="button" aria-label="Anterior" onClick={() => go(-1)}><ArrowLeft /></button>}
        <span>{shotName(shot)}{shots.length > 1 && ` · ${index + 1} de ${shots.length}`}</span>
        {shots.length > 1 && <button type="button" aria-label="Siguiente" onClick={() => go(1)}><ArrowRight /></button>}
        <button type="button" aria-label="Cerrar" onClick={onClose}><X /></button>
      </div>
    </dialog>
  );
}

export function SocialSection({ report, informe }: { report: ScoutReport; informe: PlayerInforme }) {
  const edit = useEditMode();
  const social = informe.social || {};
  const shots = social.shots || [];
  const level = LEVELS.find((item) => item.id === social.level);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // Las capturas tardan un instante en achicarse: se suman a lo que haya en ese momento
  const latest = useRef(social);
  latest.current = social;
  const save = (change: Partial<PlayerSocial>) => updateScoutInforme(report.id, informe.id, { social: { ...latest.current, ...change } });

  const add = async (files: File[]) => {
    const images = files.filter((file) => file.type.startsWith('image/'));
    if (images.length === 0) { toast.error('Elegí una imagen (captura de pantalla).'); return; }
    setBusy(true);
    const network = shots[shots.length - 1]?.network || 'Instagram';
    const added: SocialShot[] = [];
    for (const file of images) {
      try {
        const src = await resizeImageFile(file, 1600);
        added.push({ id: `red_${Date.now().toString(36)}_${added.length}`, src, wide: await isWide(src), network });
      } catch (err: any) {
        toast.error(`${file.name}: ${err?.message || 'no se pudo leer la imagen.'}`);
      }
    }
    setBusy(false);
    if (added.length) save({ shots: [...(latest.current.shots || []), ...added] });
  };

  // Pegar una captura con Ctrl+V, mientras la sección esté a la vista
  const addRef = useRef(add);
  addRef.current = add;
  useEffect(() => {
    if (!edit) return;
    const onPaste = (event: ClipboardEvent) => {
      const files = [...(event.clipboardData?.files || [])].filter((file) => file.type.startsWith('image/'));
      const box = root.current?.getBoundingClientRect();
      if (!files.length || !box || box.bottom < 0 || box.top > window.innerHeight) return;
      event.preventDefault();
      void addRef.current(files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [edit]);

  const patch = (id: string, change: Partial<SocialShot>) => save({ shots: shots.map((shot) => (shot.id === id ? { ...shot, ...change } : shot)) });
  const move = (index: number, delta: number) => {
    const next = [...shots];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    save({ shots: next });
  };

  return (
    <div className="inf-social" ref={root}>
      {shots.length > 0 && (
        <div className="inf-social-shots">
          {shots.map((shot, index) => (
            <figure key={shot.id} className={`inf-social-shot${shot.wide ? ' is-wide' : ''}`}>
              <button type="button" className="inf-social-frame" onClick={() => setOpen(index)} aria-label={`Ampliar la captura de ${shotName(shot)}`}>
                <img src={shot.src} alt="" />
              </button>
              {(edit || shot.note || shotName(shot) !== 'Redes sociales') && (
                <figcaption>
                  {edit ? (
                    <div className="inf-social-tools">
                      <select value={shot.network || 'Otra'} aria-label="Red social" onChange={(e) => patch(shot.id, { network: e.target.value })}>
                        {NETWORKS.map((name) => <option key={name}>{name}</option>)}
                      </select>
                      <button type="button" title="Mover antes" aria-label="Mover antes" disabled={index === 0} onClick={() => move(index, -1)}><ArrowLeft /></button>
                      <button type="button" title="Mover después" aria-label="Mover después" disabled={index === shots.length - 1} onClick={() => move(index, 1)}><ArrowRight /></button>
                      <button type="button" title="Quitar la captura" aria-label="Quitar la captura" onClick={() => save({ shots: shots.filter((item) => item.id !== shot.id) })}><Trash2 /></button>
                    </div>
                  ) : shotName(shot) !== 'Redes sociales' && <b>{shot.network}</b>}
                  <Editable as="p" className="inf-video-note" multiline value={shot.note || ''} placeholder="Qué se ve acá (opcional)" onChange={(note) => patch(shot.id, { note })} />
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}

      {edit && (
        <label
          className={`inf-social-add${over ? ' is-over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); void add([...e.dataTransfer.files]); }}
        >
          {busy ? <Loader2 className="lp-spin" /> : <ImageUp />}
          <span><b>Sumar capturas</b>Tocá para elegirlas, soltalas acá o pegalas con Ctrl+V.</span>
          <input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => { const files = [...(e.target.files || [])]; e.target.value = ''; if (files.length) void add(files); }} />
        </label>
      )}

      {(edit || social.verdict?.trim() || level) && (
        <div className="inf-card inf-quote inf-overview">
          <div className="inf-card-head inf-social-head">
            <h3>Veredicto fuera de la cancha</h3>
            {edit ? (
              <div className="inf-social-levels" role="group" aria-label="Resultado">
                {LEVELS.map((item) => (
                  <button key={item.id} type="button" className={`inf-social-level is-${item.id}`} aria-pressed={social.level === item.id} onClick={() => save({ level: social.level === item.id ? undefined : item.id })}>
                    {item.icon}<span>{item.label}</span>
                  </button>
                ))}
              </div>
            ) : level && <span className={`inf-social-level is-${level.id} is-on`}>{level.icon}<span>{level.label}</span></span>}
          </div>
          <Editable
            as="p"
            className="inf-text"
            multiline
            rich
            value={social.verdict || ''}
            placeholder="Cómo se maneja fuera de la cancha: qué publica, cómo se muestra, cómo trata al club y a los hinchas, y si hay algo que convenga mirar. Lo que va entre **dos asteriscos** queda resaltado."
            onChange={(verdict) => save({ verdict })}
          />
        </div>
      )}

      {open !== null && shots[open] && <Viewer shots={shots} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}
