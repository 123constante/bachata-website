// Prototype only (never built by the site). Run from the repo root: vite build -c prototype/organiser-doors/vite.config.ts
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

const repo = path.resolve(__dirname, '../..');
const here = (f: string) => path.join(__dirname, f);

export default defineConfig({
  root: __dirname,
  envDir: __dirname,
  publicDir: false,
  // Any import of the real client (alias or relative path) gets the fake one; the real map needs tiles from the net.
  plugins: [
    {
      name: 'fake-parts',
      enforce: 'pre',
      async resolveId(source, importer, opts) {
        if (/VenueMiniMap$/.test(source)) return here('MapStub.tsx');
        if (!/(client|getSupabase)$/.test(source)) return null;
        const r = await this.resolve(source, importer, { ...opts, skipSelf: true });
        return r && /\/integrations\/supabase\/(client|getSupabase)\.ts$/.test(r.id) ? here('fake.ts') : null;
      },
    },
    react(),
  ],
  resolve: { alias: [{ find: '@', replacement: path.join(repo, 'src') }] },
  build: {
    outDir: here('dist'),
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
