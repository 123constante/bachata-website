// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
// Real module -> drawn stand-in. Empty for now: a builder adds a swap here only with a reason written next to it.
const swaps = {};
const norm = (p) => p.replace(/\\/g, '/').split('?')[0];
const swap = {
  name: 'drawing-swaps',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    const hit = await this.resolve(source, importer, { ...options, skipSelf: true });
    if (!hit || (importer && norm(importer).includes('/prototype/when-is-it/'))) return null;
    const key = Object.keys(swaps).find((k) => norm(hit.id).endsWith(k));
    return key ? path.join(here, swaps[key]) : null;
  },
};
// Feature flags the drawing must show ON (same names the live page reads from VITE_ENABLE_*).
// A builder adds a flag here only after checking its name in src/lib/featureFlags.
const on = ['EVENT_SHEET_BAR', 'ORGANISER_LOOK_NIGHT', 'WAYS_IN_V2'];
export default defineConfig({
  root: here,
  envDir: here,
  plugins: [swap, react()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
