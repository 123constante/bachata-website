// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
export default defineConfig({
  root: here,
  envDir: here,
  publicDir: false,
  plugins: [react()],
  resolve: { alias: [
    // Signed-in made-up person, and the new ticket box in place of the live one.
    { find: /^@\/hooks\/useAuth$/, replacement: path.join(here, 'useAuth.ts') },
    { find: /^@\/modules\/dancer-app\/screens\/tickets\/TicketsScreen$/, replacement: path.join(here, 'TicketQuestionBox.tsx') },
    { find: '@', replacement: path.join(root, 'src') },
  ] },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(['PUBLIC_TICKETING', 'DANCER_SIGNUP_POSTER', 'GIG_POSTER', 'DANCER_LAYOUT_C', 'BUYER_ONBOARDING', 'POSTPAY_TICKETS_TAB'].map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
