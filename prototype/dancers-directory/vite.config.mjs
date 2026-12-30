// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const at = (file) => JSON.stringify(path.join(here, file).replace(/\\/g, '/'));

export default defineConfig({
  root: here,
  envDir: here,
  publicDir: false,
  plugins: [react()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  css: { postcss: root },
  define: {
    'import.meta.env.VITE_ENABLE_HOME_POLISH': '"true"',
    'import.meta.env.VITE_ENABLE_TEACHER_DETAIL': '"true"',
    'import.meta.env.VITE_ENABLE_ORGANISERS_DIRECTORY': '"true"',
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
