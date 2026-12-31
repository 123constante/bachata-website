// Mockup build only: one self-contained file. The live build never looks in prototype/.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const here = (f) => path.join(import.meta.dirname, f);
const slash = (p) => (p ?? '').replace(/\\/g, '/');
// The live dancer app's look (Gig Poster) and the organiser's event page with its test page.
const on = ['GIG_POSTER', 'DANCER_PROGRESS_COUNT', 'DANCER_RATE_AND_GROUP', 'GOING', 'PUBLIC_TICKETING', 'DANCER_SIGNUP_POSTER', 'DANCER_LAYOUT_C', 'FACE_PHOTO2', 'DANCER_BELL', 'POSTPAY_TICKETS_TAB', 'BUYER_ONBOARDING',
  'ORGANISER_EDITOR_V2', 'ORGANISER_MATCH_EVENT_PAGE', 'ORGANISER_MATCH_FIXTURES', 'ORGANISER_LOOK_NIGHT', 'ORGANISER_LOOK_EVENTS', 'ORGANISER_MATCH_MY_EVENTS', 'ORGANISER_TICKETING', 'ORGANISER_HOME_V2', 'ORGANISER_MATCH_HOME', 'VENUE_SEARCH_BROWSER', 'VENUE_ADD', 'VENUE_ADD_TOP'];
for (const k of on) process.env[`VITE_ENABLE_${k}`] = 'true';

export default defineConfig({
  root: import.meta.dirname,
  envDir: import.meta.dirname,
  publicDir: false,
  plugins: [
    {
      name: 'made-up-parts',
      enforce: 'pre',
      resolveId(source, importer) {
        const from = slash(importer);
        // The dancer app's frame asks who is signed in and reads their profile: made-up answers, for that one file.
        if (/\/dancer-app\/shell\/DancerAppShell\.tsx$/.test(from) && /(^|\/)(useAuth|rpc)$/.test(source)) return here('fake.ts');
        // The real pick screen draws each event with the new card from this folder.
        if (/\/raffle-win\/pick\/PickScreen\.tsx$/.test(from) && source === './EventCard') return here('views/PickEventCard.tsx');
        return null;
      },
      // The editor's test event is dated Fri 11 Dec; the winner screens use Fri 15 Jan. Every made-up date in the
      // test page's data files moves five weeks later (same weekday), so the whole drawing tells one story.
      transform(code, id) {
        if (!/\/organiser\/p3\/r4\/__fixtures__\/[^/]+\.tsx?$/.test(slash(id))) return null;
        return code.replace(/\b(20\d\d)-(\d\d)-(\d\d)(?!\d)/g, (_, y, m, d) => new Date(Date.UTC(+y, +m - 1, +d + 35)).toISOString().slice(0, 10));
      },
    },
    react(),
  ],
  resolve: { alias: { '@': path.join(root, 'src') } },
  css: { postcss: root },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
