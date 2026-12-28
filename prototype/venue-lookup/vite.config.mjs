// Drawing only: `npx vite -c prototype/venue-lookup/vite.config.mjs`. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const on = ['ORGANISER_LOOK_NIGHT', 'ORGANISER_MATCH_EVENT_PAGE', 'VENUE_ADD'];
export default defineConfig({
  root: here,
  envDir: here,
  plugins: [react()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  server: { fs: { allow: [root] } },
});
