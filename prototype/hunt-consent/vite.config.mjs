// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
/** The switches these screens need: the cream sign-in box, the organiser front door, the ticket code step. */
const on = ['SIGNIN_DOORS', 'ORGANISER_DOOR', 'TICKET_CODE_STEP'];
/** Real module (by import path ending) -> the made-up one. */
const FAKES = [[/(^|\/)hooks\/useAuth$/, 'fakeAuth.tsx'], [/(supabase\/|^\.\/)(client|getSupabase)$/, 'fakeSupabase.ts'], [/(^|\/)ticketCheckoutApi$/, 'fakeTickets.ts'], [/(^|\/)ticketCheckoutModel$/, 'fakeModel.ts']];
export default defineConfig({
  root: here,
  envDir: here,
  publicDir: false,
  plugins: [
    {
      name: 'fake-parts',
      enforce: 'pre',
      resolveId(source, importer) {
        if (importer?.includes('hunt-consent/fake')) return null;
        const hit = FAKES.find(([re]) => re.test(source));
        return hit ? path.join(here, hit[1]) : null;
      },
    },
    react(),
  ],
  resolve: { alias: { '@': path.join(root, 'src') } },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
