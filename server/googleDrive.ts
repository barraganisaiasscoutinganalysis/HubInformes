/**
 * Conexión con Google Drive (solo en la compu del analista).
 *
 * - Las credenciales de la app (el JSON que se baja de Google Cloud) y la sesión quedan en
 *   data/private/, que no se sube a GitHub.
 * - Permiso pedido: drive.file → la app solo ve y toca los archivos que ella misma crea.
 * - Los videos van a la carpeta "IB Scout – Videos" y los HTML a "IB Scout – Informes",
 *   compartidos como "cualquiera con el link puede ver".
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';

const API = '/api/ib-scout/google';
const SCOPE = 'https://www.googleapis.com/auth/drive.file openid email';
const FOLDERS = { videos: 'IB Scout – Videos', informes: 'IB Scout – Informes' } as const;

interface ClientInfo { client_id: string; client_secret: string }
interface Tokens { access_token: string; refresh_token?: string; expiry: number; email?: string; scope?: string }
interface DriveState { folders?: Partial<Record<keyof typeof FOLDERS, string>> }

let PRIVATE = '';
const file = (name: string) => path.join(PRIVATE, name);
const readJson = <T>(name: string): T | null => {
  try { return JSON.parse(fs.readFileSync(file(name), 'utf-8')) as T; } catch { return null; }
};
const writeJson = (name: string, data: unknown) => {
  fs.mkdirSync(PRIVATE, { recursive: true });
  fs.writeFileSync(file(name), JSON.stringify(data, null, 2));
};

const client = (): ClientInfo | null => {
  const raw = readJson<any>('google-client.json');
  const info = raw?.web || raw?.installed || raw;
  return info?.client_id && info?.client_secret ? { client_id: info.client_id, client_secret: info.client_secret } : null;
};

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
};
const readBody = async (req: IncomingMessage) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
};

let pendingState = '';
const redirectUri = (req: IncomingMessage) => `http://${req.headers.host || 'localhost:5174'}${API}/callback`;

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  const json: any = await res.json();
  if (!res.ok) throw new Error(json.error_description || json.error || 'Google rechazó el pedido.');
  return json;
}

/** Token vigente; lo renueva solo cuando vence. */
async function accessToken(): Promise<string> {
  const info = client();
  const tokens = readJson<Tokens>('google-token.json');
  if (!info || !tokens?.refresh_token) throw new Error('Drive no está conectado.');
  if (tokens.scope !== undefined && !tokens.scope.includes('auth/drive.file')) throw new Error('Falta el permiso de Drive. Desconectá y volvé a conectar marcando la casilla de Google Drive.');
  if (tokens.access_token && tokens.expiry > Date.now() + 60_000) return tokens.access_token;
  try {
    const json = await tokenRequest({ client_id: info.client_id, client_secret: info.client_secret, refresh_token: tokens.refresh_token, grant_type: 'refresh_token' });
    const next = { ...tokens, access_token: json.access_token, expiry: Date.now() + json.expires_in * 1000 };
    writeJson('google-token.json', next);
    return next.access_token;
  } catch (err: any) {
    if (/invalid_grant/i.test(String(err.message))) {
      fs.rmSync(file('google-token.json'), { force: true });
      throw new Error('Se venció la conexión con Drive. Volvé a conectarla.');
    }
    throw err;
  }
}

async function drive(pathAndQuery: string, init: RequestInit = {}) {
  const token = await accessToken();
  const res = await fetch(`https://www.googleapis.com/drive/v3/${pathAndQuery}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const json: any = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error?.message || `Drive respondió ${res.status}.`);
  return json;
}

/** Carpeta de la app en Drive (la crea la primera vez y la recuerda). */
async function folderId(kind: keyof typeof FOLDERS): Promise<string> {
  const state = readJson<DriveState>('drive-state.json') || {};
  const known = state.folders?.[kind];
  if (known) {
    try {
      const meta = await drive(`files/${known}?fields=id,trashed`);
      if (!meta.trashed) return known;
    } catch { /* la borraron: se crea de nuevo */ }
  }
  const created = await drive('files?fields=id', {
    method: 'POST',
    body: JSON.stringify({ name: FOLDERS[kind], mimeType: 'application/vnd.google-apps.folder' }),
  });
  writeJson('drive-state.json', { ...state, folders: { ...state.folders, [kind]: created.id } });
  return created.id;
}

/** Sube un archivo (subida reanudable, sirve para videos grandes) y lo deja visible con el link. */
export async function uploadToDrive(kind: keyof typeof FOLDERS, name: string, mimeType: string, data: Buffer, replaceId?: string): Promise<{ id: string; url: string }> {
  const token = await accessToken();
  const parent = await folderId(kind);
  let target = replaceId;
  if (target) {
    try { await drive(`files/${target}?fields=id,trashed`); } catch { target = undefined; }
  }
  const init = await fetch(
    target
      ? `https://www.googleapis.com/upload/drive/v3/files/${target}?uploadType=resumable`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable',
    {
      method: target ? 'PATCH' : 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mimeType, 'X-Upload-Content-Length': String(data.length) },
      body: JSON.stringify(target ? { name } : { name, parents: [parent] }),
    },
  );
  const location = init.headers.get('location');
  if (!init.ok || !location) throw new Error(`Drive no aceptó la subida (${init.status}).`);
  const put = await fetch(location, { method: 'PUT', headers: { 'Content-Length': String(data.length), 'Content-Type': mimeType }, body: new Uint8Array(data) });
  const uploaded: any = await put.json().catch(() => ({}));
  if (!put.ok || !uploaded.id) throw new Error(uploaded.error?.message || `No terminó la subida a Drive (${put.status}).`);
  if (!target) {
    await drive(`files/${uploaded.id}/permissions`, { method: 'POST', body: JSON.stringify({ role: 'reader', type: 'anyone' }) });
  }
  return { id: uploaded.id, url: `https://drive.google.com/file/d/${uploaded.id}/view` };
}

export const driveConnected = () => Boolean(client() && readJson<Tokens>('google-token.json')?.refresh_token);

export function googleDriveApi(): Plugin {
  return {
    name: 'ib-scout-google-drive',
    configureServer(server) {
      PRIVATE = path.resolve(server.config.root, 'data', 'private');
      const videosDir = path.resolve(server.config.root, 'data', 'videos');

      server.middlewares.use(async (req, res, next) => {
        const [url, query = ''] = (req.url || '').split('?');
        if (!url.startsWith(API)) return next();
        const action = url.slice(API.length).replace(/^\//, '');
        try {
          if (action === 'status' && req.method === 'GET') {
            const tokens = readJson<Tokens>('google-token.json');
            return send(res, 200, { success: true, configured: Boolean(client()), connected: driveConnected(), email: tokens?.email || null, redirectUri: redirectUri(req) });
          }

          // El JSON de credenciales que se baja de Google Cloud
          if (action === 'client' && req.method === 'POST') {
            const raw = JSON.parse((await readBody(req)).toString('utf-8') || '{}');
            const info = raw?.web || raw?.installed;
            if (!info?.client_id || !info?.client_secret) return send(res, 400, { success: false, error: 'Ese archivo no es el JSON de credenciales de Google (tiene que decir "web" o "installed").' });
            writeJson('google-client.json', raw);
            return send(res, 200, { success: true });
          }

          if (action === 'connect' && req.method === 'GET') {
            const info = client();
            if (!info) return send(res, 400, { success: false, error: 'Primero cargá las credenciales de Google.' });
            pendingState = crypto.randomBytes(16).toString('hex');
            const params = new URLSearchParams({
              client_id: info.client_id,
              redirect_uri: redirectUri(req),
              response_type: 'code',
              scope: SCOPE,
              access_type: 'offline',
              prompt: 'consent',
              state: pendingState,
            });
            res.statusCode = 302;
            res.setHeader('Location', `https://accounts.google.com/o/oauth2/v2/auth?${params}`);
            return res.end();
          }

          if (action === 'callback' && req.method === 'GET') {
            const params = new URLSearchParams(query);
            const back = (status: string) => { res.statusCode = 302; res.setHeader('Location', `/?drive=${status}`); res.end(); };
            if (params.get('error')) return back('cancelado');
            if (!pendingState || params.get('state') !== pendingState) return back('error');
            pendingState = '';
            const info = client();
            if (!info) return back('error');
            const json = await tokenRequest({ client_id: info.client_id, client_secret: info.client_secret, code: params.get('code') || '', redirect_uri: redirectUri(req), grant_type: 'authorization_code' });
            // En la pantalla de Google el permiso de Drive es una casilla aparte: si no se marcó, la conexión no sirve
            if (!String(json.scope || '').includes('auth/drive.file')) {
              if (json.refresh_token || json.access_token) void fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(json.refresh_token || json.access_token)}`, { method: 'POST' }).catch(() => {});
              return back('sin-permiso');
            }
            let email: string | undefined;
            try { email = JSON.parse(Buffer.from(String(json.id_token).split('.')[1], 'base64url').toString('utf-8')).email; } catch { /* sin mail */ }
            writeJson('google-token.json', { access_token: json.access_token, refresh_token: json.refresh_token, expiry: Date.now() + json.expires_in * 1000, email, scope: json.scope });
            return back('ok');
          }

          if (action === 'disconnect' && req.method === 'POST') {
            const tokens = readJson<Tokens>('google-token.json');
            if (tokens?.refresh_token) void fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(tokens.refresh_token)}`, { method: 'POST' }).catch(() => {});
            fs.rmSync(file('google-token.json'), { force: true });
            return send(res, 200, { success: true });
          }

          // Un video subido a la app → Drive
          if (action === 'video' && req.method === 'POST') {
            const body = JSON.parse((await readBody(req)).toString('utf-8') || '{}');
            const name = String(body.src || '').replace(/^\/api\/ib-scout\/videos\//, '');
            if (!/^[a-z0-9_]{3,40}\.(mp4|webm|mov|m4v)$/i.test(name)) return send(res, 400, { success: false, error: 'Ese video no es un archivo de la app.' });
            const local = path.join(videosDir, name);
            if (!fs.existsSync(local)) return send(res, 404, { success: false, error: 'No encuentro el archivo del video.' });
            const ext = path.extname(name).toLowerCase();
            const mime = ext === '.webm' ? 'video/webm' : ext === '.mov' ? 'video/quicktime' : 'video/mp4';
            const title = String(body.title || 'Video').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 120) || 'Video';
            const result = await uploadToDrive('videos', `${title}${ext}`, mime, fs.readFileSync(local));
            return send(res, 200, { success: true, ...result });
          }

          // Copia del HTML publicado → carpeta de informes (si ya había una, se reemplaza)
          if (action === 'informe' && req.method === 'POST') {
            const html = await readBody(req);
            if (!html.length) return send(res, 400, { success: false, error: 'Falta el HTML.' });
            const name = decodeURIComponent(String(req.headers['x-file-name'] || 'informe.html')).replace(/[\/:*?"<>|]+/g, ' ').slice(0, 140);
            const replaceId = String(req.headers['x-replace-id'] || '');
            const result = await uploadToDrive('informes', name, 'text/html', html, /^[\w-]{10,}$/.test(replaceId) ? replaceId : undefined);
            return send(res, 200, { success: true, ...result });
          }

          return send(res, 404, { success: false, error: 'No existe.' });
        } catch (err: any) {
          console.error('IBScoutGenerator: Drive', err);
          return send(res, 500, { success: false, error: err?.message || 'Falló la conexión con Drive.' });
        }
      });
    },
  };
}
