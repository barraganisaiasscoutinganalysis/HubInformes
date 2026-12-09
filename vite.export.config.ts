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

export default defineConfig({
  root: __dirname,
  plugins: [react(), tailwindcss(), viteSingleFile()],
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
