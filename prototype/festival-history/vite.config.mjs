// Mockup build only: one self-contained file. The live build never looks in prototype/.
// No swaps: every screen here mounts the REAL module (R4Shell, EditorV2 via R4EditorGate). The new parts are the
// AdminBar, DatesPanel and admin-editor.css, which sit around the real screens in AdminFrame.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
// Feature flags the drawing must show ON (same names the live page reads from VITE_ENABLE_*).
// Checked against src/lib/featureFlags.ts. ORGANISER_LOOK_YOU stays OFF: admin never sees the You screens.
const on = [
  'ORGANISER_EDITOR_V2', 'EVENT_SHEET_BAR', 'ORGANISER_LOOK_NIGHT', 'WAYS_IN_V2',
  'ORGANISER_HOME_V2', 'ORGANISER_MATCH_HOME', 'ORGANISER_LOOK_EVENTS', 'ORGANISER_MATCH_MY_EVENTS',
  'ORGANISER_MATCH_EVENT_PAGE', 'ORGANISER_MATCH_STATES', 'ORGANISER_MATCH_FINISHED_POPUP',
  'ORGANISER_MATCH_CREATE_PICKER', 'ORGANISER_EXTRA_DATE',
  // Released switches the drawing had left off (FLAG-LOG), so live choices like the raffle's were missing.
  'ORGANISER_MATCH_SELLING', 'EVENT_SIGNUP_QUESTIONS', 'ORGANISER_CANCEL_REFUND', 'ORGANISER_FLYER_READER',
  'ORGANISER_KEEP_PAST', 'ORGANISER_LOOK_CREATE', 'ORGANISER_LOOK_TICKETS', 'ORGANISER_MATCH_CREATE',
  'ORGANISER_MATCH_DRAFTS', 'ORGANISER_MATCH_PAGE_NAME', 'ORGANISER_MATCH_START', 'ORGANISER_PHOTO_HEADER',
  'ORGANISER_REFUND_ON_LIST', 'ORGANISER_REFUND_ON_NIGHT', 'ORGANISER_REVIEW_MATCH', 'ORGANISER_TEAM_R2',
  'ORGANISER_TICKETING', 'PUBLIC_TICKETING', 'TICKET_CODE_STEP', 'TICKET_COURSE_PRESETS', 'TICKET_ORDERS_V2',
  'TICKET_PICKER_B1', 'TICKET_PRICE_STEPS', 'TICKET_PRICE_STEPS_EDITOR', 'WAYS_IN_REBUILD',
  'FESTIVAL_CARD_GRID', // live since 2 Dec
  'GOING', // live since 14 Dec; only counts when VITE_VERCEL_ENV is production (below)
];

export default defineConfig({
  root: here,
  envDir: here,
  plugins: [react()],
  // The two reads/saves that need a server are stood in for; every screen is the real one.
  resolve: { alias: [
    { find: /^\.\.\/screens\/useP3History$/, replacement: path.join(here, 'fakes.ts') },
    { find: /^\.\.\/v2\/saveNow$/, replacement: path.join(here, 'fakes.ts') },
    { find: /^\.\/useFestivalSales$/, replacement: path.join(here, 'fakes.ts') },
    { find: '@', replacement: path.join(root, 'src') },
  ] },
  css: { postcss: root },
  define: {
    ...Object.fromEntries(on.map((k) => [`import.meta.env.VITE_ENABLE_${k}`, '"true"'])),
    'import.meta.env.VITE_VERCEL_ENV': '"production"',
    'import.meta.env.VITE_SUPABASE_URL': '"https://mockup.invalid"',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"mockup"',
  },
  build: { outDir: process.env.OUT, emptyOutDir: true, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e8, rollupOptions: { output: { inlineDynamicImports: true } } },
});
