// Prototype only: builds Fixture.tsx from the app's own event test page, plus the three screens with a place field.
const fs = require('fs'), path = require('path');
const dir = path.resolve(__dirname, '../../src/modules/organiser/p3/r4/__fixtures__');
let s = fs.readFileSync(path.join(dir, 'eventFixture.tsx'), 'utf8').replace(/\r\n/g, '\n');
s = s.replace(/from '(\.[^']*)'/g, (_, p) => `from '@/${path.relative(path.resolve(__dirname, '../../src'), path.resolve(dir, p)).replace(/\\/g, '/')}'`);
const must = (a, b) => { if (!s.includes(a)) throw new Error('missing ' + a); s = s.replace(a, b); };
must('export default function EventFixture() {', `export default function EventFixture({ go }: { go: 'details' | 'edit' | 'all' | 'adddate' | 'new' }) {`);
must(`const raw = params.get('case');`, `const raw = params.get('case') ?? 'ev-v-venue-findby';`);
must(`const start = own ?`, `const start = name && go === 'new' ? \`\${P3_PATHS.createStep('form', 'weekly', ORG)}&step=2\` : name && go === 'adddate' ? P3_PATHS.event(BF) : name ? \`\${P3_PATHS.event(BF)}/\${go}\` : own ?`);
must(`<Route element={<R4Shell />}>`, `<Route element={<R4Shell />}>
                <Route path={P3_PATHS.create} element={<CreateFlow />} />
                <Route path={\`\${P3_PATHS.events}/:seriesId/details\`} element={<DetailsScreen />} />
                <Route path={\`\${P3_PATHS.events}/:seriesId/edit\`} element={<R4EditNight />} />
                <Route path={\`\${P3_PATHS.events}/:seriesId/all\`} element={<EventPage />} />`);
must(`client.rpc = (fn: unknown, args: unknown) => {`, `client.rpc = (fn: unknown, args: unknown) => {
      if (fn === 'organiser_home_v1') return Promise.resolve({ data: { today: '2026-12-11', organisers: [{ id: ORG, name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null });
      if (fn === 'organiser_night_reminder_get_v1') return new Promise(() => undefined);`);
fs.writeFileSync(path.join(__dirname, 'Fixture.tsx'), `import CreateFlow from '@/modules/organiser/p3/new/CreateFlow';
import { DetailsScreen } from '@/modules/organiser/p3/screens/DetailsScreen';
import { R4EditNight } from '@/modules/organiser/p3/r4/R4EditNight';
import { EventPage } from '@/modules/organiser/p3/screens/EventPage';
` + s);
