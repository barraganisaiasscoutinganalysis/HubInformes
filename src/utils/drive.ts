/**
 * Estado de la conexión con Google Drive y subida de videos (lado de la app).
 */
import { useSyncExternalStore } from 'react';
import type { InformeVideo, ScoutReport } from './scoutGenerator';
import { getScoutReports, isExportedView, updateScoutInforme } from './scoutGenerator';

export interface DriveStatus { configured: boolean; connected: boolean; email: string | null; redirectUri: string }

let status: DriveStatus | null = null;
/** Videos subiéndose ahora (id del video). */
const uploading = new Set<string>();
let version = 0;
const listeners = new Set<() => void>();
const emit = () => { version += 1; listeners.forEach((l) => l()); };

export async function refreshDriveStatus() {
  if (isExportedView) return null;
  try {
    const res = await fetch('/api/ib-scout/google/status');
    const json = await res.json();
    if (json.success) status = { configured: json.configured, connected: json.connected, email: json.email, redirectUri: json.redirectUri };
  } catch {
    status = null;
  }
  emit();
  return status;
}

export function useDrive() {
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => version);
  return { status, uploading };
}

/** Video guardado en la app (no un link) que todavía no está en Drive. */
export const isLocalVideo = (video: InformeVideo) => video.src.startsWith('/api/ib-scout/videos/');
export const needsDrive = (video: InformeVideo) => isLocalVideo(video) && !video.drive;

/** Sube un video a Drive y lo marca en el informe. Devuelve true si salió bien. */
export async function uploadVideoToDrive(reportId: string, informeId: string, video: InformeVideo): Promise<boolean> {
  if (uploading.has(video.id)) return false;
  uploading.add(video.id);
  emit();
  try {
    const res = await fetch('/api/ib-scout/google/video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ src: video.src, title: video.title }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.error || 'No se pudo subir a Drive.');
    // Se lee el informe recién ahora: mientras subía pudieron cambiar otras cosas
    const informe = getScoutReports().find((r) => r.id === reportId)?.informes?.find((i) => i.id === informeId);
    if (informe) {
      updateScoutInforme(reportId, informeId, {
        videos: (informe.videos || []).map((v) => (v.id === video.id ? { ...v, drive: { id: json.id, url: json.url } } : v)),
      });
    }
    return true;
  } finally {
    uploading.delete(video.id);
    emit();
  }
}

/** Todos los videos del informe que faltan subir. */
export const pendingVideos = (report: ScoutReport) =>
  (report.informes || []).flatMap((inf) => (inf.videos || []).filter(needsDrive).map((video) => ({ informeId: inf.id, video })));
