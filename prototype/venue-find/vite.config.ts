// Prototype only (never built by the site). Run from the repo root: vite build -c prototype/venue-find/vite.config.ts
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import { WORDS } from './words';

const repo = path.resolve(__dirname, '../..');
const here = (f: string) => path.join(__dirname, f);
// The changed screens: any import of the live file gets the copy in this folder.
const SWAPS: Record<string, string> = {
  '/p3/screens/DetailsScreen.tsx': 'DetailsScreen.tsx',
  '/p3/screens/DateSheet.tsx': 'DateSheet.tsx',
  '/p3/r4/R4EditNight.tsx': 'R4EditNight.tsx',
  '/p3/v2/VenueFind.tsx': 'VenueFind.tsx',
  '/p3/new/sheets.tsx': 'sheets.tsx',
  '/p3/new/CreateStepsV2.tsx': 'CreateStepsV2.tsx',
  '/p3/new/CreateStepsV2.parts.tsx': 'CreateStepsV2.parts.tsx',
  '/p3/v2/AddDateForm.tsx': 'AddDateForm.tsx',
  '/p3/v2/EditorGate.tsx': 'EditorGate.tsx',
  '/p3/v2/EventShell.tsx': 'EventShell.tsx',
  '/p3/v2/OneOffBody.tsx': 'OneOffBody.tsx',
  '/p3/v2/NightCancelled.tsx': 'NightCancelled.tsx',
  '/p3/screens/AllDatesScreen.tsx': 'AllDatesScreen.tsx',
  '/p3/screens/HistoryScreen.tsx': 'HistoryScreen.tsx',
  '/p3/screens/PricesScreen.tsx': 'PricesScreen.tsx',
  '/events/SeriesOrganisers.tsx': 'SeriesOrganisers.tsx',
  '/p3/r4/R4TicketsV2.tsx': 'R4TicketsV2.tsx',
  '/p3/screens/EventPage.tsx': 'EventPage.tsx',
  '/p3/tickets3/TicketList.tsx': 'TicketList.tsx',
  '/p3/door/DoorLookV2.tsx': 'DoorLookV2.tsx',
  '/p3/v2/EveryBody.tsx': 'EveryBody.tsx',
  '/p3/sheets/WhoSheets.tsx': 'WhoSheets.tsx',
  '/p3/r4/R4Compare.tsx': 'R4Compare.tsx',
  '/p3/r4/R4HomeMatch.tsx': 'R4HomeMatch.tsx',
  '/p3/r4/R4HomeMore.tsx': 'R4HomeMore.tsx',
  '/p3/r4/R4EventsMatch.tsx': 'R4EventsMatch.tsx',
  '/p3/you/YouScreen.tsx': 'YouScreen.tsx',
  '/p3/shell/youTickets.tsx': 'youTickets.tsx',
  '/p3/r4/R4TeamR2.tsx': 'R4TeamR2.tsx',
  '/p3/r4/R4Shell.tsx': 'R4Shell.tsx',
  '/team/AddSomeoneR2.tsx': 'AddSomeoneR2.tsx',
  '/p3/r4/R4DoorInviteV2.tsx': 'R4DoorInviteV2.tsx',
  '/flows/handover/ToWhom.tsx': 'ToWhom.tsx',
  '/flows/handover/Confirm.tsx': 'Confirm.tsx',
  '/more/help/index.tsx': 'HelpPage.tsx',
  '/more/index.tsx': 'AccountScreen.tsx',
  '/switch/index.tsx': 'SwitchScreen.tsx',
  '/page/index.tsx': 'PageScreen.tsx',
  '/p3/you/AddPageScreen.tsx': 'AddPageScreen.tsx',
  '/home/onboarding/OnboardingView.tsx': 'OnboardingView.tsx',
  '/home/onboarding/SignOutLine.tsx': 'SignOutLine.tsx',
  '/p3/tickets/GetPaid.tsx': 'GetPaid.tsx',
};

const used = new Set<string>();

export default defineConfig({
  root: __dirname,
  envDir: __dirname,
  publicDir: false,
  plugins: [
    {
      name: 'prototype-swaps',
      enforce: 'pre',
      async resolveId(source, importer, opts) {
        const r = await this.resolve(source, importer, { ...opts, skipSelf: true });
        if (!r) return null;
        const id = r.id.replace(/\\/g, '/');
        // Any import of the real client gets the fake one.
        if (/\/integrations\/supabase\/(client|getSupabase)\.ts$/.test(id)) return here('fake.ts');
        // The top bar's Switch pill lives outside the organiser folder.
        if (/\/src\/components\/account\/profiles\/SwitchPill\.tsx$/.test(id)) return here('SwitchPill.tsx');
        const swap = Object.keys(SWAPS).find((k) => id.endsWith('/src/modules/organiser' + k));
        return swap ? here(SWAPS[swap]) : null;
      },
    },
    {
      name: 'prototype-words',
      enforce: 'pre',
      transform(code, id) {
        const file = id.replace(/\\/g, '/').split('?')[0];
        let out = code.replace(/\r\n/g, '\n');
        const mine = WORDS.filter(([end]) => file.endsWith(end));
        for (const [end, from, to] of mine) {
          if (!out.includes(from)) this.error(`words.ts: "${from}" not in ${end}`);
          out = out.split(from).join(to);
          used.add(end + from);
        }
        return mine.length ? { code: out, map: null } : null;
      },
      buildEnd() {
        for (const [end, from] of WORDS) if (!used.has(end + from)) this.warn(`words.ts: not in this mockup: ${end} "${from}"`);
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
