// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const STUBBED = /(^|\/)(useAuth|useThingsLeft|useTicketCard|useMyNights)$/;
const ON = ['GIG_POSTER', 'PUBLIC_TICKETING', 'DANCER_SIGNUP_POSTER', 'HOME_ONE_CARD', 'TICKET_DOOR_CODE', 'POSTPAY_TICKETS_TAB'];
export default defineConfig({
  root: here,
  envDir: here,
  publicDir: false,
  plugins: [
    { name: 'made-up-reads', enforce: 'pre', resolveId(source, importer) { return STUBBED.test(source) && !importer?.endsWith('stubs.tsx') ? path.join(here, 'stubs.tsx') : null; } },
    react(),
  ],
  resolve: { alias: { '@': path.join(root, 'src') } },
  css: { postcss: { plugins: [(await import('tailwindcss')).default({ ...(await import('tailwindcss/loadConfig.js')).default(path.join(root, 'tailwind.config.ts')), content: [path.join(root, 'src/**/*.{ts,tsx}'), path.join(here, '*.tsx')] }), (await import('autoprefixer')).default()] } },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
    ...Object.fromEntries(ON.map((n) => [`import.meta.env.VITE_ENABLE_${n}`, '"true"'])),
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
