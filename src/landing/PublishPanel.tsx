/**
 * Publicar el informe en el hub del dashboard: arma el HTML liviano (videos como link de Drive),
 * guarda una copia en Drive y lo sube al hub. Devuelve el link para mandar.
 */
import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, ExternalLink, Loader2, LogOut, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import type { PlayerInforme, ScoutReport } from '../utils/scoutGenerator';
import { informePlayer, updateScoutInforme, updateScoutPublished } from '../utils/scoutGenerator';
import { pendingVideos, useDrive } from '../utils/drive';
import { HUB_URL, hubConfigured, hubSignIn, hubSignOut, publishToHub, useHubSession } from '../utils/hub';

type Step = { label: string; detail?: string } | null;

export function PublishPanel({ report, informe, buildHtml, onClose }: {
  report: ScoutReport;
  /** Si viene, se publica solo el informe de este jugador, con su propio link. */
  informe?: PlayerInforme;
  buildHtml: (report: ScoutReport, informe?: PlayerInforme) => Promise<{ name: string; html: string }>;
  onClose: () => void;
}) {
  const session = useHubSession();
  const { status: drive } = useDrive();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signing, setSigning] = useState(false);
  const [step, setStep] = useState<Step>(null);
  const pending = pendingVideos(informe ? { ...report, informes: [informe] } : report);
  const published = informe ? informe.published : report.published;
  const playerName = informe ? informePlayer(informe).name : undefined;
  const savePublished = (value: NonNullable<ScoutReport['published']>) =>
    (informe ? updateScoutInforme(report.id, informe.id, { published: value }, true) : updateScoutPublished(report.id, value));

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigning(true);
    try {
      await hubSignIn(email.trim(), password);
      setPassword('');
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo iniciar sesión.');
    } finally {
      setSigning(false);
    }
  };

  const publish = async () => {
    if (step) return;
    try {
      setStep({ label: 'Armando el HTML…' });
      const { name, html } = await buildHtml(report, informe);
      const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, ' ').trim() || name.replace(/\.html$/, '');

      let driveHtml: { id: string; url: string } | undefined;
      if (drive?.connected) {
        setStep({ label: 'Guardando la copia en Drive…' });
        try {
          const res = await fetch('/api/ib-scout/google/informe', {
            method: 'POST',
            headers: { 'Content-Type': 'text/html', 'x-file-name': encodeURIComponent(name), 'x-replace-id': published?.driveHtmlId || '' },
            body: html,
          });
          const json = await res.json();
          if (!json.success) throw new Error(json.error);
          driveHtml = { id: json.id, url: json.url };
        } catch (err: any) {
          toast.error(`No se guardó la copia en Drive (${err?.message || 'error'}). Sigo con la publicación.`);
        }
      }

      setStep({ label: 'Subiendo al hub…' });
      const result = await publishToHub(html, { title, fileName: name, playerName, club: informe ? informePlayer(informe).club || undefined : undefined, reportDate: new Date().toISOString().slice(0, 10) }, published, (done, total) => {
        setStep({ label: 'Subiendo al hub…', detail: `${Math.round((done / total) * 100)}%` });
      });
      savePublished({
        ...result,
        at: new Date().toISOString(),
        driveHtmlId: driveHtml?.id || published?.driveHtmlId,
        driveHtmlUrl: driveHtml?.url || published?.driveHtmlUrl,
      });
      void navigator.clipboard.writeText(result.url).catch(() => {});
      toast.success(published ? 'Publicado de nuevo. El link es el mismo (copiado).' : 'Publicado. Link copiado.');
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo publicar.');
    } finally {
      setStep(null);
    }
  };

  const copy = (text: string) => { void navigator.clipboard.writeText(text); toast.success('Link copiado.'); };

  return (
    <div className="lp-drive lp-publish" role="dialog" aria-label="Publicar">
      <div className="lp-drive-head">
        <b>{playerName ? `Publicar el informe de ${playerName}` : 'Publicar en el hub'}</b>
        <button type="button" className="lp-drive-x" aria-label="Cerrar" onClick={onClose}><X /></button>
      </div>

      {!hubConfigured ? (
        <p className="lp-drive-msg">Falta la configuración del hub (archivo <code>.env</code> con los datos de Supabase).</p>
      ) : session === undefined ? (
        <p className="lp-drive-msg"><Loader2 className="lp-spin" /> Revisando la sesión…</p>
      ) : !session ? (
        <form className="lp-publish-login" onSubmit={signIn}>
          <p className="lp-drive-hint">Entrá con tu cuenta del dashboard. La sesión queda guardada en esta compu.</p>
          <input type="email" autoComplete="username" placeholder="Mail" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input type="password" autoComplete="current-password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="submit" className="ed-chip is-gold" disabled={signing}>{signing ? <Loader2 className="lp-spin" /> : <Check />}<span>Entrar</span></button>
        </form>
      ) : (
        <>
          {pending.length > 0 && (
            <p className="lp-drive-hint is-warn">
              <AlertTriangle />
              <span>{pending.length} video{pending.length === 1 ? '' : 's'} todavía no {pending.length === 1 ? 'está' : 'están'} en Drive y {pending.length === 1 ? 'iría' : 'irían'} adentro del HTML. Subilos desde el botón Drive para que quede liviano.</span>
            </p>
          )}
          {!drive?.connected && <p className="lp-drive-hint">Drive no está conectado: se publica sin guardar la copia en Drive.</p>}

          {published && (
            <div className="lp-drive-copy">
              <span>Link para mandar · publicado {new Date(published.at).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}</span>
              <code>{published.url}</code>
              <div className="lp-publish-actions">
                <button type="button" className="ed-chip" onClick={() => copy(published.url)}><Copy /><span>Copiar</span></button>
                <a className="ed-chip" href={published.url} target="_blank" rel="noreferrer"><ExternalLink /><span>Abrir</span></a>
                {published.driveHtmlUrl && <a className="ed-chip" href={published.driveHtmlUrl} target="_blank" rel="noreferrer"><ExternalLink /><span>Copia en Drive</span></a>}
              </div>
            </div>
          )}

          <button type="button" className="ed-chip is-gold" disabled={Boolean(step)} onClick={() => void publish()}>
            {step ? <Loader2 className="lp-spin" /> : <Send />}
            <span>{step ? `${step.label}${step.detail ? ` ${step.detail}` : ''}` : published ? 'Publicar cambios (mismo link)' : 'Publicar'}</span>
          </button>
          <p className="lp-drive-hint">Vencimiento, desactivar el link y visitas se manejan en <a href={`${HUB_URL}`} target="_blank" rel="noreferrer">el dashboard → Compartidos</a>.</p>
          <button type="button" className="lp-drive-link" onClick={() => void hubSignOut()}><LogOut /> Salir de {session.user.email}</button>
        </>
      )}
    </div>
  );
}
