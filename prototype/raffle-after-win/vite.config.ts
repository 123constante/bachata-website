// Prototype only (never built by the site). Run from the repo root: vite build -c prototype/raffle-after-win/vite.config.ts
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

const repo = path.resolve(__dirname, '../..');
const here = (f: string) => path.join(__dirname, f).replace(/\\/g, '/');

for (const k of ['GIG_POSTER', 'HOME_GOLDEN_LOOK', 'DANCER_SIGNUP_POSTER', 'RAFFLE_WIN_EXPIRY', 'ORGANISER_MATCH_SELLING', 'ORGANISER_LOOK_NIGHT']) process.env[`VITE_ENABLE_${k}`] = 'true';

export default defineConfig({
  root: __dirname,
  envDir: __dirname,
  publicDir: false,
  plugins: [
    {
      name: 'fake-parts',
      enforce: 'pre',
      async resolveId(source, importer, opts) {
        const from = (importer ?? '').replace(/\\/g, '/');
        // The dashboard card's copy: made-up sign-in, win and profile.
        if (/raffle-after-win\/homeRaffleWin\.tsx$/.test(from) && /(useAuth|rpcLoose|useMyDancerEdit)$/.test(source)) return here('fake.ts');
        // The organiser past night's copy: made-up raffle night and door count.
        if (/raffle-after-win\/PastSheets\.tsx$/.test(from) && /(raffleApi|pastNights)$/.test(source)) return here('fake.ts');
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
