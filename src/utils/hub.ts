/**
 * Publicar en el hub del dashboard (ib-scout2.vercel.app → sección Compartidos).
 * Usa la misma base de Supabase que el dashboard y la sesión de tu cuenta: el informe
 * queda en shared_reports (datos) y shared_report_parts (el HTML en partes de 1 MB).
 */
import { createClient, type Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

const url = import.meta.env.VITE_SUPABASE_URL || '';
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const HUB_URL = (import.meta.env.VITE_HUB_URL || 'https://ib-scout2.vercel.app').replace(/\/$/, '');
export const hubConfigured = Boolean(url && key);
export const MAX_HUB_BYTES = 45 * 1024 * 1024;

export const supabase = createClient(url || 'http://127.0.0.1:54321', key || 'offline', {
  auth: { persistSession: true, storageKey: 'ibsg-hub-session' },
});

export function useHubSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    if (!hubConfigured) { setSession(null); return; }
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

export async function hubSignIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(/invalid/i.test(error.message) ? 'Mail o contraseña incorrectos.' : error.message);
}
export const hubSignOut = () => supabase.auth.signOut();

const PART_SIZE = 1_000_000;
function splitHtml(html: string): string[] {
  const parts: string[] = [];
  let start = 0;
  while (start < html.length) {
    let end = Math.min(html.length, start + PART_SIZE);
    const code = html.charCodeAt(end - 1);
    if (end < html.length && code >= 0xd800 && code <= 0xdbff) end -= 1;
    parts.push(html.slice(start, end));
    start = end;
  }
  return parts.length ? parts : [''];
}

const newToken = () => {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 24);
};

/**
 * El director abre el informe en su propia dirección (no en la del dashboard): ahí el informe
 * corre completo, con los videos de Drive, y no puede tocar la sesión del dashboard.
 */
export const VIEWER_URL = (import.meta.env.VITE_VIEWER_URL || 'https://ib-scout-informes.vercel.app').replace(/\/$/, '');
export const hubLink = (token: string) => `${VIEWER_URL}/?t=${token}`;

export interface PublishMeta { title: string; fileName: string; playerName?: string; club?: string; reportDate?: string }

/**
 * Sube el HTML. Si ya se publicó antes (y el registro sigue en el hub) cambia el archivo
 * y conserva el link; si no, crea uno nuevo.
 */
export async function publishToHub(html: string, meta: PublishMeta, previous: { hubId: string; token: string } | undefined, onProgress?: (done: number, total: number) => void) {
  const size = new Blob([html]).size;
  if (size > MAX_HUB_BYTES) throw new Error(`El HTML pesa ${(size / 1048576).toFixed(1)} MB y el hub acepta hasta 45 MB. Subí los videos a Drive primero.`);
  const fields = { title: meta.title, file_name: meta.fileName, size_bytes: size, player_name: meta.playerName || null, club: meta.club || null, report_date: meta.reportDate || null };

  let id = '';
  let token = '';
  let created = false;
  if (previous) {
    const { data } = await supabase.from('shared_reports').select('id, token').eq('id', previous.hubId).maybeSingle();
    if (data) { id = data.id; token = data.token; }
  }
  if (!id) {
    // Se crea desactivado: el link recién abre cuando el HTML está subido entero
    const { data, error } = await supabase.from('shared_reports').insert({ ...fields, active: false, token: newToken() }).select('id, token').single();
    if (error) throw new Error(/shared_report|schema cache|does not exist/i.test(error.message) ? 'Al hub le falta la tabla de Compartidos (migración 2026-12-08_shared_reports.sql).' : `No se pudo publicar: ${error.message}`);
    id = data.id; token = data.token; created = true;
  }

  const parts = splitHtml(html);
  try {
    const cleared = await supabase.from('shared_report_parts').delete().eq('report_id', id);
    if (cleared.error) throw new Error(cleared.error.message);
    for (let index = 0; index < parts.length; index += 1) {
      onProgress?.(index, parts.length);
      let error: { message: string } | null = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        ({ error } = await supabase.from('shared_report_parts').insert({ report_id: id, part: index, content: parts[index] }));
        if (!error) break;
      }
      if (error) throw new Error(`Se cortó la subida (parte ${index + 1} de ${parts.length}): ${error.message}`);
    }
    onProgress?.(parts.length, parts.length);
  } catch (err) {
    if (created) await supabase.from('shared_reports').delete().eq('id', id);
    throw err;
  }

  const update: Record<string, unknown> = { ...fields, updated_at: new Date().toISOString() };
  if (created) update.active = true;
  const { error } = await supabase.from('shared_reports').update(update).eq('id', id);
  if (error) throw new Error(error.message);
  return { hubId: id, token, url: hubLink(token) };
}
