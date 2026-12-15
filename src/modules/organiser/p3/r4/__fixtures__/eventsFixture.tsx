import { useMemo, type ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { MemoryRouter, Route, Routes, UNSAFE_LocationContext, UNSAFE_RouteContext, useSearchParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { HomeOrganiser, OrganiserHome } from '@/modules/organiser/shared/selfServeApi';
import { organiserHomeQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { onboardingStatusKey } from '../../onboarding/statusQuery';
import { shareCodeKey } from '../../data/analyticsV2';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import type { EventWorkspace } from '../../../events/eventModel';
import { P3_PATHS } from '../../shell/paths';
import { R4Shell } from '../R4Shell';
import { useEventChoice } from '../EventChoice';
import { useNoPageRedirect } from '../r4Notices';
import { R4EventsMatch } from '../R4EventsMatch';
import { FinishedPopup } from '../../screens/FinishedPopup';
import { StartScreen, type StartGate } from '../../new/StartGate';
import '../../new/create.css'; // StartScreen's styles; in the app CreateFlow imports them

/**
 * Test page for the flag-on My events (flag organiserMatchFixtures, route /account/p3/fixture/events?case=<case>).
 * It renders the real R4Shell and R4EventsMatch with the data of one mockup case, seeded into a React Query
 * cache that never fetches. The page needs organiserLookEvents, organiserMatchMyEvents and organiserMatchFixtures on.
 * The fixture's today is 2026-12-11.
 */
export const EVENTS_FIXTURE_CASES = ['usual', 'rooms', 'gap', 'one', 'draftevent', 'home-empty', 'offcal', 'nopage-locked-none', 'nopage-locked-locked'] as const;
export type EventsFixtureCase = (typeof EVENTS_FIXTURE_CASES)[number];

const TODAY = '2026-12-11';
const ORG = 'fx-org';
const dt = (id: string, date: string) => ({ occurrence_id: id, occurrence_date: date, lifecycle_status: 'scheduled', materialised_start_utc: `${date}T20:00:00`, has_own_changes: false });
const series = (id: string, name: string, lifecycle: string, dates: string[]) => ({
  id, name, slug: id, format: dates.length > 1 ? 'recurring' : 'social', category: 'social', lifecycle_status: lifecycle, default_local_start_time: '20:00',
  default_cover_image_url: 'https://example.invalid/c.jpg', created_at: '2026-12-01T10:00:00Z', default_venue_name: 'The Studio',
  upcoming_count: dates.length, cancelled_upcoming_count: 0, next_dates: dates.map((d, i) => dt(`${id}-${i}`, d)), latest_decision: null,
});

// Fri 11 Dec to Fri 5 Feb (the old Nov / 4 Dec tiles are PAST_FRIDAYS).
const FRIDAYS = ['2026-12-11', '2026-12-18', '2026-12-25', '2027-01-01', '2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29', '2027-02-05'];
const PAST_FRIDAYS = ['2026-11-13', '2026-11-20', '2026-12-04'];
const FRIDAYS_OLD = [...PAST_FRIDAYS, ...FRIDAYS];
const SUNDAYS = ['2026-12-13', '2026-12-20', '2026-12-27', '2027-01-03', '2027-01-10'];
const PAST = series('fx-past', 'Summer social', 'ended', []);

const bfOld = (lifecycle: string) => ({ ...series('fx-bf', 'Bachata Fridays', lifecycle, FRIDAYS_OLD), upcoming_count: FRIDAYS.length });
const SPECS: Record<EventsFixtureCase, Array<ReturnType<typeof series>>> = {
  usual: [bfOld('live'), series('fx-bs', 'Bachata Sundays', 'live', SUNDAYS), series('fx-xs', 'Christmas Social', 'live', ['2026-12-19']), PAST],
  rooms: [bfOld('live'), series('fx-bs', 'Bachata Sundays', 'live', SUNDAYS), series('fx-xs', 'Christmas Social', 'live', ['2026-12-19']), PAST],
  gap: [bfOld('live'), series('fx-bs', 'Bachata Sundays', 'live', SUNDAYS), series('fx-xs', 'Christmas Social', 'live', ['2026-12-19']), PAST],
  one: [series('fx-ws', 'Winter social', 'live', ['2026-12-19']), PAST],
  draftevent: [bfOld('draft'), series('fx-bs', 'Bachata Sundays', 'live', SUNDAYS), series('fx-xs', 'Christmas Social', 'live', ['2026-12-19']), PAST],
  'home-empty': [],
  // The frame's Fridays series is ARCHIVED, so Home does not return it (prod: archived series are never in organiser_home_v1);
  // its chip comes from the workspace read EventPage already holds (seeded below). Christmas Social is the one coming party (spec offcal).
  'nopage-locked-none': [],
  'nopage-locked-locked': [],
  offcal: [series('fx-bs', 'Bachata Sundays', 'live', SUNDAYS), series('fx-xs', 'Christmas Social', 'live', ['2026-12-19']), PAST],
};

export const EVENTS_FIXTURE_SPECS = SPECS;

export function eventsFixtureClient(rows: Array<ReturnType<typeof series>>, userId?: string): QueryClient {
  const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false, refetchOnMount: false, refetchOnWindowFocus: false, refetchOnReconnect: false } } });
  const org = { id: ORG, name: 'Bachata Fridays', slug: 'bachata-fridays', avatar_url: null, city_id: null, lifecycle_status: 'live', role: 'owner', latest_decision: null, series: rows } as unknown as HomeOrganiser;
  const home: OrganiserHome = { today: TODAY, organisers: [org] };
  qc.setQueryData(organiserHomeQueryKey(userId), home);
  // The archived Fridays series' workspace read (what useEventWorkspace returns for the pop-up route); not in the Home rows above.
  qc.setQueryData(eventWorkspaceQueryKey('fx-bf'), {
    series: { id: 'fx-bf', name: 'Bachata Fridays', lifecycle_status: 'archived' },
    dates: PAST_FRIDAYS.map((d, i) => ({ id: `fx-bf-${i}`, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false })),
  } as unknown as EventWorkspace);
  qc.setQueryData(shareCodeKey(userId, ORG), { code: null, disabled: true });
  // A fully set-up organiser: no Settings bar (GraceBanner) above the page, as in the mockup.
  qc.setQueryData(onboardingStatusKey(userId), { complete: true, is_admin: false, person: { missing: [] }, organisers: [{ id: ORG, name: 'Bachata Fridays', complete: true, missing: [] }], new_rules: true });
  return qc;
}

function Page(): ReactNode {
  const c = useEventChoice();
  const redirect = useNoPageRedirect();
  return <R4EventsMatch c={c} redirect={redirect} confirmation={null} />;
}

// The two start screens (flag organiserMatchStart): the real StartScreen at the create route, which the shell treats as a pushed screen.
const START_GATES: Partial<Record<EventsFixtureCase, Exclude<StartGate, { s: 'go' }>>> = {
  'nopage-locked-none': { s: 'none' },
  'nopage-locked-locked': { s: 'blocked', page: { id: ORG, name: 'Latin Nights London', lifecycle_status: 'paused' } },
};

function Start({ gate }: { gate: Exclude<StartGate, { s: 'go' }> }): ReactNode {
  return <StartScreen gate={gate} organisers={[]} kind={null} />;
}

function Body({ popup }: { popup: boolean }): ReactNode {
  return popup ? <FinishedPopup /> : <Page />;
}

export default function EventsFixture() {
  const [params] = useSearchParams();
  const userId = useAuth().user?.id;
  const name = params.get('case') as EventsFixtureCase | null;
  const rows = name && (EVENTS_FIXTURE_CASES as readonly string[]).includes(name) ? SPECS[name] : null;
  const startGate = name ? START_GATES[name] : undefined;
  const qc = useMemo(() => (rows ? eventsFixtureClient(rows, userId) : null), [rows, userId]);
  if (!rows || !qc) return <p data-testid="events-fixture-unknown">Unknown case. Use ?case={EVENTS_FIXTURE_CASES.join(' | ')}</p>;
  return (
    // Own router (a router cannot sit inside a router): the outer location and route contexts are cleared for this subtree.
    <UNSAFE_LocationContext.Provider value={null as never}>
      <UNSAFE_RouteContext.Provider value={{ outlet: null, matches: [], isDataRoute: false }}>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={[name === 'offcal' ? P3_PATHS.event('fx-bf') : startGate ? P3_PATHS.create : P3_PATHS.events]}>
            <Routes><Route element={<R4Shell />}><Route path={`${P3_PATHS.events}/:seriesId`} element={<Body popup />} />{startGate && <Route path={P3_PATHS.create} element={<Start gate={startGate} />} />}<Route path="*" element={<Body popup={false} />} /></Route></Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </UNSAFE_RouteContext.Provider>
    </UNSAFE_LocationContext.Provider>
  );
}
