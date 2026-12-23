// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const on = ['ORGANISER_TICKETING', 'ORGANISER_HOME_V2', 'ORGANISER_MATCH_HOME', 'ORGANISER_CLASS_INVITES', 'STRIPE_NUDGE_V2', 'ORGANISER_GUARDS_B', 'ORGANISER_DRAFT_V2'];
export default defineConfig({
  root: import.meta.dirname,
  envDir: import.meta.dirname,
  plugins: [react()],
  resolve: { alias: [
    { find: '@/modules/areas/shared/useSuggestedStyles', replacement: path.join(import.meta.dirname, 'fake.ts') },
    { find: '@', replacement: path.join(root, 'src') },
  ] },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
