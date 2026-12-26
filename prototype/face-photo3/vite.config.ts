// Prototype only (never built by the site). Run from the repo root: vite build -c prototype/face-photo3/vite.config.ts
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

const repo = path.resolve(__dirname, '../..');
const here = (f: string) => path.join(__dirname, f);
const slash = (p: string) => p.replace(/\\/g, '/');

// The live look of each screen. Set before Vite reads its settings.
for (const k of ['GIG_POSTER', 'DANCER_PROGRESS_COUNT', 'DANCER_RATE_AND_GROUP', 'GOING', 'PUBLIC_TICKETING', 'DANCER_SIGNUP_POSTER', 'DANCER_LAYOUT_C', 'FACE_PHOTO2', 'DANCER_BELL', 'POSTPAY_TICKETS_TAB', 'BUYER_ONBOARDING']) process.env[`VITE_ENABLE_${k}`] = 'true';

/** The five screens drawn here: screens/<Name>.tsx is a copy of src/<folder>/<Name>.tsx with small additions. */
const COPIES: Record<string, string> = {
  AvatarUpload: 'components/profile',
  OldPhotoSheet: 'components/profile',
  PhotoScreen: 'modules/dancer-app/screens/photo',
  PersonFlow: 'modules/organiser/p3/onboarding',
  PhotoStep: 'modules/raffle-win/profile',
  // New dancer sign-up: step 8 of 9 (its photo step only) and the "Set up my profile" photo question.
  PosterSteps: 'modules/dancer-app/screens/onboarding',
  PosterQuestions: 'modules/setup-profile',
};
/** Modules answered by fake.ts: sign-in, the dancer's profile, the face check, the upload, the old-photo data. */
const FAKED = /(^|\/)(useAuth|useMyDancerEdit|useDancerArea|faceFrame|uploadToR2|oldPhotoSheetModel|photoCutout)$/;

export default defineConfig({
  root: __dirname,
  envDir: __dirname,
  publicDir: false,
  plugins: [
    {
      name: 'fake-parts',
      enforce: 'pre',
      async resolveId(source, importer, opts) {
        if (FAKED.test(source)) return here('fake.ts');
        if (/(^|\/)FacePhotoParts$/.test(source)) return here('FacePhotoParts.tsx');
        // The one uploader all five screens render (at build time it moves to components/profile/FaceUploader.tsx).
        if (/(^|\/)FaceUploader$/.test(source)) return here('FaceUploader.tsx');
        // /app/welcome in this drawing is step 8 of 9 only (the real page starts at step 1 and needs the saved answers).
        if (/(^|\/)OnboardingScreen$/.test(source)) return here('Step8.tsx');
        const from = slash(importer ?? '');
        // A copy keeps the real file's import lines: its "./x" means the real file's neighbour.
        const copy = /\/face-photo3\/screens\/(\w+)\.tsx$/.exec(from);
        if (copy && COPIES[copy[1]] && source.startsWith('.')) {
          return this.resolve('@/' + path.posix.join(COPIES[copy[1]], source), importer, { ...opts, skipSelf: true });
        }
        // Anything in the app that asks for one of the five real screens gets the copy.
        const name = /(^|\/)(\w+)$/.exec(source)?.[2] ?? '';
        if (COPIES[name] && copy?.[1] !== name) {
          const r = await this.resolve(source, importer, { ...opts, skipSelf: true });
          return r && slash(r.id).endsWith(`/src/${COPIES[name]}/${name}.tsx`) ? here(`screens/${name}.tsx`) : null;
        }
        if (!/(client|getSupabase)$/.test(source)) return null;
        const r = await this.resolve(source, importer, { ...opts, skipSelf: true });
        return r && /\/integrations\/supabase\/(client|getSupabase)\.ts$/.test(slash(r.id)) ? here('fake.ts') : null;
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
