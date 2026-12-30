// Mockup build only: one self-contained file. The live build never looks in prototype/.
// No swaps: every app part is the real one. New parts live in screens/make/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
// Feature flags the drawing must show ON (same names the live page reads from VITE_ENABLE_*).
// Checked against src/lib/featureFlags.ts.
// Switches that are ON for the public today (FLAG-LOG), so the drawn rows are the live rows.
const on = ['HOME_POLISH', 'HOME_FEED_LOOK', 'HOME_FESTIVAL_ROWS', 'NIGHTS_POSTER_CARD', 'PERSON_TEMPLATE', 'PERSON_WORLDS'];

export default defineConfig({
  root: here,
  envDir: here,
  plugins: [react()],
  resolve: { alias: [
    { find: '@', replacement: path.join(root, 'src') },
  ] },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_VERCEL_ENV': '"production"',
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
