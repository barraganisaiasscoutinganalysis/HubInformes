/**
 * API local de informes: cada informe es un JSON en data/ib-scout/<id>.json.
 * Corre dentro del servidor de Vite, así `npm run dev` levanta todo junto.
 * Claude edita esos archivos directo y la app los relee cada pocos segundos.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { execFileSync, spawn } from 'node:child_process';
import type { Plugin } from 'vite';

let DIR = path.resolve(process.cwd(), 'data', 'ib-scout');
let IMPORTS_DIR = path.resolve(process.cwd(), 'data', 'imports');
const BASE = '/api/ib-scout/reports';
/** Tablas que manda el dashboard (preselecciones) para usar en un informe. */
const IMPORTS = '/api/ib-scout/imports';
/** El dashboard corre en otro puerto: solo se aceptan pedidos desde la misma máquina. */
/** Escudos subidos a mano en el dashboard: los manda junto con cada preselección. */
const CRESTS = '/api/ib-scout/crests';
const VIDEOS = '/api/ib-scout/videos';
const EXPORT = '/api/ib-scout/export';
const RESTORE = '/api/ib-scout/restore';
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
/** El dashboard publicado también puede mandar tablas, siempre que este programa esté abierto en la misma compu. */
const WEB_ORIGINS = new Set(['https://ib-scout2.vercel.app']);
const isAllowedOrigin = (origin: string) => LOCAL_ORIGIN.test(origin) || WEB_ORIGINS.has(origin);
const fileFor = (id: string) => (/^[a-z0-9_-]{3,80}$/i.test(id) ? path.join(DIR, `${id}.json`) : null);

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
};

const readBody = (req: IncomingMessage) => new Promise<string>((resolve, reject) => {
  // Un acento puede caer partido entre dos trozos: se decodifica de corrido
  req.setEncoding('utf8');
  let data = '';
  req.on('data', (chunk) => { data += chunk; });
  req.on('end', () => resolve(data));
  req.on('error', reject);
});

function listReports() {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((file) => file.endsWith('.json')).flatMap((file) => {
    const full = path.join(DIR, file);
    try {
      const report = JSON.parse(fs.readFileSync(full, 'utf-8'));
      // Un cambio hecho a mano en el archivo cuenta como el más reciente
      const mtime = fs.statSync(full).mtime.toISOString();
      if (!report.updatedAt || Date.parse(mtime) > Date.parse(report.updatedAt) + 1500) report.updatedAt = mtime;
      return [report];
    } catch (err: any) {
      console.warn(`IBScoutGenerator: no se pudo leer ${file}:`, err.message);
      return [];
    }
  });
}

export function reportsApi(): Plugin {
  return {
    name: 'ib-scout-reports-api',
    configureServer(server) {
      DIR = path.resolve(server.config.root, 'data', 'ib-scout');
      IMPORTS_DIR = path.resolve(server.config.root, 'data', 'imports');

      const crestsFile = path.resolve(server.config.root, 'data', 'crests.json');
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (url !== CRESTS) return next();
        const origin = String(req.headers.origin || '');
        if (origin && isAllowedOrigin(origin)) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
          res.setHeader('Vary', 'Origin');
          // Chrome pide permiso explícito para que una web hable con un programa de la compu
          if (req.headers['access-control-request-private-network']) res.setHeader('Access-Control-Allow-Private-Network', 'true');
        } else if (origin) {
          return send(res, 403, { success: false, error: 'Origen no permitido.' });
        }
        if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
        try {
          if (req.method === 'GET') {
            const crests = fs.existsSync(crestsFile) ? JSON.parse(fs.readFileSync(crestsFile, 'utf-8')) : {};
            return send(res, 200, { success: true, crests });
          }
          if (req.method === 'POST') {
            const body = JSON.parse(await readBody(req));
            const crests = body?.crests;
            if (!crests || typeof crests !== 'object' || Array.isArray(crests)) return send(res, 400, { success: false, error: 'Faltan los escudos.' });
            const clean = Object.fromEntries(Object.entries(crests).filter(([k, v]) => typeof k === 'string' && typeof v === 'string' && v.startsWith('data:image/')));
            fs.mkdirSync(path.dirname(crestsFile), { recursive: true });
            fs.writeFileSync(crestsFile, JSON.stringify(clean), 'utf-8');
            return send(res, 200, { success: true, count: Object.keys(clean).length });
          }
          return send(res, 405, { success: false, error: 'Método no permitido.' });
        } catch (err: any) {
          return send(res, 500, { success: false, error: err.message });
        }
      });

      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (!url.startsWith(IMPORTS)) return next();
        const origin = String(req.headers.origin || '');
        if (origin && isAllowedOrigin(origin)) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
          res.setHeader('Vary', 'Origin');
          // Chrome pide permiso explícito para que una web hable con un programa de la compu
          if (req.headers['access-control-request-private-network']) res.setHeader('Access-Control-Allow-Private-Network', 'true');
        } else if (origin) {
          return send(res, 403, { success: false, error: 'Origen no permitido.' });
        }
        if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
        const id = decodeURIComponent(url.slice(IMPORTS.length).replace(/^\//, ''));
        try {
          if (req.method === 'GET' && !id) {
            if (!fs.existsSync(IMPORTS_DIR)) return send(res, 200, { success: true, imports: [] });
            const imports = fs.readdirSync(IMPORTS_DIR).filter((file) => file.endsWith('.json')).flatMap((file) => {
              try {
                const item = JSON.parse(fs.readFileSync(path.join(IMPORTS_DIR, file), 'utf-8'));
                return [{ sourceId: item.sourceId, title: item.title, rows: item.rows?.length || 0, exportedAt: item.exportedAt }];
              } catch { return []; }
            }).sort((a, b) => String(b.exportedAt).localeCompare(String(a.exportedAt)));
            return send(res, 200, { success: true, imports });
          }
          const file = /^[a-z0-9_-]{3,80}$/i.test(id) ? path.join(IMPORTS_DIR, `${id}.json`) : null;
          if (req.method === 'GET' && file) {
            if (!fs.existsSync(file)) return send(res, 404, { success: false, error: 'No existe.' });
            return send(res, 200, { success: true, table: JSON.parse(fs.readFileSync(file, 'utf-8')) });
          }
          if (req.method === 'POST' && !id) {
            const table = JSON.parse(await readBody(req));
            const target = table && /^[a-z0-9_-]{3,80}$/i.test(String(table.sourceId)) ? path.join(IMPORTS_DIR, `${table.sourceId}.json`) : null;
            if (!target || !Array.isArray(table.rows) || !Array.isArray(table.columns)) return send(res, 400, { success: false, error: 'Tabla inválida.' });
            fs.mkdirSync(IMPORTS_DIR, { recursive: true });
            fs.writeFileSync(target, `${JSON.stringify(table, null, 2)}
`, 'utf-8');
            return send(res, 200, { success: true });
          }
          return send(res, 405, { success: false, error: 'Método no permitido.' });
        } catch (err: any) {
          return send(res, 500, { success: false, error: err.message });
        }
      });

      // Videos de los informes: se suben como archivo y se sirven con Range para poder adelantar
      const videosDir = path.resolve(server.config.root, 'data', 'videos');
      const VIDEO_TYPES: Record<string, string> = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.m4v': 'video/mp4' };
      server.middlewares.use((req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (!url.startsWith(VIDEOS)) return next();
        const name = decodeURIComponent(url.slice(VIDEOS.length).replace(/^\//, ''));
        if (req.method === 'POST' && !name) {
          const original = String(req.headers['x-file-name'] || 'video.mp4');
          const ext = path.extname(original).toLowerCase();
          if (!VIDEO_TYPES[ext]) return send(res, 400, { success: false, error: 'Formato no soportado (mp4, webm, mov o m4v).' });
          const file = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}${ext}`;
          fs.mkdirSync(videosDir, { recursive: true });
          const out = fs.createWriteStream(path.join(videosDir, file));
          req.pipe(out);
          out.on('finish', () => send(res, 200, { success: true, src: `${VIDEOS}/${file}` }));
          out.on('error', (err) => send(res, 500, { success: false, error: err.message }));
          return;
        }
        if (!/^[a-z0-9_]{3,40}\.(mp4|webm|mov|m4v)$/i.test(name)) return send(res, 400, { success: false, error: 'Archivo inválido.' });
        const full = path.join(videosDir, name);
        if (req.method === 'DELETE') {
          if (fs.existsSync(full)) fs.unlinkSync(full);
          return send(res, 200, { success: true });
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { success: false, error: 'Método no permitido.' });
        if (!fs.existsSync(full)) return send(res, 404, { success: false, error: 'No existe.' });
        const size = fs.statSync(full).size;
        res.setHeader('Content-Type', VIDEO_TYPES[path.extname(name).toLowerCase()]);
        res.setHeader('Accept-Ranges', 'bytes');
        const range = /bytes=(\d*)-(\d*)/.exec(String(req.headers.range || ''));
        if (range) {
          const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
          const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
          if (start >= size || start > end) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${size}`); return res.end(); }
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
          res.setHeader('Content-Length', end - start + 1);
          if (req.method === 'HEAD') return res.end();
          return void fs.createReadStream(full, { start, end }).pipe(res);
        }
        res.setHeader('Content-Length', size);
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(full).pipe(res);
      });

      // Descargar el informe como un HTML que se abre solo, sin servidor
      const root = server.config.root;
      const templateFile = path.resolve(root, 'export-template', 'index.html');
      const newestSource = (dir: string): number => fs.readdirSync(dir, { withFileTypes: true }).reduce((max, entry) => {
        const full = path.join(dir, entry.name);
        return Math.max(max, entry.isDirectory() ? newestSource(full) : fs.statSync(full).mtimeMs);
      }, 0);
      let building: Promise<void> | null = null;
      const ensureTemplate = async () => {
        const sources = Math.max(
          newestSource(path.resolve(root, 'src')),
          fs.statSync(path.resolve(root, 'index.html')).mtimeMs,
          fs.statSync(path.resolve(root, 'vite.export.config.ts')).mtimeMs,
        );
        if (fs.existsSync(templateFile) && fs.statSync(templateFile).mtimeMs > sources) return;
        building ??= (async () => {
          const { build } = await import('vite');
          await build({ configFile: path.resolve(root, 'vite.export.config.ts'), mode: 'production' });
        })().finally(() => { building = null; });
        await building;
      };
      const MIME: Record<string, string> = { '.otf': 'font/otf', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
      const dataUri = (file: string) => `data:${MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'};base64,${fs.readFileSync(file).toString('base64')}`;
      /** Copia liviana del video para meter en el HTML (720p, cacheada al lado del original). */
      const exportVideo = async (local: string): Promise<string> => {
        // "-720s": codificado en modo lento; misma calidad que antes (SSIM medido) y ~10% menos peso
        const out = path.join(videosDir, '_export', `${path.basename(local, path.extname(local))}-720s.mp4`);
        if (fs.existsSync(out) && fs.statSync(out).mtimeMs > fs.statSync(local).mtimeMs) return out;
        fs.mkdirSync(path.dirname(out), { recursive: true });
        const part = `${out}.part`;
        const ok = await new Promise<boolean>((resolve) => {
          const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', local, '-vf', "scale='min(1280,iw)':-2", '-c:v', 'libx264', '-preset', 'slow', '-crf', '29', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', '-f', 'mp4', part]);
          ff.on('error', () => resolve(false));
          ff.on('close', (code) => resolve(code === 0));
        });
        // Se escribe aparte y recién al terminar bien pasa a la caché: si se corta a la mitad no queda un video roto
        if (ok && fs.existsSync(part)) { fs.renameSync(part, out); return out; }
        fs.rmSync(part, { force: true });
        return local;
      };
      const smallLogo = (original: string) => {
        const out = path.join(root, 'export-template', 'logo-160.png');
        if (fs.existsSync(out) && fs.statSync(out).mtimeMs > fs.statSync(original).mtimeMs) return out;
        try {
          fs.mkdirSync(path.dirname(out), { recursive: true });
          execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', original, '-vf', 'scale=-2:160:flags=lanczos', '-compression_level', '100', out]);
          return fs.existsSync(out) ? out : original;
        } catch {
          return original;
        }
      };
      const FONT_PREFIX: Record<string, string> = { 'Tactic Sans': 'TacticSans-', 'Tactic Sans Expanded': 'TacticSansExd-', 'Tactic Sans Extra Expanded': 'TacticSansExtExd-', Saira: 'Saira-' };
      const SAIRA_WEIGHTS: Record<string, number> = { Regular: 400, Italic: 400, Medium: 500, SemiBold: 600, Bold: 700, ExtraBold: 800, Black: 900 };
      const ROLE_WEIGHT: Record<string, number> = { title: 800, subtitle: 800, number: 900, name: 800, label: 600, body: 400 };

      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (!url.startsWith(EXPORT)) return next();
        if (req.method !== 'POST') return send(res, 405, { success: false, error: 'Método no permitido.' });
        const id = decodeURIComponent(url.slice(EXPORT.length).replace(/^\//, ''));
        const file = fileFor(id);
        if (!file || !fs.existsSync(file)) return send(res, 404, { success: false, error: 'No existe ese informe.' });
        try {
          const body = JSON.parse((await readBody(req)) || '{}');
          const codes = new Set<string>((Array.isArray(body.flags) ? body.flags : []).filter((c: unknown) => typeof c === 'string' && /^[a-z-]{2,10}$/.test(c)));
          await ensureTemplate();
          let html = fs.readFileSync(templateFile, 'utf-8');

          // Banderas: solo las de los jugadores del informe (todas juntas pesan casi 5 MB)
          html = html.replace(/\.fi-([a-z0-9-]+)(\.fis)?\{background-image:url\("data:[^"]*"\)\}/g, (rule, code) => (codes.has(code) ? rule : ''));

          // Fuentes de las familias elegidas, el logo y el ícono, adentro del archivo
          const report = JSON.parse(fs.readFileSync(file, 'utf-8'));
          // Informe de un jugador solo: el archivo lleva únicamente ese jugador y ningún link publicado
          const soloId = typeof body.informe === 'string' ? body.informe : '';
          const solo = soloId ? (report.informes || []).find((inf: any) => inf.id === soloId) : undefined;
          if (soloId && !solo) return send(res, 404, { success: false, error: 'Ese jugador ya no está en el informe.' });
          if (solo) {
            delete solo.published;
            report.informes = [solo];
            delete report.published;
          }
          const families = new Set<string>(['Tactic Sans', ...Object.values(report.fonts || {}).map((f: any) => f?.family).filter(Boolean)]);
          // De Saira van solo los pesos que se usan (más la negrita de los textos)
          const sairaWeights = new Set<number>([700]);
          for (const [role, f] of Object.entries<any>(report.fonts || {})) if (f?.family === 'Saira') sairaWeights.add(Number(f.weight) || ROLE_WEIGHT[role] || 400);
          const keepFont = (name: string) => {
            if (name.startsWith('Saira-')) {
              if (!families.has('Saira')) return false;
              const style = name.slice(6).replace(/\.ttf$/, '').replace(/Italic$/, '') || 'Regular';
              return sairaWeights.has(SAIRA_WEIGHTS[style] ?? 400);
            }
            return name.startsWith('geist') || [...families].some((fam) => FONT_PREFIX[fam] && name.startsWith(FONT_PREFIX[fam]));
          };
          html = html.replace(/(["'(])(\/(?:fonts\/[^"')\s]+|Logoscouting\.png|scouting-mark\.svg))/g, (match, quote, ref) => {
            let local = path.join(root, 'public', ref);
            if (!fs.existsSync(local)) return match;
            // El logo se ve a 40 px de alto: va una copia de 160 px (nítida en pantallas retina) en vez del original de 839 px
            if (ref === '/Logoscouting.png') local = smallLogo(local);
            if (ref.startsWith('/fonts/') && !keepFont(path.basename(ref))) return match;
            return quote + dataUri(local);
          });
          html = html.replace(/<link rel="preload"[^>]*>/g, '');

          // Videos subidos: van adentro del archivo para que se vean sin este servidor
          for (const inf of report.informes || []) {
            for (const video of inf.videos || []) {
              // Ya está en Drive: va como link (el HTML queda liviano y el video en calidad completa)
              if (video.drive?.id && /^[\w-]{10,}$/.test(video.drive.id)) {
                video.src = `https://drive.google.com/file/d/${video.drive.id}/preview`;
                continue;
              }
              const name = typeof video.src === 'string' && video.src.startsWith(`${VIDEOS}/`) ? video.src.slice(VIDEOS.length + 1) : '';
              const local = name && /^[a-z0-9_]{3,40}\.(mp4|webm|mov|m4v)$/i.test(name) ? path.join(videosDir, name) : '';
              if (local && fs.existsSync(local)) {
                const light = await exportVideo(local);
                video.src = `data:${VIDEO_TYPES[path.extname(light).toLowerCase()]};base64,${fs.readFileSync(light).toString('base64')}`;
              }
            }
          }

          const json = JSON.stringify(report).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
          const soloName = solo ? String(solo.playerEdits?.name || solo.sheet?.player?.name || 'Jugador') : '';
          const title = String(solo ? soloName : report.context?.focusTitle || report.name || 'Informe').replace(/[<>&"]/g, '');
          html = html
            .replace(/<title>[^<]*<\/title>/, `<title>${title} · Informe de scouting</title>`)
            // Después del <meta charset> (tiene que quedar al principio del archivo); la app es un módulo y corre al final igual
            .replace('</head>', () => `  <script>window.__IBSG_EXPORT__ = ${json};${solo ? `window.__IBSG_SOLO__ = ${JSON.stringify(solo.id)};` : ''}</script>\n  </head>`);

          const fileName = `${title.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'informe'}.html`;
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
          res.end(html);
        } catch (err: any) {
          console.error('IBScoutGenerator: no se pudo exportar el HTML.', err);
          return send(res, 500, { success: false, error: err.message });
        }
      });

      // Imágenes de escudos: las baja este mismo servidor, así no hace falta tener abierto el dashboard.
      // Solo de los sitios de escudos, para que no sirva como proxy de cualquier cosa.
      const CREST_IMAGE_HOSTS = new Set(['assets.football-logos.cc', 'img.a.transfermarkt.technology', 'tmssl.akamaized.net']);
      const crestCache = new Map<string, { type: string; body: Buffer }>();
      server.middlewares.use(async (req, res, next) => {
        const [pathname, query = ''] = (req.url || '').split('?');
        if (pathname !== '/api/crests/image') return next();
        try {
          const target = new URL(new URLSearchParams(query).get('url') || '');
          if (target.protocol !== 'https:' || !CREST_IMAGE_HOSTS.has(target.hostname)) return send(res, 400, { success: false, error: 'Origen no permitido.' });
          let hit = crestCache.get(target.href);
          if (!hit) {
            const upstream = await fetch(target, {
              headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36', Referer: `https://${target.hostname}/` },
              signal: AbortSignal.timeout(12000),
            });
            const type = upstream.headers.get('content-type') || '';
            if (!upstream.ok || !type.startsWith('image/')) return send(res, 502, { success: false, error: 'No se pudo leer la imagen.' });
            const body = Buffer.from(await upstream.arrayBuffer());
            if (body.length > 2 * 1024 * 1024) return send(res, 413, { success: false, error: 'Imagen demasiado grande.' });
            hit = { type, body };
            if (crestCache.size > 400) crestCache.clear();
            crestCache.set(target.href, hit);
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', hit.type);
          res.setHeader('Cache-Control', 'public, max-age=604800');
          return res.end(hit.body);
        } catch {
          return send(res, 400, { success: false, error: 'Imagen no válida.' });
        }
      });

      // Abrir un HTML descargado: saca el informe de adentro y los videos vuelven a ser archivos
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (url !== RESTORE) return next();
        if (req.method !== 'POST') return send(res, 405, { success: false, error: 'Método no permitido.' });
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const html = Buffer.concat(chunks).toString('utf-8');
          const marker = 'window.__IBSG_EXPORT__ = ';
          const start = html.indexOf(marker);
          const end = start < 0 ? -1 : html.indexOf(';</script>', start);
          if (start < 0 || end < 0) return send(res, 400, { success: false, error: 'Ese HTML no es un informe descargado de esta app.' });
          const report = JSON.parse(html.slice(start + marker.length, end));
          if (!report || typeof report.id !== 'string' || !report.context) return send(res, 400, { success: false, error: 'El informe adentro del HTML está incompleto.' });
          const EXT: Record<string, string> = { 'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov' };
          let videos = 0;
          for (const inf of report.informes || []) {
            for (const video of inf.videos || []) {
              const match = typeof video.src === 'string' ? /^data:(video\/[a-z0-9.+-]+);base64,/i.exec(video.src) : null;
              if (!match) continue;
              const file = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}${EXT[match[1].toLowerCase()] || '.mp4'}`;
              fs.mkdirSync(videosDir, { recursive: true });
              fs.writeFileSync(path.join(videosDir, file), Buffer.from(video.src.slice(match[0].length), 'base64'));
              video.src = `${VIDEOS}/${file}`;
              videos += 1;
            }
          }
          return send(res, 200, { success: true, report, videos });
        } catch (err: any) {
          console.error('IBScoutGenerator: no se pudo abrir el HTML.', err);
          return send(res, 500, { success: false, error: 'No se pudo leer el informe de ese HTML.' });
        }
      });

      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (!url.startsWith(BASE)) return next();
        const id = decodeURIComponent(url.slice(BASE.length).replace(/^\//, ''));
        try {
          if (req.method === 'GET' && !id) return send(res, 200, { success: true, reports: listReports() });

          const file = fileFor(id);
          if (!file) return send(res, 400, { success: false, error: 'Id inválido.' });

          if (req.method === 'PUT') {
            const report = JSON.parse(await readBody(req));
            if (!report || report.id !== id || typeof report.name !== 'string') {
              return send(res, 400, { success: false, error: 'Informe inválido.' });
            }
            fs.mkdirSync(DIR, { recursive: true });
            fs.writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`, 'utf-8');
            return send(res, 200, { success: true });
          }

          if (req.method === 'DELETE') {
            if (fs.existsSync(file)) fs.unlinkSync(file);
            return send(res, 200, { success: true });
          }

          return send(res, 405, { success: false, error: 'Método no permitido.' });
        } catch (err: any) {
          return send(res, 500, { success: false, error: err.message });
        }
      });
    },
  };
}
