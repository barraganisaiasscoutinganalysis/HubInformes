import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { reportsApi } from './server/reportsApi';
import { googleDriveApi } from './server/googleDrive';

// Los escudos salen del mismo catálogo que usa el dashboard (Claude_Dash, al lado de esta carpeta)
const DASHBOARD_DIR = path.resolve(__dirname, '../Claude_Dash');
const DASHBOARD_URL = process.env.DASHBOARD_URL || 'http://localhost:5173';

export default defineConfig({
  plugins: [react(), tailwindcss(), reportsApi(), googleDriveApi()],
  resolve: {
    // Si el dashboard no está al lado (otra compu), los escudos usan un reemplazo vacío y la app igual anda
    alias: fs.existsSync(path.join(DASHBOARD_DIR, 'src'))
      ? { '@dash': path.join(DASHBOARD_DIR, 'src') }
      : {
          '@dash/utils/footballLogos': path.resolve(__dirname, 'src/utils/dashStub.ts'),
          '@dash/utils/crestCatalogSearch': path.resolve(__dirname, 'src/utils/dashStub.ts'),
        },
  },
  server: {
    port: 5174,
    strictPort: true,
    fs: { allow: [__dirname, DASHBOARD_DIR] },
    // Lista en vivo de football-logos.cc e imágenes de escudos: las sirve el dashboard
    proxy: { '/api/crests': { target: DASHBOARD_URL, changeOrigin: true } },
    // Los informes se guardan en data/: que no recargue la página en cada guardado
    watch: { ignored: ['**/data/**'] },
  },
});
