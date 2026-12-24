// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const on = ['RAFFLE_V2', 'RAFFLE_REDESIGN', 'RAFFLE_ROLE_TAP', 'RAFFLES_PAGE', 'ORGANISER_LOOK_NIGHT', 'ORGANISER_MATCH_EVENT_PAGE', 'ORGANISER_TEAM_GUARDS_A'];
export default defineConfig({
  root: import.meta.dirname,
  envDir: import.meta.dirname,
  plugins: [react()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
    'import.meta.env.VITE_SUPPORT_WHATSAPP': '"https://wa.me/440000000000"',
    'import.meta.env.VITE_SUPPORT_EMAIL': '"madeup@example.invalid"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
