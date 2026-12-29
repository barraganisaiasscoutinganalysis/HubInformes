/**
 * Arma la plantilla del HTML que se descarga: la misma landing, en un solo archivo
 * (JS, CSS e íconos adentro), de solo lectura. El servidor le mete el informe y las fuentes.
 */
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const stub = path.resolve(__dirname, 'src/utils/dashStub.ts');

/** El HTML descargado no publica: sin cliente de Supabase ni datos del hub adentro. */
const noHub = {
  name: 'ibsg-no-hub',
  enforce: 'pre' as const,
  load(id: string) {
    if (!/[\/]src[\/]utils[\/]hub\.ts$/.test(id)) return null;
    return `export const supabase = null; export const HUB_URL = ''; export const hubConfigured = false; export const MAX_HUB_BYTES = 0;
export const useHubSession = () => null; export const hubSignIn = async () => {}; export const hubSignOut = async () => {};
export const VIEWER_URL = ''; export const hubLink = () => ''; export const publishToHub = async () => { throw new Error('No disponible'); };`;
  },
};

export default defineConfig({
  root: __dirname,
  plugins: [noHub, react(), tailwindcss(), viteSingleFile()],
  // Sin .env: ninguna clave termina adentro del HTML
  envDir: path.resolve(__dirname, 'export-template-env'),
  resolve: {
    alias: {
      '@dash/utils/footballLogos': stub,
      '@dash/utils/crestCatalogSearch': stub,
    },
  },
  publicDir: false,
  logLevel: 'warn',
  build: {
    outDir: 'export-template',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 100_000,
    reportCompressedSize: false,
  },
});
