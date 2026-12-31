// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';
import tailwind from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
// The switches that are on for everyone on the live site, plus the party chat ones this drawing is about.
const on = ['NAV_V2', 'NAV_V3', 'MENU_V2', 'ORGANISER_SELF_SERVE', 'DASHBOARD_SWITCH_R4', 'SWITCH_PILL_V2', 'SWITCH_SHEET_V2', 'DANCER_LAYOUT_C', 'DANCER_BELL', 'SIGNIN_HINT', 'GIG_POSTER', 'HOME_GOLDEN_LOOK', 'RAFFLE_WIN_EXPIRY', 'PARTY_CHAT', 'PARTY_WEEK', 'DANCER_RATE_AND_GROUP', 'NIGHTS_POSTER_CARD', 'HOME_QUIET'];
export default defineConfig({
  root: here,
  envDir: here,
  publicDir: false,
  plugins: [react()],
  resolve: { alias: [
    { find: /^@\/hooks\/useAuth$/, replacement: path.join(here, 'mockAuth.tsx') },
    // The real Nights screen loads the week picker through this file: it gets the drawing's copy instead.
    { find: /^\.\/partyWeekPickerLazy$/, replacement: path.join(here, 'pickerLazy.tsx') },
    { find: /^\.\/rateListLazy$/, replacement: path.join(here, 'rateOff.tsx') },
    { find: '@', replacement: path.join(root, 'src') },
  ] },
  css: { postcss: { plugins: [tailwind(path.join(here, 'tailwind.config.ts')), autoprefixer()] } },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
