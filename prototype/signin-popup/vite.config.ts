// Prototype only (never built by the site). Run from the repo root: vite build -c prototype/signin-popup/vite.config.ts
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import autoprefixer from 'autoprefixer';
import tailwindcss from 'tailwindcss';

// The live site's switch for the going box. Set before Vite reads its settings.
process.env.VITE_ENABLE_GOING = 'true';
process.env.VITE_VERCEL_ENV = 'production';

const repo = path.resolve(__dirname, '../..');
const here = (f: string) => path.join(__dirname, f);

export default defineConfig({
  root: __dirname,
  envDir: __dirname,
  publicDir: false,
  // The site's Tailwind settings, plus this folder, so the new box's own classes are made too.
  css: { postcss: { plugins: [tailwindcss(here('tailwind.config.ts')), autoprefixer()] } },
  // Any import of the real client (alias or relative path) gets the fake one.
  plugins: [
    {
      name: 'fake-supabase',
      enforce: 'pre',
      async resolveId(source, importer, opts) {
        // The real popup on the event page becomes the new box; the going read becomes made-up data.
        if (/\/AuthPromptModal$/.test(source)) return here('AuthPromptModal.tsx');
        if (/\/useNightGoing$/.test(source) && !importer?.includes('signin-popup')) return here('fake.ts');
        if (!/(client|getSupabase)$/.test(source)) return null;
        const r = await this.resolve(source, importer, { ...opts, skipSelf: true });
        return r && /\/integrations\/supabase\/(client|getSupabase)\.ts$/.test(r.id) ? here('fake.ts') : null;
      },
    },
    react(),
  ],
  resolve: {
    alias: [
      { find: '@', replacement: path.join(repo, 'src') },
    ],
  },
  build: {
    outDir: here('dist'),
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
