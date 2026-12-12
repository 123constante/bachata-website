import { useEffect, useMemo, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes, UNSAFE_LocationContext, UNSAFE_RouteContext, useSearchParams } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import { parseEventWorkspace, type EventWorkspace } from '../../../events/eventModel';
import { dateDetailQueryKey } from '../../../shared/selfServeApi';
import { ticketKeys } from '../../../tickets/ticketsApi';
import { P3_PATHS } from '../../shell/paths';
import { R4EditorGate } from '../../v2/EditorGate';
import { R4Night } from '../R4Night';
import { R4Shell } from '../R4Shell';
import { useEventChoice } from '../EventChoice';
import { useNoPageRedirect } from '../r4Notices';
import { R4EventsMatch } from '../R4EventsMatch';
import { eventsFixtureClient } from './eventsFixture';

/**
 * Test page for the event page and its status frames (flags organiserMatchFixtures + organiserEditorV2, route /account/p3/fixture/event?case=<case>).
 * It renders the real R4Shell with the real event page (R4EditorGate, as /events/:id) (or the real My events) over data seeded into a React Query cache
 * that never fetches. Sheets are reached by tapping. Needs organiserEditorV2, organiserMatchEventPage and organiserMatchFixtures on
 * (organiserLookEvents + organiserMatchMyEvents for the My events frames). No case sends a real command: while the page
 * is mounted supabase.rpc answers from this file (the one refusal is ev-remove-sold's), and the clock reads Fri 11 Dec 2026.
 */
export const EVENT_FIXTURE_CASES = [
  'ev-night', 'ev-every', 'ev-end', 'ev-pause-ask', 'ev-paused', 'ev-restarted', 'ev-ended', 'ev-liveagain', 'ev-lastnight', 'ev-cancelall',
  'ev-remove-sold', 'ev-remove-ask', 'ev-removed', 'ev-end-tonight', 'ev-one-night', 'ev-one-end', 'ev-one-paused', 'ev-one-ended',
] as const;
export type EventFixtureCase = (typeof EVENT_FIXTURE_CASES)[number];

const ORG = 'fx-org';
const BF = 'fx-bf';
const WS = 'fx-ws';
const FRIDAYS = ['2026-11-13', '2026-11-20', '2026-11-27', '2026-12-04', '2026-12-11', '2026-12-18', '2026-12-25', '2027-01-01', '2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29', '2027-02-05'];
const SUNDAYS = ['2026-12-13', '2026-12-20', '2026-12-27', '2027-01-03', '2027-01-10'];

/** The cases that are the event page; everything else is My events with its seeded state. */
const PAGE_CASES: Partial<Record<EventFixtureCase, string>> = {
  'ev-night': `${P3_PATHS.event(BF)}`, 'ev-every': `${P3_PATHS.event(BF)}?tab=every`, 'ev-end': `${P3_PATHS.event(BF)}?tab=every`,
  'ev-pause-ask': `${P3_PATHS.event(BF)}?tab=every`, 'ev-cancelall': `${P3_PATHS.event(BF)}?tab=every`, 'ev-remove-sold': `${P3_PATHS.event(BF)}?tab=every`,
  'ev-remove-ask': `${P3_PATHS.event(BF)}?tab=every`, 'ev-end-tonight': `${P3_PATHS.event(BF)}?tab=every`,
  'ev-one-night': P3_PATHS.event(WS), 'ev-one-end': P3_PATHS.event(WS),
};
/** Fri 11 Dec noon, except the cases whose frame has no "Did tonight happen?" question (Thu 10 Dec). */
const clockOf = (c: EventFixtureCase) => (['ev-end', 'ev-pause-ask', 'ev-cancelall', 'ev-remove-sold', 'ev-remove-ask'].includes(c) ? '2026-12-10T12:00:00Z' : '2026-12-11T12:00:00Z');

const dateRow = (id: string, d: string) => ({ id, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: `${d}T20:00:00Z` });
const RULE = { mode: 'weekly', interval: 1, weekdays: [5], end: { kind: 'none' } };
/** The admin_event_workspace_p5 payload shape (parseEventWorkspace reads it). */
const workspaceOf = (id: string, name: string, format: 'recurring' | 'one_off', dates: string[], life: string): unknown => ({
  series: {
    series: {
      id, version: 7, format, name, slug: id, lifecycle_status: life, recurrence_rule: format === 'recurring' ? RULE : null, default_local_start_time: '20:00',
      default_start_date: dates[0], created_at: '2026-12-01T10:00:00Z', default_music_styles: ['Bachata', 'Sensual Bachata'], organiser_ids: [ORG], removed_dates: [],
    },
  },
  occurrences: dates.map((d, i) => dateRow(`${id}-${i}`, d)),
});
const parsed = (...a: Parameters<typeof workspaceOf>): EventWorkspace => parseEventWorkspace(workspaceOf(...a));

const homeRow = (id: string, name: string, life: string, dates: string[]) => ({
  id, name, slug: id, format: dates.length > 1 ? 'recurring' : 'social', category: 'social', lifecycle_status: life, default_local_start_time: '20:00',
  default_cover_image_url: 'https://example.invalid/c.jpg', created_at: '2026-12-01T10:00:00Z', default_venue_name: 'The Studio', upcoming_count: dates.filter((d) => d >= '2026-12-11').length,
  cancelled_upcoming_count: 0, latest_decision: null,
  next_dates: dates.map((d, i) => ({ occurrence_id: `${id}-${i}`, occurrence_date: d, lifecycle_status: 'scheduled', materialised_start_utc: `${d}T20:00:00`, has_own_changes: false })), latest_decision_: null,
});
const XMAS = homeRow('fx-xs', 'Christmas Social', 'live', ['2026-12-19']);
const SUN = homeRow('fx-bs', 'Bachata Sundays', 'live', SUNDAYS);
const rowsOf = (c: EventFixtureCase) => {
  const bf = (life: string) => homeRow(BF, 'Bachata Fridays', life, FRIDAYS);
  const ws = (life: string) => homeRow(WS, 'Winter social', life, ['2026-12-19']);
  switch (c) {
    case 'ev-paused': case 'ev-restarted': case 'ev-liveagain': return [bf('paused'), SUN, XMAS];
    case 'ev-ended': return [bf('ended'), SUN, XMAS];
    case 'ev-lastnight': return [bf('live'), SUN, XMAS];
    case 'ev-removed': return [SUN, XMAS];
    case 'ev-one-paused': return [ws('paused'), SUN];
    case 'ev-one-ended': return [ws('ended'), SUN, XMAS];
    case 'ev-one-night': case 'ev-one-end': return [ws('live'), SUN];
    default: return [bf('live'), SUN, XMAS];
  }
};
/** Router state a frame that follows a save arrives with (the same state the status sheets navigate with). */
const stateOf = (c: EventFixtureCase): Record<string, string> | undefined =>
  c === 'ev-ended' ? { p3Finished: BF } : c === 'ev-one-ended' ? { p3Finished: WS } : c === 'ev-removed' ? { p3Toast: 'Removed from your events.' } : undefined;

function clientOf(c: EventFixtureCase, userId: string | undefined) {
  const qc = eventsFixtureClient(rowsOf(c) as never, userId);
  qc.setQueryData(eventWorkspaceQueryKey(BF), parsed(BF, 'Bachata Fridays', 'recurring', FRIDAYS, 'live'));
  qc.setQueryData(eventWorkspaceQueryKey(WS), parsed(WS, 'Winter social', 'one_off', ['2026-12-19'], 'live'));
  // The night card's read of each date (the date's own detail), so the page never fetches.
  for (const [sid, ds] of [[BF, FRIDAYS], [WS, ['2026-12-19']]] as const) {
    ds.forEach((d, i) => qc.setQueryData(dateDetailQueryKey(`${sid}-${i}`), {
      occurrenceId: `${sid}-${i}`, date: d, version: 1, cancelled: false, cancellationReason: null, start: '20:00', end: '02:00', venueOverride: null, descriptionOverride: null,
      coverImageOverride: null, ticketUrlOverride: null, titleOverride: null, galleryOverride: null, passesOverride: null, venueId: null, ticketUrl: null, coverImageUrl: null, sessionCount: 0, noDoor: false,
    }));
  }
  qc.setQueryData(['cancellation-reasons'], [{ key: 'x', label: 'Venue not available' }, { key: 'n', label: 'No reason' }]);
  // 12 tickets sold on the one type (the Sold / cancel-all / remove-blocked frames).
  for (const sid of [BF, WS]) qc.setQueryData(ticketKeys.types(ORG, sid), [{ id: `${sid}-t1`, series_id: sid, name: 'Ticket', status: 'on_sale', price_pence: 800, capacity: 100 }]);
  qc.setQueryData([...ticketKeys.summary(ORG), 'money'], { ok: true, types: [BF, WS].map((sid) => ({ id: `${sid}-t1`, ticketsSold: 12, reserved: 0 })) });
  return qc;
}

/** supabase.rpc answers locally while the page is mounted: a command succeeds, ev-remove-sold's remove is refused, every read stays pending. */
function useStubbedRpc(c: EventFixtureCase | null) {
  useEffect(() => {
    const client = supabase as unknown as { rpc: (...a: unknown[]) => unknown };
    const real = client.rpc;
    client.rpc = (fn: unknown, args: unknown) => {
      if (fn === 'series_command_p5' || fn === 'occurrence_command_p5') {
        const kind = String((args as { p_envelope?: { command?: { kind?: string } } })?.p_envelope?.command?.kind ?? '');
        if (c === 'ev-remove-sold' && kind === 'series.remove') return Promise.resolve({ data: null, error: { message: 'series_has_sales tickets 2026-12-18', code: 'P0001' } });
        return Promise.resolve({ data: { ok: true, new_version: 8 }, error: null });
      }
      return new Promise(() => undefined);
    };
    return () => { client.rpc = real; };
  }, [c]);
}

/** Pins "now" to the frames' day while the page is mounted (the event page reads londonTodayKey(), not the home read). */
function useFixedClock(iso: string | null) {
  useMemo(() => {
    if (!iso) return;
    const Real = Date;
    const at = new Real(iso).getTime();
    class Fixed extends Real {
      constructor(...a: unknown[]) { super(...((a.length ? a : [at]) as [number])); }
      static now() { return at; }
    }
    (globalThis as { Date: DateConstructor }).Date = Fixed as unknown as DateConstructor;
    (Fixed as unknown as { __real: DateConstructor }).__real = Real;
  }, [iso]);
  useEffect(() => () => {
    const cur = globalThis.Date as unknown as { __real?: DateConstructor };
    if (cur.__real) (globalThis as { Date: DateConstructor }).Date = cur.__real;
  }, [iso]);
}

function MyEvents(): ReactNode {
  const c = useEventChoice();
  const redirect = useNoPageRedirect();
  return <R4EventsMatch c={c} redirect={redirect} confirmation={null} />;
}

export default function EventFixture() {
  const [params] = useSearchParams();
  const userId = useAuth().user?.id;
  const raw = params.get('case');
  const name = raw && (EVENT_FIXTURE_CASES as readonly string[]).includes(raw) ? (raw as EventFixtureCase) : null;
  useFixedClock(name ? clockOf(name) : null);
  useStubbedRpc(name);
  const qc = useMemo(() => (name ? clientOf(name, userId) : null), [name, userId]);
  if (!name || !qc) return <p data-testid="event-fixture-unknown">Unknown case. Use ?case={EVENT_FIXTURE_CASES.join(' | ')}</p>;
  const start = PAGE_CASES[name] ?? P3_PATHS.events;
  return (
    // Own router (a router cannot sit inside a router): the outer location and route contexts are cleared for this subtree.
    <UNSAFE_LocationContext.Provider value={null as never}>
      <UNSAFE_RouteContext.Provider value={{ outlet: null, matches: [], isDataRoute: false }}>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={[{ pathname: start.split('?')[0], search: start.includes('?') ? `?${start.split('?')[1]}` : '', state: stateOf(name) }]}>
            <Routes>
              <Route element={<R4Shell />}>
                <Route path={`${P3_PATHS.events}/:seriesId`} element={<R4EditorGate fallback={<R4Night />} />} />
                <Route path="*" element={<MyEvents />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </UNSAFE_RouteContext.Provider>
    </UNSAFE_LocationContext.Provider>
  );
}
