// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';
import { cancelAdditions } from './screens/editor/cancelAdditions.mjs';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
// Real module -> drawn stand-in. A builder adds a swap here only with a reason written next to it.
const swaps = {
  // Create: the three answers instead of today's date sheet.
  'src/modules/organiser/p3/new/sheetsNameDate.tsx': 'screens/create/views/sheetsNameDate.tsx',
  // Home and My events (the live "Match" screens): copies with the "When is your next one?" prompt added.
  'src/modules/organiser/p3/r4/R4HomeMatch.tsx': 'screens/public-home/home/views/R4HomeMatch.tsx',
  'src/modules/organiser/p3/r4/R4EventsMatch.tsx': 'screens/public-home/home/views/R4EventsMatch.tsx',
  // Public page with no coming date: "No date announced yet" and no ticket bar (done sentence 4).
  'src/modules/event-page/bento/blocks/DateBlock.tsx': 'screens/public-home/DateBlock.tsx',
  'src/modules/event-page/bento/EventStickyActionBar.tsx': 'screens/public-home/EventStickyActionBar.tsx',
  // Event page: the real "Add a date" chip opens "When is it?" instead of the dates list.
  'src/modules/organiser/p3/v2/DatesSheet.tsx': 'screens/editor/DatesSheet.tsx',
};
const norm = (p) => p.replace(/\\/g, '/').split('?')[0];
const swap = {
  name: 'drawing-swaps',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    const hit = await this.resolve(source, importer, { ...options, skipSelf: true });
    if (!hit || (importer && norm(importer).includes('/prototype/when-is-it/'))) return null;
    const key = Object.keys(swaps).find((k) => norm(hit.id).endsWith(k));
    return key ? norm(path.join(here, swaps[key])) : null;
  },
};
// Feature flags the drawing must show ON (same names the live page reads from VITE_ENABLE_*).
// A builder adds a flag here only after checking its name in src/lib/featureFlags.
const on = [
  'EVENT_SHEET_BAR', 'ORGANISER_LOOK_NIGHT', 'WAYS_IN_V2',
  'ORGANISER_HOME_V2', 'ORGANISER_MATCH_HOME', 'ORGANISER_LOOK_EVENTS', 'ORGANISER_MATCH_MY_EVENTS',
  'ORGANISER_MATCH_EVENT_PAGE', 'ORGANISER_EXTRA_DATE',
  'GOING', // live since 14 Dec; only counts when VITE_VERCEL_ENV is production (below)
];
export default defineConfig({
  root: here,
  envDir: here,
  plugins: [swap, cancelAdditions, react()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_VERCEL_ENV': '"production"',
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
