// Drawing only: `npx vite -c prototype/cities-nearby/vite.config.mjs`. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';


const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const on = ['HOME_ONE_ROW', 'HOME_FEED_LOOK', 'HOME_POLISH', 'HOME_FESTIVAL_ROWS', 'NAV_V3', 'NEAR_ME'];
export default defineConfig({
  root: here,
  envDir: here,
  plugins: [react()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  css: { postcss: { plugins: [tailwindcss(path.join(here, 'tailwind.config.ts')), autoprefixer()] } },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
    ...Object.fromEntries(on.map((f) => [`import.meta.env.VITE_ENABLE_${f}`, '"true"'])),
  },
  server: { fs: { allow: [root] } },
});
