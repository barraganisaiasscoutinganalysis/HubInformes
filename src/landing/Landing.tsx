import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Download, Eye, FolderOpen, Image as ImageIcon, ImagePlus, UploadCloud, Send, Loader2, Pencil, Plus, Redo2, Trash2, Type, Undo2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  canRedoScout,
  canUndoScout,
  createScoutReport,
  deleteScoutReport,
  restoreScoutReport,
  flushScoutReport,
  isExportedView,
  exportedInformeId,
  informePlayer,
  getScoutReports,
  getScoutReportsVersion,
  subscribeScoutReports,
  undoScoutChange,
  redoScoutChange,
  updateScoutContext,
} from '../utils/scoutGenerator';
import type { PlayerInforme, ScoutReport } from '../utils/scoutGenerator';
import { resizeImageFile } from '../utils/scoutGeneratorExport';
import { getCountryCode } from '../utils/countryFlags';
import { leagueFlag } from '../utils/leagueFlag';
import { EditMode, Editable, useEditMode } from './Editable';
import { Consigna } from './Consigna';
import { Bruto } from './Bruto';
import { Neto } from './Neto';
import { InformePage, Informes } from './Informe';
import { Comparativa } from './Comparativa';
import { Resumen, hasResumen } from './Resumen';
import { Conclusion } from './Conclusion';
import { Disclaimer } from './Disclaimer';
import { DrivePanel } from './DrivePanel';
import { PublishPanel } from './PublishPanel';
import { PlayerCardPanel } from './PlayerCard';
import { refreshDriveStatus, useDrive } from '../utils/drive';
import { SectionHead } from './SectionHead';
import { FontPanel, fontVars, useFontLoader } from './FontPanel';
import './landing.css';
import './wrapped.css';
import './fonts.css';
import './playerCard.css';

const SELECTED_KEY = 'ib_scout_generator_selected';
const EDIT_KEY = 'ib_scout_landing_edit';

/** Arco de cancha y regla con el punto central (la firma visual de las filminas). */
function PitchArc() {
  const ticks = Array.from({ length: 27 }, (_, i) => 20 + i * 40);
  return (
    <svg className="lp-arc" viewBox="0 0 1080 460" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="lp-glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f9bd40" stopOpacity="0" />
          <stop offset="1" stopColor="#f9bd40" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <rect x="-400" y="370" width="1880" height="90" fill="url(#lp-glow)" />
      <circle cx="540" cy="460" r="370" fill="none" stroke="#f9bd40" strokeOpacity="0.22" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <line x1="-400" y1="370" x2="1480" y2="370" stroke="#f9bd40" strokeOpacity="0.35" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {ticks.map((x, i) => (
        <line key={x} x1={x} x2={x} y1={i % 3 === 1 ? 352 : 360} y2="370" stroke="#f9bd40" strokeOpacity={i % 3 === 1 ? 0.45 : 0.3} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      ))}
      <circle cx="540" cy="370" r="6" fill="#f9bd40" />
    </svg>
  );
}

function Hero({ report }: { report: ScoutReport }) {
  const edit = useEditMode();
  const ctx = report.context;
  const set = (change: Parameters<typeof updateScoutContext>[1]) => updateScoutContext(report.id, change);
  const upload = async (file?: File) => {
    if (!file) return;
    try {
      set({ coverImage: await resizeImageFile(file, 2000) });
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo cargar la imagen.');
    }
  };
  return (
    <section className="lp-hero" id="inicio">
      {ctx.coverImage && <div className="lp-hero-photo" style={{ backgroundImage: `url("${ctx.coverImage}")` }} />}
      <div className="lp-hero-veil" />
      <PitchArc />
      <div className="lp-hero-top">
        <Editable as="span" className="k" value={ctx.coverKicker} placeholder="Perfil para" onChange={(coverKicker) => set({ coverKicker })} />
        <Editable as="span" className="h" value={ctx.coverHeadline} placeholder="Liga AUF Uruguay" onChange={(coverHeadline) => set({ coverHeadline })} />
        {(edit || ctx.client) && (
          <span className="lp-hero-client">Para <Editable value={ctx.client} placeholder="club o cliente" onChange={(client) => set({ client })} /></span>
        )}
      </div>
      <div className="lp-hero-focus">
        <Editable as="span" className="k" value={ctx.focusKicker} placeholder="En el foco" onChange={(focusKicker) => set({ focusKicker })} />
        <Editable as="h1" className="h" value={ctx.focusTitle} placeholder="Lateral izquierdo" onChange={(focusTitle) => set({ focusTitle })} />
        <Editable as="p" className="s" rich multiline value={ctx.coverSummary} placeholder="Laterales izquierdos **SUB-27** para ojear basado en métricas" onChange={(coverSummary) => set({ coverSummary })} />
        <a className="lp-cta" href={hasResumen(report) ? '#resumen' : '#consigna'}><span>Ver el informe</span><i>↓</i></a>
      </div>
      {edit && (
        <div className="lp-hero-photo-tools">
          <label className="ed-chip">
            <ImagePlus /><span>{ctx.coverImage ? 'Cambiar foto de fondo' : 'Foto de fondo'}</span>
            <input type="file" accept="image/*" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {ctx.coverImage && <button type="button" className="ed-chip" onClick={() => set({ coverImage: undefined })}><X /><span>Quitar</span></button>}
        </div>
      )}
    </section>
  );
}

/** Lugar de las secciones que vienen: solo se ve mientras se edita. */
function Upcoming({ id, number, title, text }: { id: string; number: string; title: string; text: string }) {
  if (!useEditMode()) return null;
  return (
    <section className="lp-section" id={id}>
      <SectionHead number={number} title={title} />
      <div className="lp-upcoming">{text}</div>
    </section>
  );
}

/** `ready`: la sección ya existe. Las que no, solo se listan mientras se edita. */
const NAV = [
  { href: '#consigna', label: 'Consigna', ready: true },
  { href: '#bruto', label: 'Scouting bruto', ready: true },
  { href: '#neto', label: 'Scouting neto', ready: true },
  { href: '#informes', label: 'Informes', ready: true },
  { href: '#comparativa', label: 'Comparativa', ready: true },
  { href: '#conclusion', label: 'Conclusión', ready: true },
];

/** Códigos de bandera de todo el informe: el HTML exportado lleva solo esas. */
function flagCodes(report: ScoutReport) {
  const codes = new Set<string>();
  const walk = (value: unknown, key = '') => {
    if (Array.isArray(value)) return value.forEach((item) => walk(item, key));
    if (value && typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      if (typeof obj.code === 'string' && typeof obj.name === 'string') codes.add(obj.code.toLowerCase());
      return Object.entries(obj).forEach(([k, v]) => walk(v, k));
    }
    if (typeof value === 'string' && key === 'meta') value.split('·').forEach((part) => { const code = /\d/.test(part) ? 'un' : getCountryCode(part.trim()); if (code !== 'un') codes.add(code); });
    if (typeof value === 'string' && /^(league|competition)$/i.test(key)) { const code = leagueFlag(value); if (code) codes.add(code); }
    if (typeof value === 'string' && /nationalit|country|pais/i.test(key)) {
      value.split(/[,/|]/).forEach((part) => { const code = getCountryCode(part.trim()); if (code && code !== 'un') codes.add(code); });
    }
  };
  walk(report);
  return [...codes];
}

/** Lo que lleva el HTML: el informe entero o, si se pasa un jugador, solo el suyo. */
export const onlyInforme = (report: ScoutReport, informe?: PlayerInforme): ScoutReport =>
  (informe ? { ...report, informes: [informe] } : report);

async function fetchExport(report: ScoutReport, informe?: PlayerInforme) {
  await flushScoutReport(report.id);
  const res = await fetch(`/api/ib-scout/export/${encodeURIComponent(report.id)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ flags: flagCodes(onlyInforme(report, informe)), informe: informe?.id }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'No se pudo armar el HTML.');
  const name = res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] || 'informe.html';
  return { res, name };
}

/** Arma el HTML sin bajarlo (para publicar). */
async function buildExportHtml(report: ScoutReport, informe?: PlayerInforme) {
  const { res, name } = await fetchExport(report, informe);
  return { name, html: await res.text() };
}

async function downloadHtml(report: ScoutReport, informe?: PlayerInforme) {
  const { res, name } = await fetchExport(report, informe);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { name, size: blob.size };
}

function stepHistory(id: string, back: boolean) {
  const what = back ? undoScoutChange(id) : redoScoutChange(id);
  const text = what ? `${back ? 'Deshecho' : 'Rehecho'}: ${what}` : back ? 'No hay más cambios para deshacer.' : 'No hay nada para rehacer.';
  toast(text, { id: 'historial', duration: 2500 });
}

/** Ctrl+Z deshace y Ctrl+Y (o Ctrl+Shift+Z) rehace. Mientras se escribe en un texto, primero se deshace lo tipeado. */
function useHistoryKeys(id: string | undefined, enabled: boolean) {
  useEffect(() => {
    if (!id || !enabled) return;
    const isText = (el: Element | null): el is HTMLElement => el instanceof HTMLElement
      && (el.isContentEditable || el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !/^(checkbox|radio|range|color|file|button)$/.test(el.type)));
    const textOf = (el: HTMLElement) => (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : el.innerText.trim());
    let start = { el: document.activeElement, text: isText(document.activeElement) ? textOf(document.activeElement) : '' };
    const onFocus = (event: FocusEvent) => {
      const el = event.target as Element;
      if (isText(el)) start = { el, text: textOf(el) };
    };
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.code === 'KeyZ' && !/^[a-z]$/i.test(event.key) ? 'z' : event.key.toLowerCase();
      const back = key === 'z' && !event.shiftKey;
      if (!back && key !== 'y' && key !== 'z') return;
      const el = document.activeElement;
      if (isText(el)) {
        // Texto abierto pero sin tocar: se cierra y se deshace el cambio anterior
        if (!back) return;
        if (start.el !== el || textOf(el) !== start.text) {
          // Lo deshace el navegador; si no responde, el texto vuelve a como estaba al abrirlo
          const typed = textOf(el);
          const original = start;
          if (el.isContentEditable && original.el === el) {
            setTimeout(() => { if (document.activeElement === el && textOf(el) === typed) el.innerText = original.text; }, 60);
          }
          return;
        }
        el.blur();
      }
      event.preventDefault();
      stepHistory(id, back);
    };
    document.addEventListener('focusin', onFocus);
    // En captura: antes que cualquier otro programa de la página
    window.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('focusin', onFocus); window.removeEventListener('keydown', onKey, true); };
  }, [id, enabled]);
}

/** Barra para manejar los informes. Solo existe en la app local, no en el HTML que se manda. */
function Toolbar({ reports, selected, informe, onSelect, edit, onEdit }: {
  reports: ScoutReport[];
  selected: ScoutReport | null;
  /** Jugador abierto: el HTML y el link salen solo con su informe. */
  informe?: PlayerInforme;
  onSelect: (id: string | null) => void;
  edit: boolean;
  onEdit: (edit: boolean) => void;
}) {
  const [fontsOpen, setFontsOpen] = useState(false);
  const [driveOpen, setDriveOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const { status: driveStatus } = useDrive();
  const [exporting, setExporting] = useState(false);
  const exportHtml = async () => {
    if (!selected || exporting) return;
    setExporting(true);
    const toastId = toast.loading('Armando el HTML… la primera vez tarda unos segundos.');
    try {
      const { name, size } = await downloadHtml(selected, informe);
      toast.success(`Listo: ${name} (${(size / 1024 / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB)`, { id: toastId });
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo armar el HTML.', { id: toastId });
    } finally {
      setExporting(false);
    }
  };
  const openInput = React.useRef<HTMLInputElement>(null);
  const [opening, setOpening] = useState(false);
  const openHtml = async (file?: File) => {
    if (!file || opening) return;
    setOpening(true);
    const toastId = toast.loading(`Abriendo ${file.name}…`);
    try {
      const res = await fetch('/api/ib-scout/restore', { method: 'POST', headers: { 'Content-Type': 'text/html' }, body: file });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'No se pudo abrir ese HTML.');
      const source = data.report as ScoutReport;
      const existing = reports.find((item) => item.id === source.id);
      let mode: 'replace' | 'copy' = 'replace';
      if (existing) {
        mode = window.confirm(
          `Ya tenés "${existing.name}" abierto en la app.

Aceptar: reemplazarlo por la versión del HTML (se pierden los cambios hechos después de descargarlo).
Cancelar: sumarlo como una copia aparte.`,
        ) ? 'replace' : 'copy';
      }
      const restored = restoreScoutReport(source, mode);
      onSelect(restored.id);
      window.location.hash = '';
      toast.success(`Listo: "${restored.name}"${data.videos ? ` con ${data.videos} video${data.videos === 1 ? '' : 's'}` : ''}.`, { id: toastId });
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo abrir ese HTML.', { id: toastId });
    } finally {
      setOpening(false);
    }
  };
  const create = () => {
    const name = window.prompt('Nombre del informe nuevo', 'Lateral izquierdo para …');
    if (name == null) return;
    onSelect(createScoutReport({ name, kind: 'puesto' }).id);
    onEdit(true);
  };
  const remove = () => {
    if (!selected || !window.confirm(`¿Borrar "${selected.name}"? Se borra su archivo y no se puede deshacer.`)) return;
    deleteScoutReport(selected.id);
    onSelect(null);
  };
  if (!edit) {
    return (
      <div className="lp-toolbar is-min">
        <button type="button" onClick={() => onEdit(true)} title="Volver a editar"><Pencil /><span>Editar</span></button>
      </div>
    );
  }
  return (
    <div className="lp-toolbar" role="toolbar" aria-label="Informe">
      {reports.length > 0 && (
        <select value={selected?.id || ''} onChange={(e) => onSelect(e.target.value)} aria-label="Informe abierto">
          {reports.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      )}
      <button type="button" onClick={create} title="Informe nuevo"><Plus /><span>Nuevo</span></button>
      <button type="button" onClick={() => openInput.current?.click()} disabled={opening} title="Abrir un informe desde un HTML descargado (sirve de backup)">
        {opening ? <Loader2 className="lp-spin" /> : <FolderOpen />}<span>Abrir HTML</span>
      </button>
      <input ref={openInput} type="file" accept=".html,text/html" hidden onChange={(e) => { void openHtml(e.target.files?.[0]); e.target.value = ''; }} />
      {selected && <button type="button" onClick={remove} title="Borrar informe"><Trash2 /></button>}
      <span className="lp-toolbar-sep" />
      {selected && (
        <>
          <button type="button" disabled={!canUndoScout(selected.id)} onClick={() => stepHistory(selected.id, true)} title="Deshacer (Ctrl+Z)" aria-label="Deshacer"><Undo2 /></button>
          <button type="button" disabled={!canRedoScout(selected.id)} onClick={() => stepHistory(selected.id, false)} title="Rehacer (Ctrl+Y)" aria-label="Rehacer"><Redo2 /></button>
        </>
      )}
      <span className="lp-toolbar-sep" />
      {selected && (
        <button type="button" aria-pressed={fontsOpen} className={fontsOpen ? 'is-on' : undefined} onClick={() => { setFontsOpen((open) => !open); setDriveOpen(false); setPublishOpen(false); }} title="Cambiar las fuentes">
          <Type /><span>Fuentes</span>
        </button>
      )}
      {selected && (
        <button type="button" onClick={exportHtml} disabled={exporting} title={informe ? `Descargar solo el informe de ${informePlayer(informe).name} como un archivo HTML que se abre solo` : 'Descargar el informe como un archivo HTML que se abre solo'}>
          {exporting ? <Loader2 className="lp-spin" /> : <Download />}<span>{informe ? 'HTML del jugador' : 'Descargar HTML'}</span>
        </button>
      )}
      {selected && informe && (
        <button type="button" onClick={() => { setCardOpen(true); setDriveOpen(false); setFontsOpen(false); setPublishOpen(false); }} title={`Descargar en JPG el resumen de ${informePlayer(informe).name} como una imagen vertical`}>
          <ImageIcon /><span>JPG</span>
        </button>
      )}
      <button type="button" aria-pressed={driveOpen} className={driveOpen ? 'is-on' : undefined} onClick={() => { setDriveOpen((open) => !open); setFontsOpen(false); setPublishOpen(false); }} title="Google Drive: videos fuera del HTML">
        <UploadCloud /><span>Drive</span>{driveStatus?.connected && <i className="lp-toolbar-dot" aria-label="conectado" />}
      </button>
      {selected && (
        <button type="button" aria-pressed={publishOpen} className={publishOpen ? 'is-on' : undefined} onClick={() => { setPublishOpen((open) => !open); setDriveOpen(false); setFontsOpen(false); }} title={informe ? `Publicar solo el informe de ${informePlayer(informe).name} y copiar su link` : 'Publicar en el hub del dashboard y copiar el link'}>
          <Send /><span>{informe ? 'Publicar jugador' : 'Publicar'}</span>
        </button>
      )}
      {selected && publishOpen && <PublishPanel key={informe?.id || 'puesto'} report={selected} informe={informe} buildHtml={buildExportHtml} onClose={() => setPublishOpen(false)} />}
      {selected && informe && cardOpen && <PlayerCardPanel key={informe.id} report={selected} informe={informe} onClose={() => setCardOpen(false)} />}
      {driveOpen && <DrivePanel report={selected} onClose={() => setDriveOpen(false)} />}
      {selected && fontsOpen && <FontPanel reportId={selected.id} fonts={selected.fonts} others={reports.filter((item) => item.id !== selected.id)} onClose={() => setFontsOpen(false)} />}
      <button type="button" className="is-primary" onClick={() => onEdit(false)} title="Ver como lo ve el club"><Eye /><span>Vista final</span></button>
    </div>
  );
}

export function Landing() {
  useSyncExternalStore(subscribeScoutReports, getScoutReportsVersion);
  const reports = getScoutReports();
  const [selectedId, setSelectedId] = useState<string | null>(() => localStorage.getItem(SELECTED_KEY));
  const [edit, setEdit] = useState(() => !isExportedView && localStorage.getItem(EDIT_KEY) !== '0');
  // Vuelta de la página de Google: "?drive=ok" / "cancelado" / "error"
  useEffect(() => {
    if (isExportedView) return;
    void refreshDriveStatus();
    const result = new URLSearchParams(window.location.search).get('drive');
    if (!result) return;
    if (result === 'ok') toast.success('Google Drive conectado. Los videos nuevos se suben solos.');
    else if (result === 'cancelado') toast('No se conectó Google Drive (cancelaste el permiso).');
    else if (result === 'sin-permiso') toast.error('Falta el permiso de Drive: en la pantalla de Google marcá la casilla de Google Drive. Probá "Conectar" de nuevo.', { duration: 12000 });
    else toast.error('No se pudo conectar Google Drive. Probá de nuevo.');
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  }, []);
  // "#informe/<id>" abre el informe completo de un jugador en lugar de la página del puesto
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => { if (!isExportedView) localStorage.setItem(EDIT_KEY, edit ? '1' : '0'); }, [edit]);

  const selected = (isExportedView ? reports[0] : reports.find((item) => item.id === selectedId) || reports[reports.length - 1]) || null;
  useFontLoader(selected?.fonts);
  useHistoryKeys(selected?.id, edit && !isExportedView);
  const openInforme = exportedInformeId ? selected?.informes?.find((inf) => inf.id === exportedInformeId) : hash.startsWith('#informe/') ? selected?.informes?.find((inf) => inf.id === decodeURIComponent(hash.slice(9))) : undefined;
  // Al volver, que baje a la sección de informes
  useEffect(() => {
    if (!openInforme && hash === '#informes') requestAnimationFrame(() => document.getElementById('informes')?.scrollIntoView());
  }, [hash, Boolean(openInforme)]);
  useEffect(() => {
    if (selected && !isExportedView) localStorage.setItem(SELECTED_KEY, selected.id);
  }, [selected?.id]);
  useEffect(() => {
    const heading = openInforme ? informePlayer(openInforme).name : selected?.context.focusTitle || selected?.name;
    document.title = heading ? `${heading} · Informe de scouting` : 'Informe de scouting';
  }, [selected?.context.focusTitle, selected?.name, openInforme?.id]);

  return (
    <EditMode.Provider value={edit}>
      <div className="lp" data-edit={edit} style={fontVars(selected?.fonts)}>
        <header className="lp-header">
          <a href="#inicio" className="lp-logo" aria-label="Ir al inicio"><img src="/Logoscouting.png" alt="Isaías Barragán — Scouting and Video Analysis" /></a>
          {selected && !openInforme && (
            <nav className="lp-nav" aria-label="Secciones">
              {NAV.filter((item) => edit || (item.href === '#bruto' ? Boolean(selected.bruto) : item.href === '#neto' ? Boolean(selected.neto?.some((pick) => selected.bruto?.rows.some((row) => row.key === pick.key))) : item.href === '#informes' ? Boolean(selected.informes?.length) : item.href === '#conclusion' ? Boolean(selected.conclusion?.text.trim() || selected.conclusion?.picks.length) : item.href === '#comparativa' ? (selected.neto || []).filter((pick) => selected.bruto?.rows.some((row) => row.key === pick.key)).length >= 2 : item.ready)).map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
            </nav>
          )}
          {selected && (
            <Editable className="lp-date" value={selected.context.reportDate} placeholder="Diciembre 2026" onChange={(reportDate) => updateScoutContext(selected.id, { reportDate })} />
          )}
        </header>

        {selected && openInforme ? (
          <main>
            <InformePage report={selected} informe={openInforme} />
          </main>
        ) : selected ? (
          <main>
            <Hero report={selected} />
            <Resumen report={selected} />
            <Consigna context={selected.context} onChange={(change) => updateScoutContext(selected.id, change)} />
            <Bruto report={selected} />
            <Neto report={selected} />
            <Informes report={selected} />
            <Comparativa report={selected} />
            <Conclusion report={selected} />
          </main>
        ) : (
          <main className="lp-empty">
            <p>No hay informes todavía.</p>
            <button type="button" className="lp-cta" onClick={() => { const r = createScoutReport({ name: 'Informe nuevo', kind: 'puesto' }); setSelectedId(r.id); }}><span>Crear el primero</span><i>+</i></button>
          </main>
        )}

        {selected && <Disclaimer report={selected} />}
        <footer className="lp-footer">
          <span>Isaías Barragán · Scouting and Video Analysis</span>
          {selected && <span>{selected.context.reportDate}</span>}
        </footer>

        {!isExportedView && <Toolbar reports={reports} selected={selected} informe={openInforme} onSelect={setSelectedId} edit={edit} onEdit={setEdit} />}
      </div>
    </EditMode.Provider>
  );
}
