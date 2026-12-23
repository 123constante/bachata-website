// Prototype only (never built by the site). Run from the repo root: vite build -c prototype/photo-nudge/vite.config.ts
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
  // Any import of the real client, of Home's two data hooks or of the event page's two going hooks
  // (alias or relative path) gets the made-up one.
  plugins: [
    {
      name: 'fake-parts',
      enforce: 'pre',
      async resolveId(source, importer, opts) {
        if (/(^|\/)(useTicketCard|useMyNights|useGoingViewer|useNightGoing)$/.test(source)) return here('fake.ts');
        // The app frame's copy in this folder asks who is signed in and reads their profile: made-up answers, for that one file.
        if (/photo-nudge\/DancerAppShell\.tsx$/.test((importer ?? '').replace(/\\/g, '/')) && /(^|\/)(useAuth|rpc)$/.test(source)) return here('fake.ts');
        // The photo screen's copy reads and writes the made-up profile.
        if (/photo-nudge\/PhotoScreen\.tsx$/.test((importer ?? '').replace(/\\/g, '/')) && /useMyDancerEdit$/.test(source)) return here('fake.ts');
        // One sheet: a real screen that imports the app's sheet gets this folder's copy, so every screen shares it.
        if (/(^|\/)profileSheet$/.test(source)) return here('profileSheet.tsx');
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
