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
  plugins: [
    // The drawing swaps in the new name rule; the screen itself is the app file, untouched.
    { name: "name-rule", enforce: "pre", resolveId: (id, from) => (id === "./dancer4Model" && /Dancer4Flow\.tsx$/.test(from ?? "") ? path.join(here, "model.ts") : null) },
    react(),
  ],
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
