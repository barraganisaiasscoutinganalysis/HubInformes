/**
 * Panel de Google Drive en la barra: cargar credenciales, conectar y subir los videos pendientes.
 */
import React, { useEffect, useState } from 'react';
import { Check, Copy, FileUp, Loader2, LogOut, UploadCloud, X } from 'lucide-react';
import { toast } from 'sonner';
import type { ScoutReport } from '../utils/scoutGenerator';
import { pendingVideos, refreshDriveStatus, uploadVideoToDrive, useDrive } from '../utils/drive';

export function DrivePanel({ report, onClose }: { report: ScoutReport | null; onClose: () => void }) {
  const { status, uploading } = useDrive();
  const [busy, setBusy] = useState(false);
  const [batch, setBatch] = useState<{ done: number; total: number } | null>(null);
  const fileInput = React.useRef<HTMLInputElement>(null);
  useEffect(() => { void refreshDriveStatus(); }, []);

  const pending = report ? pendingVideos(report) : [];

  const loadClient = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try {
      const res = await fetch('/api/ib-scout/google/client', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: await f.text() });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      toast.success('Credenciales cargadas. Ahora conectá tu cuenta.');
      await refreshDriveStatus();
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo leer ese archivo.');
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    if (!window.confirm('¿Desconectar Google Drive? Los videos que ya subiste siguen en tu Drive.')) return;
    await fetch('/api/ib-scout/google/disconnect', { method: 'POST' });
    await refreshDriveStatus();
  };

  const uploadAll = async () => {
    if (!report || batch) return;
    const list = pendingVideos(report);
    setBatch({ done: 0, total: list.length });
    let ok = 0;
    for (const [i, { informeId, video }] of list.entries()) {
      try { if (await uploadVideoToDrive(report.id, informeId, video)) ok += 1; } catch (err: any) {
        toast.error(`"${video.title}": ${err?.message || 'no se pudo subir'}`);
      }
      setBatch({ done: i + 1, total: list.length });
    }
    setBatch(null);
    if (ok) toast.success(`Subí ${ok} video${ok === 1 ? '' : 's'} a Drive.`);
  };

  const copy = (text: string) => { void navigator.clipboard.writeText(text); toast.success('Copiado.'); };

  return (
    <div className="lp-drive" role="dialog" aria-label="Google Drive">
      <div className="lp-drive-head">
        <b>Google Drive</b>
        <button type="button" className="lp-drive-x" aria-label="Cerrar" onClick={onClose}><X /></button>
      </div>

      {!status ? (
        <p className="lp-drive-msg"><Loader2 className="lp-spin" /> Revisando la conexión…</p>
      ) : !status.configured ? (
        <>
          <p className="lp-drive-msg">Primero cargá el archivo de credenciales que bajaste de Google Cloud (un <code>.json</code>).</p>
          <div className="lp-drive-copy">
            <span>Dirección de retorno para Google Cloud:</span>
            <code>{status.redirectUri}</code>
            <button type="button" className="ed-chip" onClick={() => copy(status.redirectUri)}><Copy /><span>Copiar</span></button>
          </div>
          <button type="button" className="ed-chip is-gold" disabled={busy} onClick={() => fileInput.current?.click()}>
            {busy ? <Loader2 className="lp-spin" /> : <FileUp />}<span>Cargar credenciales</span>
          </button>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => { void loadClient(e.target.files?.[0]); e.target.value = ''; }} />
        </>
      ) : !status.connected ? (
        <>
          <p className="lp-drive-msg">Credenciales listas. Conectá tu cuenta de Google: se abre la página de Google, aceptás y volvés acá.</p>
          <a className="ed-chip is-gold" href="/api/ib-scout/google/connect"><UploadCloud /><span>Conectar con Google Drive</span></a>
          <button type="button" className="lp-drive-link" onClick={() => fileInput.current?.click()}>Cambiar credenciales</button>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => { void loadClient(e.target.files?.[0]); e.target.value = ''; }} />
        </>
      ) : (
        <>
          <p className="lp-drive-msg is-ok"><Check /> Conectado{status.email ? <> como <b>{status.email}</b></> : null}</p>
          <p className="lp-drive-hint">Los videos nuevos se suben solos a la carpeta <b>IB Scout – Videos</b>. El HTML usa el link de Drive y queda liviano.</p>
          {report && (
            pending.length > 0 ? (
              <button type="button" className="ed-chip is-gold" disabled={Boolean(batch) || uploading.size > 0} onClick={() => void uploadAll()}>
                {batch ? <Loader2 className="lp-spin" /> : <UploadCloud />}
                <span>{batch ? `Subiendo ${Math.min(batch.done + 1, batch.total)} de ${batch.total}…` : `Subir ${pending.length} video${pending.length === 1 ? '' : 's'} pendiente${pending.length === 1 ? '' : 's'}`}</span>
              </button>
            ) : <p className="lp-drive-hint is-ok"><Check /> Todos los videos de este informe ya están en Drive.</p>
          )}
          <button type="button" className="lp-drive-link" onClick={() => void disconnect()}><LogOut /> Desconectar</button>
        </>
      )}
    </div>
  );
}
