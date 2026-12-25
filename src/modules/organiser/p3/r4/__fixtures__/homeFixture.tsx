import { useContext, useMemo, type ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { MemoryRouter, Route, Routes, UNSAFE_LocationContext, UNSAFE_RouteContext, useSearchParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { HomeOrganiser, OrganiserHome } from '@/modules/organiser/shared/selfServeApi';
import { organiserHomeQueryKey, incomingAccessRequestsQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { profileProgressQueryKey } from '@/modules/organiser/shared/profileProgress';
import { shareCodeKey } from '../../data/analyticsV2';
import { ticketKeys } from '../../../tickets/ticketsApi';
import { waitingInvitesKey, type WaitingInvite } from '../../v2/ClassInvites';
import { P3_PATHS } from '../../shell/paths';
import type { V2Last } from '../r4HomeV2Model';
import { R4Shell } from '../R4Shell';
import { useEventChoice } from '../EventChoice';
import { R4HomeMatch } from '../R4HomeMatch';
import { R4JobsCtx, R4_NO_JOBS } from '../useR4Jobs';
import { WaitingList } from '../R4Home';

/**
 * Test page for the flag-on Home (flag organiserMatchFixtures, route /account/p3/fixture/home?case=<case>).
 * It renders the real R4Shell and R4HomeMatch with the data of one mockup case, seeded into a React Query
 * cache that never fetches. The page also needs organiserHomeV2 and organiserMatchHome on (and
 * organiserClassInvites for the waiting invites, organiserTicketing for the door numbers, stripeNudgeV2 for the Stripe cards).
 */
export const HOME_FIXTURE_CASES = ['tonight', 'after', 'salesoff', 'draftnight', 'draftphoto', 'sthalf', 'stcheck', 'stmore', 'stpay'] as const;
export type HomeFixtureCase = (typeof HOME_FIXTURE_CASES)[number];

const TODAY = '2026-12-11';
const ORG = 'fx-org';
const dt = (id: string, date: string) => ({ occurrence_id: id, occurrence_date: date, lifecycle_status: 'scheduled', materialised_start_utc: `${date}T20:00:00`, has_own_changes: false });
const series = (id: string, name: string, lifecycle: string, dates: Array<[string, string]>, cover: string | null = 'https://example.invalid/c.jpg') => ({
  id, name, slug: id, format: 'social', category: 'social', lifecycle_status: lifecycle, default_local_start_time: '20:00', default_cover_image_url: cover,
  created_at: '2026-12-01T10:00:00Z', default_venue_name: 'The Studio', upcoming_count: dates.length, cancelled_upcoming_count: 0, next_dates: dates.map(([i, d]) => dt(i, d)), latest_decision: null,
});

type Stripe = { charges_enabled?: boolean; details_submitted?: boolean; payouts_enabled?: boolean } | null;
interface Spec { clock: 'before' | 'night' | 'after'; stripe: Stripe; role: 'owner' | 'manager'; series: ReturnType<typeof series>[]; last: V2Last | null; sold: Record<string, number> }

const LIVE = [series('fx-bf', 'Bachata Fridays', 'live', [['fx-bf-1', '2026-12-11'], ['fx-bf-2', '2026-12-18']]), series('fx-ws', 'Winter social', 'live', [['fx-ws-1', '2026-12-19']])];
const LIVE_AFTER_TONIGHT = [series('fx-bf', 'Bachata Fridays', 'live', [['fx-bf-2', '2026-12-18']]), series('fx-ws', 'Winter social', 'live', [['fx-ws-1', '2026-12-19']])];
const DRAFTS = (cover: string | null) => [
  series('fx-dn', 'Bachata Fridays', 'draft', [['fx-dn-1', '2026-12-11']], cover),
  series('fx-d1', 'Spring salsa social', 'draft', [['fx-d1-1', '2026-12-12']]),
  series('fx-d2', '', 'draft', []),
  series('fx-d3', 'Bachata workshop', 'draft', [['fx-d3-1', '2027-01-03']]),
];
const SOLD = { 'fx-bf-1': 12, 'fx-bf-2': 3, 'fx-ws-1': 7 };
const ON: Stripe = { charges_enabled: true, details_submitted: true, payouts_enabled: true };

const SPECS: Record<HomeFixtureCase, Spec> = {
  tonight: { clock: 'night', stripe: ON, role: 'owner', series: LIVE, last: null, sold: { ...SOLD, 'fx-bf-1': 12 } },
  after: { clock: 'after', stripe: ON, role: 'owner', series: LIVE, last: { seriesId: 'fx-bf', name: 'Bachata Fridays', cameIn: 9, sold: 12 }, sold: SOLD },
  salesoff: { clock: 'before', stripe: null, role: 'owner', series: LIVE, last: null, sold: {} },
  draftnight: { clock: 'night', stripe: ON, role: 'owner', series: [...DRAFTS('https://example.invalid/c.jpg'), ...LIVE_AFTER_TONIGHT], last: null, sold: SOLD },
  draftphoto: { clock: 'night', stripe: ON, role: 'manager', series: [...DRAFTS(null).slice(0, 3), ...LIVE_AFTER_TONIGHT], last: null, sold: SOLD },
  sthalf: { clock: 'before', stripe: { charges_enabled: false, details_submitted: false }, role: 'owner', series: LIVE, last: null, sold: {} },
  stcheck: { clock: 'before', stripe: { charges_enabled: false, details_submitted: true }, role: 'owner', series: LIVE, last: null, sold: {} },
  stmore: { clock: 'before', stripe: { charges_enabled: true, details_submitted: false, payouts_enabled: false }, role: 'owner', series: LIVE, last: null, sold: SOLD },
  stpay: { clock: 'before', stripe: { charges_enabled: true, details_submitted: true, payouts_enabled: false }, role: 'owner', series: LIVE, last: null, sold: SOLD },
};

const INVITES: WaitingInvite[] = [
  { invite_id: 'fx-i1', display_name: 'Marco', series_id: 'fx-bf', event_name: 'Bachata Fridays', class_title: 'Beginners class', next_date: '2026-12-11', last_sent_at: null, status: 'open' },
  { invite_id: 'fx-i2', display_name: 'James', series_id: 'fx-bf', event_name: 'Bachata Fridays', class_title: 'Improvers class', next_date: '2026-12-11', last_sent_at: null, status: 'expired' },
];

/** The cache for one case. No signed-in user: the keys carry `undefined` where the hooks put the user id. */
export function homeFixtureClient(spec: Spec, userId?: string): QueryClient {
  const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false, refetchOnMount: false, refetchOnWindowFocus: false, refetchOnReconnect: false } } });
  const org = { id: ORG, name: 'Bachata Fridays', slug: 'bachata-fridays', avatar_url: null, city_id: null, lifecycle_status: 'live', role: spec.role, latest_decision: null, series: spec.series } as unknown as HomeOrganiser;
  const home: OrganiserHome = { today: TODAY, organisers: [org] };
  qc.setQueryData(organiserHomeQueryKey(userId), home);
  qc.setQueryData(ticketKeys.stripe(ORG), spec.stripe);
  qc.setQueryData(['r4-paid-ticket', ORG, ...spec.series.map((s) => s.id)], true);
  qc.setQueryData(profileProgressQueryKey(ORG, userId), { percent: 40, requiredLeft: 3, publishReady: false, steps: [], declined: [] });
  qc.setQueryData(shareCodeKey(userId, ORG), { code: null, disabled: true });
  qc.setQueryData(incomingAccessRequestsQueryKey(ORG), []);
  qc.setQueryData(waitingInvitesKey(ORG), INVITES);
  for (const s of spec.series) for (const d of s.next_dates) {
    const total = spec.sold[d.occurrence_id];
    if (total !== undefined) qc.setQueryData(['r4-door', s.id, d.occurrence_id], { result: 'ok', totalCount: total, inCount: d.occurrence_date === TODAY ? 9 : 0 });
  }
  return qc;
}

function Body({ spec }: { spec: Spec }): ReactNode {
  const c = useEventChoice();
  // The fixture route is not P3_PATHS.home, so R4Shell draws no bell and no jobs provider: the old inline list, as on a real Home with the bell off.
  const shared = useContext(R4JobsCtx);
  return <R4HomeMatch c={c} clock={spec.clock} last={spec.last} jobs={shared ?? R4_NO_JOBS} waiting={!shared && c.page ? <WaitingList rows={c.rows} pageId={c.page.id} short /> : null} />;
}

export default function HomeFixture() {
  const [params] = useSearchParams();
  const userId = useAuth().user?.id;
  const name = params.get('case') as HomeFixtureCase | null;
  const spec = name && (HOME_FIXTURE_CASES as readonly string[]).includes(name) ? SPECS[name] : null;
  const qc = useMemo(() => (spec ? homeFixtureClient(spec, userId) : null), [spec, userId]);
  if (!spec || !qc) return <p data-testid="home-fixture-unknown">Unknown case. Use ?case={HOME_FIXTURE_CASES.join(' | ')}</p>;
  return (
    // R4Shell only draws the Home look when the router says the path is the Home path, so the page gets its own router.
    // A router cannot sit inside a router: the outer location and route contexts are cleared for this subtree.
    <UNSAFE_LocationContext.Provider value={null as never}>
      <UNSAFE_RouteContext.Provider value={{ outlet: null, matches: [], isDataRoute: false }}>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={[P3_PATHS.home]}>
            <Routes><Route element={<R4Shell />}><Route path="*" element={<Body spec={spec} />} /></Route></Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </UNSAFE_RouteContext.Provider>
    </UNSAFE_LocationContext.Provider>
  );
}
