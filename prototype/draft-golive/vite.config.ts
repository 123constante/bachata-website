// Prototype only (never built by the site). Run from the repo root: vite build -c prototype/draft-golive/vite.config.ts
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

const repo = path.resolve(__dirname, '../..');
const here = (f: string) => path.join(__dirname, f);
const slash = (p: string) => p.replace(/\\/g, '/');

// The switches the organiser editor reads, as on the live site (plans/FLAG-LOG.md).
for (const k of ['ORGANISER_P3', 'ORGANISER_EDITOR_V2', 'ORGANISER_MATCH_EVENT_PAGE', 'ORGANISER_MATCH_SELLING', 'ORGANISER_EXTRA_DATE', 'ORGANISER_CANCEL_REFUND', 'ORGANISER_REFUND_ON_NIGHT', 'ORGANISER_LOOK_NIGHT', 'ORGANISER_PEOPLE_PICKER', 'ORGANISER_TICKETING', 'PAUSE_UNTIL', 'WAYS_IN_V2']) process.env[`VITE_ENABLE_${k}`] = 'true';

// The app files copied here to be changed; each moves back into the app as it is.
const COPIES: Record<string, string> = {
  GoLiveBar: 'src/modules/organiser/p3/v2', EditorV2: 'src/modules/organiser/p3/v2', NightBody: 'src/modules/organiser/p3/v2',
  OneOffBody: 'src/modules/organiser/p3/v2', NightPlace: 'src/modules/organiser/p3/v2', SheetSession: 'src/modules/organiser/p3/new',
};

export default defineConfig({
  root: __dirname,
  envDir: __dirname,
  publicDir: false,
  plugins: [
    {
      name: 'fake-parts',
      enforce: 'pre',
      async resolveId(source, importer, opts) {
        const name = source.split('/').pop() ?? '';
        if ((source.startsWith('.') || source.startsWith('@/')) && COPIES[name]) return here(`${name}.tsx`);
        const from = slash(importer ?? '');
        const own = from.match(/prototype\/draft-golive\/(\w+)\.tsx$/)?.[1];
        // A copy's relative imports resolve from the file's own app folder (a file that exists only here stays here).
        const base = own && COPIES[own] && source.startsWith('.') && ![name, `${name}.ts`, `${name}.tsx`].some((n) => fs.existsSync(here(n)))
          ? path.join(repo, COPIES[own], `${own}.tsx`) : importer;
        const r = await this.resolve(source, base, { ...opts, skipSelf: true });
        if (r && /\/integrations\/supabase\/(client|getSupabase)\.ts$/.test(slash(r.id))) return here('fake.ts');
        return r;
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
