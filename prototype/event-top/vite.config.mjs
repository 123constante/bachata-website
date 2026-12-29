// Drawing build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';
import tailwind from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
// Real module -> drawn view or made-up data stand-in.
const swaps = {
  'src/components/NavV3Bar.tsx': 'views/NavV3Bar.tsx',
  'src/modules/event-page/bento/EventTopBoxes.tsx': 'views/EventTopBoxes.tsx',
  'src/modules/event-page/bento/blocks/DescriptionBlock.tsx': 'views/DescriptionBlock.tsx',
  'src/modules/event-page/bento/blocks/ScheduleBlock.tsx': 'views/ScheduleBlock.tsx',
  'src/modules/event-page/bento/blocks/RaffleBlock.tsx': 'views/RaffleBlock.tsx',
  'src/modules/event-page/bento/blocks/schedule/PersonChip.tsx': 'views/PersonChip.tsx',
  'src/modules/event-page/useEventPageQuery.ts': 'stubs/useEventPageQuery.ts',
  'src/modules/event-page/sections/EventScheduleGrid.tsx': 'stubs/EventScheduleGrid.ts',
  'src/hooks/useRaffleEventBox.ts': 'stubs/useRaffleEventBox.ts',
  'src/hooks/useRaffleBoard.ts': 'stubs/useRaffleBoard.ts',
  'src/lib/raffleWinnersWall.ts': 'stubs/raffleWinnersWall.ts',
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
const on = ['NAV_V3', 'RAFFLE_V2', 'HOME_POLISH', 'RAFFLES_PAGE', 'EVENT_SHEET_BAR', 'WAYS_IN_V2', 'GOING'];
export default defineConfig({
  root: here,
  envDir: here,
  plugins: [swap, react()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  // The app's Tailwind, told to also read the drawn views here.
  css: { postcss: { plugins: [tailwind(path.join(here, 'tailwind.config.ts')), autoprefixer()] } },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_VERCEL_ENV': '"production"',
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
