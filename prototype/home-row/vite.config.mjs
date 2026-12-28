// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';
import tailwind from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
export default defineConfig({
  root: here,
  envDir: here,
  publicDir: false,
  plugins: [react()],
  resolve: { alias: [
    { find: /^\.\/HomeMapCard$/, replacement: path.join(here, 'views/HomeMapCard.tsx') },
    { find: /^\.\/cards\/AllEventsList$/, replacement: path.join(here, 'views/AllEventsList.tsx') },
    { find: /^(\.|@\/modules\/home-map)\/useMapList$/, replacement: path.join(here, 'useMapList.ts') },
    { find: /^(\.|@\/modules\/home-polish)\/menuModel$/, replacement: path.join(here, 'views/menuModel.ts') },
    { find: '@', replacement: path.join(root, 'src') },
  ] },
  css: { postcss: { plugins: [tailwind(path.join(here, 'tailwind.config.ts')), autoprefixer()] } },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
    'import.meta.env.VITE_ENABLE_HOME_ONE_ROW': '"true"',
    'import.meta.env.VITE_ENABLE_HOME_FEED_LOOK': '"true"',
    'import.meta.env.VITE_ENABLE_HOME_POLISH': '"true"',
    'import.meta.env.VITE_ENABLE_TEACHER_WAY_IN': '"true"',
    'import.meta.env.VITE_ENABLE_HOME_FESTIVAL_ROWS': '"true"',
    'import.meta.env.VITE_ENABLE_NAV_V3': '"true"',
    'import.meta.env.VITE_ENABLE_NEAR_ME': '"true"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
