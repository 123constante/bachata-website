// Drawing build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';
import tailwind from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
// Real data module -> made-up stand-in (shared with the event-top drawing).
const swaps = {
  'src/modules/event-page/useEventPageQuery.ts': '../event-top/stubs/useEventPageQuery.ts',
  'src/hooks/useRaffleEventBox.ts': '../event-top/stubs/useRaffleEventBox.ts',
  'src/hooks/useRaffleBoard.ts': '../event-top/stubs/useRaffleBoard.ts',
  'src/lib/raffleWinnersWall.ts': '../event-top/stubs/raffleWinnersWall.ts',
  'src/modules/home-map/cards/AllEventsList.tsx': 'views/AllEventsList.tsx',
  'src/modules/event-page/bento/BentoPage.tsx': 'views/BentoPage.tsx',
  'src/modules/event-page/bento/EventTopBoxes.tsx': 'views/EventTopBoxes.tsx',
  'src/modules/event-page/bento/EventStickyActionBar.tsx': 'views/EventStickyActionBar.tsx',
  'src/modules/event-page/bento/PayBar.tsx': 'views/PayBar.tsx',
};
const norm = (p) => p.replace(/\\/g, '/').split('?')[0];
const swap = {
  name: 'drawing-swaps',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    const hit = await this.resolve(source, importer, { ...options, skipSelf: true });
    // A stand-in re-exports the real module, so its own imports are never swapped.
    if (!hit || (importer && norm(importer).includes('/prototype/event-top/stubs/'))) return null;
    const key = Object.keys(swaps).find((k) => norm(hit.id).endsWith(k));
    return key ? norm(path.join(here, swaps[key])) : null;
  },
};
// Flags the drawing shows ON (same names the live page reads from VITE_ENABLE_*).
const on = ['HOME_ONE_ROW', 'HOME_FEED_LOOK', 'HOME_POLISH', 'TEACHER_WAY_IN', 'HOME_FESTIVAL_ROWS', 'NAV_V3', 'NEAR_ME', 'RAFFLE_V2', 'RAFFLES_PAGE', 'EVENT_SHEET_BAR', 'WAYS_IN_V2', 'GOING'];
export default defineConfig({
  root: here,
  envDir: here,
  publicDir: false,
  plugins: [swap, react()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  css: { postcss: { plugins: [tailwind(path.join(here, 'tailwind.config.ts')), autoprefixer()] } },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_VERCEL_ENV': '"production"',
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
