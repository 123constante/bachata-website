// Prototype only (never built by the site). Run from the repo root: vite build -c prototype/search-bar/vite.config.ts
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

const repo = path.resolve(__dirname, '../..');

export default defineConfig({
  root: __dirname,
  envDir: __dirname,
  publicDir: false,
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@\/hooks\/useSearchResults$/, replacement: path.join(__dirname, 'fake.ts') },
      { find: '@', replacement: path.join(repo, 'src') },
    ],
  },
  build: {
    outDir: path.join(__dirname, 'dist'),
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
