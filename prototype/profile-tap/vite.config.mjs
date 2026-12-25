// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const on = ['NAV_V2', 'NAV_V3', 'MENU_V2', 'ORGANISER_SELF_SERVE', 'ORGANISER_R4', 'ORGANISER_HOME_V2', 'ORGANISER_MATCH_HOME', 'ORGANISER_LOOK_YOU', 'DASHBOARD_SWITCH_R4', 'SWITCH_PILL_V2', 'SWITCH_SHEET_V2', 'ORGANISER_TICKETING', 'DANCER_LAYOUT_C', 'GIG_POSTER', 'DANCER_BELL', 'SIGNIN_HINT'];
export default defineConfig({
  root: import.meta.dirname,
  envDir: import.meta.dirname,
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@\/hooks\/useAuth$/, replacement: path.join(import.meta.dirname, 'mockAuth.tsx') },
      { find: '@', replacement: path.join(root, 'src') },
    ],
  },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
