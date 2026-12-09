/**
 * Escudos con el mismo catálogo que el dashboard: football-logos (el paquete y su lista
 * en vivo) y los subidos a mano allá, que el dashboard manda junto con cada preselección.
 * Se devuelven embebidos (data URL) para que el informe no dependa de ningún servidor.
 */
const CUSTOM_KEY = 'scouting_club_crests_v1'; // la misma clave que lee el dashboard

type Resolver = typeof import('@dash/utils/footballLogos');
let ready: Promise<Resolver> | null = null;

function loadResolver() {
  ready ??= (async () => {
    try {
      const res = await fetch('/api/ib-scout/crests');
      const json = await res.json();
      if (json?.crests) localStorage.setItem(CUSTOM_KEY, JSON.stringify(json.crests));
    } catch {
      // Sin los escudos subidos a mano se usa solo el catálogo
    }
    // Se importa después de copiar los escudos: el módulo los lee al cargarse
    const resolver = await import('@dash/utils/footballLogos');
    // Espera la lista en vivo (si tarda, sigue con el catálogo de la app)
    const live = await import('@dash/utils/crestCatalogSearch');
    await new Promise<void>((resolve) => {
      const start = live.getLiveCrestsVersion();
      const timer = setTimeout(done, 4000);
      const stop = live.subscribeLiveCrests(() => { if (live.getLiveCrestsVersion() !== start) done(); });
      function done() { clearTimeout(timer); stop(); resolve(); }
      if (start > 0) done();
    });
    return resolver;
  })();
  return ready;
}

export function toDataUrl(src: string, size = 96): Promise<string | undefined> {
  if (src.startsWith('data:')) return Promise.resolve(src);
  const url = /^https:\/\//.test(src) ? `/api/crests/image?url=${encodeURIComponent(src)}` : src;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = url;
  });
}

/** Escudo del club (data URL) o undefined si el catálogo del dashboard no lo tiene. */
export async function findClubCrest(club: string, league?: string): Promise<string | undefined> {
  if (!club.trim()) return undefined;
  const { getClubCrestUrl } = await loadResolver();
  const url = getClubCrestUrl(club, league);
  return url ? toDataUrl(url) : undefined;
}

export interface CrestOption { name: string; country: string; url: string }

/** Varios escudos posibles para elegir a mano (buscador del informe). */
export async function searchCrests(query: string, preferredCountries: string[] = []): Promise<CrestOption[]> {
  if (query.trim().length < 2) return [];
  await loadResolver();
  const { listCrestCandidates } = await import('@dash/utils/crestCatalogSearch');
  return listCrestCandidates(query, preferredCountries, 30).map(({ name, country, url }) => ({ name, country, url }));
}

/** Imagen de un escudo lista para guardar: misma web (proxy del dashboard) y achicada. */
export const crestPreviewUrl = (src: string) => (/^https:\/\//.test(src) ? `/api/crests/image?url=${encodeURIComponent(src)}` : src);
