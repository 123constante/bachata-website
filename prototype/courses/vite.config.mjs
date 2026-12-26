// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
// Real module -> drawn or made-up stand-in. The stand-ins themselves still get the real one.
const swaps = {
  'src/modules/event-page/bento/blocks/WeeksLadderBlock.tsx': 'fake/WeeksLadderBlock.tsx',
  'src/modules/event-page/bento/blocks/ScheduleBlock.tsx': 'fake/ScheduleBlock.tsx',
  'src/hooks/useSearchResults.ts': 'fake/useSearchResults.ts',
  'src/lib/searchEventSubtitle.ts': 'views/searchEventSubtitle.ts',
};
const norm = (p) => p.replace(/\\/g, '/').split('?')[0];
const swap = {
  name: 'drawing-swaps',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    const hit = await this.resolve(source, importer, { ...options, skipSelf: true });
    if (!hit || (importer && norm(importer).includes('/prototype/courses/'))) return null;
    const key = Object.keys(swaps).find((k) => norm(hit.id).endsWith(k));
    return key ? path.join(here, swaps[key]) : null;
  },
};
const on = ['EVENT_SHEET_BAR'];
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
