// Prototype only (never built by the site). Run from the repo root: vite build -c prototype/bring-back/vite.config.ts
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

const repo = path.resolve(__dirname, '../..');
const here = (f: string) => path.join(__dirname, f);

// The live dancer app's look and words (Gig Poster, "4 things left", "Rate an event"). Set before Vite reads its settings.
// Part 3 adds the three switches that lock the tabs of an unfinished dancer (all live: plans/research/photo-job-2026-12-23.md).
for (const k of ['GIG_POSTER', 'DANCER_PROGRESS_COUNT', 'DANCER_RATE_AND_GROUP', 'GOING', 'PUBLIC_TICKETING', 'DANCER_SIGNUP_POSTER', 'DANCER_LAYOUT_C', 'FACE_PHOTO2', 'DANCER_BELL', 'POSTPAY_TICKETS_TAB', 'BUYER_ONBOARDING']) process.env[`VITE_ENABLE_${k}`] = 'true';
// The event page draws its "Who's going" box only on the live site (src/lib/goingCheckin.ts).
process.env.VITE_VERCEL_ENV = 'production';

export default defineConfig({
  root: __dirname,
  envDir: __dirname,
  publicDir: false,
  plugins: [
    {
      name: 'fake-parts',
      enforce: 'pre',
      async resolveId(source, importer, opts) {
        if (/lib\/breadcrumbs$/.test(source) && /bring-back[\/]StopPhotoEmails/.test(importer ?? '')) return here('crumbs.ts');
        if (/(^|\/)rpcLoose$/.test(source)) return here('fake.ts');
        if (/(^|\/)useBuyerFirstName$/.test(source)) return here('fake.ts');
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
