/** Selector "Comparar con": contra qué posición de la liga se mide al jugador. Vale para todo su informe y para la imagen. */
import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import type { PlayerInforme, ScoutReport } from '../utils/scoutGenerator';
import { sheetOf, updateScoutInforme } from '../utils/scoutGenerator';
import { EXACT_ROLES, WIDE_ROLES, buildCompare } from '../utils/leagueRoles';
import { hubConfigured, hubSignIn, useHubSession } from '../utils/hub';
import { COMPARISON_KEYS, pluralOf } from './Informe';

export function ComparePicker({ report, informe }: { report: ScoutReport; informe: PlayerInforme }) {
  const session = useHubSession();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [wanted, setWanted] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const original = informe.sheet.leagueComparisons.find((c) => c.playerFound);
  const chosen = informe.compare?.roleId || '';
  const stale = Boolean(informe.compare && informe.compare.forSheet !== informe.sheet.generatedAt);

  const apply = async (roleId: string, auto = false) => {
    setWanted(null);
    setNote(null);
    if (!roleId) { updateScoutInforme(report.id, informe.id, { compare: undefined }); return; }
    if (!session) { setWanted(roleId); return; }
    setBusy(true);
    try {
      const { compare, missing } = await buildCompare(informe, roleId, COMPARISON_KEYS);
      updateScoutInforme(report.id, informe.id, { compare }, auto);
      if (missing.length) setNote({ ok: false, text: `Sin cambios en ${missing.join(', ')}: no hay datos para ese grupo.` });
    } catch (err: any) {
      setNote({ ok: false, text: err?.message || 'No se pudo hacer la comparación. Probá de nuevo.' });
    } finally {
      setBusy(false);
    }
  };

  // Con una ficha nueva se rehace la misma elección
  useEffect(() => { if (stale && session && chosen) void apply(chosen, true); }, [stale, Boolean(session), chosen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Los arqueros solo se comparan entre ellos
  if (!original || original.position === 'G' || !hubConfigured) return null;
  const shown = sheetOf(informe).leagueComparisons.find((c) => c.playerFound)!;
  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await hubSignIn(email.trim(), password); setPassword(''); setNote({ ok: true, text: 'Listo. Ahora elegí la posición.' }); setWanted(null); }
    catch (err: any) { setNote({ ok: false, text: err?.message || 'No se pudo iniciar sesión.' }); }
    finally { setBusy(false); }
  };
  return (
    <div className="cmp-pick">
      <label>
        <span>Comparar con</span>
        <select value={wanted ?? (stale ? '' : chosen)} disabled={busy || session === undefined} onChange={(e) => void apply(e.target.value)}>
          <option value="">{pluralOf(original)} (según Sofascore)</option>
          <optgroup label="Posición exacta">{EXACT_ROLES.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}</optgroup>
          <optgroup label="Grupo completo">{WIDE_ROLES.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}</optgroup>
        </select>
        {busy && <Loader2 className="lp-spin" />}
      </label>
      <small>{shown.sampleSize} {pluralOf(shown).toLowerCase()} con {shown.minMinutes.toLocaleString('es-AR')}+ minutos</small>
      {note && <p className={note.ok ? undefined : 'is-warn'} role="status">{note.text}</p>}
      {wanted && !session && (
        <form className="lp-publish-login" onSubmit={signIn}>
          <p>Para leer la liga guardada, entrá con tu cuenta del dashboard. Queda guardada en esta compu.</p>
          <input type="email" autoComplete="username" placeholder="Mail" aria-label="Mail" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input type="password" autoComplete="current-password" placeholder="Contraseña" aria-label="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="submit" className="ed-chip is-gold" disabled={busy}><Check /><span>Entrar</span></button>
        </form>
      )}
    </div>
  );
}
