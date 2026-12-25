import CreateFlow from '@/modules/organiser/p3/new/CreateFlow';
import { DetailsScreen } from '@/modules/organiser/p3/screens/DetailsScreen';
import { R4EditNight } from '@/modules/organiser/p3/r4/R4EditNight';
import { EventPage } from '@/modules/organiser/p3/screens/EventPage';
import { useEffect, useMemo, type ReactNode } from 'react';
import { useFixedClock } from './clock';
import { MemoryRouter, Navigate, Route, useParams, Routes, UNSAFE_LocationContext, UNSAFE_RouteContext, useSearchParams } from 'react-router-dom';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { eventWorkspaceQueryKey } from '@/modules/organiser/shared/runCommands';
import { parseEventWorkspace, type EventWorkspace } from '@/modules/organiser/events/eventModel';
import { occurrenceProgrammeQueryKey, dateDetailQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { parseTypeRow, ticketKeys } from '@/modules/organiser/tickets/ticketsApi';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { raffleNightsQueryKey } from '@/modules/organiser/p3/events/raffle/raffleApi';
import { GL_KEY } from '@/modules/organiser/p3/guestlist/GuestListSheet';
import { PAGE, parseRead as parseGuestRead } from '@/modules/organiser/p3/guestlist/guestListModel';
import { goingKeys } from '@/modules/going/useNightGoing';
import { unclaimedKey } from '@/modules/organiser/p3/v2/ClassInvites';
import { R4EditorGate } from '@/modules/organiser/p3/v2/EditorGate';
import { R4Night } from '@/modules/organiser/p3/r4/R4Night';
import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';
import { useEventChoice } from '@/modules/organiser/p3/r4/EventChoice';
import { useNoPageRedirect } from '@/modules/organiser/p3/r4/r4Notices';
import { R4EventsMatch } from '@/modules/organiser/p3/r4/R4EventsMatch';
import { eventsFixtureClient } from '@/modules/organiser/p3/r4/__fixtures__/eventsFixture';
import { CANCEL_CASES, cancelClock, cancelRpc, cancelRows, cancelStart, isCancelCase, newCancelState, seedCancel, type CancelCtx, type CancelRpcState } from '@/modules/organiser/p3/r4/__fixtures__/eventCancelFixture';
import { INVITE_CASES, inviteRpc, isInviteCase, newInviteState, seedInvite, type InviteRpcState } from '@/modules/organiser/p3/r4/__fixtures__/eventSessionInviteFixture';
import { FLYER_CASES, flyerStart, isFlyerCase, seedFlyer } from '@/modules/organiser/p3/r4/__fixtures__/eventFlyerFixture';
import { VENUE_CASES, installVenueStubs, isVenueCase, seedVenue, venueFunction, venueRpc, venueStart } from '@/modules/organiser/p3/r4/__fixtures__/eventVenueFixture';
import { ABOUT_CASES, aboutFunction, aboutRpc, aboutStart, isAboutCase, seedAbout, type AboutCtx } from '@/modules/organiser/p3/r4/__fixtures__/eventAboutFixture';
import { ORG_CASES, isOrgCase, newOrgState, orgRpc, orgStart, seedOrg, type OrgCtx, type OrgRpcState } from '@/modules/organiser/p3/r4/__fixtures__/eventOrgFixture';
import { SESSION_CASES, isSessionCase, newSessionState, seedSession, sessionRpc, sessionStart, type SessionCtx, type SessionRpcState } from '@/modules/organiser/p3/r4/__fixtures__/eventSessionFixture';
import { DATE_CASES, datesRows, datesRpc, datesStart, datesState, isDateCase, seedDates, type DatesCtx, type DatesRpcState } from '@/modules/organiser/p3/r4/__fixtures__/eventDatesFixture';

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
  ...DATE_CASES, ...CANCEL_CASES, ...ORG_CASES, ...SESSION_CASES, ...INVITE_CASES, ...ABOUT_CASES, ...FLYER_CASES, ...VENUE_CASES,
] as const;
export type EventFixtureCase = (typeof EVENT_FIXTURE_CASES)[number];

const ORG = 'fx-org';
// UUID-shaped: the going read (useMyEventGoing) never runs for an id that is not a uuid, so the "5 going" card needs real-shaped series ids.
const BF = '00000000-0000-4000-8000-0000000000bf';
const WS = '00000000-0000-4000-8000-0000000000a5';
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
const clockOf = (c: EventFixtureCase) => isCancelCase(c) ? cancelClock(c) : (['ev-end', 'ev-pause-ask', 'ev-cancelall', 'ev-remove-sold', 'ev-remove-ask'].includes(c) ? '2026-12-10T12:00:00Z' : '2026-12-11T12:00:00Z');

const dateRow = (id: string, d: string) => ({ id, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: `${d}T20:00:00Z` });
const RULE = { mode: 'weekly', interval: 1, weekdays: [5], end: { kind: 'none' } };
const person = (id: string, name: string, type = 'teacher') => ({ profile_id: id, display_name: name, profile_type: type, role: type === 'dj' ? 'djing' : 'teaching', level: null });
const itemOf = (id: string, type: string, title: string, start: string, end: string, levels: string[], people: unknown[]) =>
  ({ item: { id, type, title, start_time: start, end_time: end, level_keys: levels }, people });
/** The night's programme as series.program (the read the night editor uses, parseTree): Bachata Fridays = frame ev-night, Winter social = ev-one-night. */
const programOf = (id: string): unknown => id === BF
  ? [{ day: { id: `${id}-d` }, sections: [
      { section: { id: `${id}-sc`, kind: 'classes' }, items: [
        itemOf('fx-it-beg', 'class', 'Beginners class', '20:00', '21:00', ['beginner'], [person('fx-p-ana', 'Ana'), person('fx-p-marco', 'Marco')]),
        itemOf('fx-it-imp', 'class', 'Improvers class', '21:00', '22:00', ['improver'], [person('fx-p-sofia', 'Sofia'), person('fx-p-james', 'James')]),
      ] },
      { section: { id: `${id}-sp`, kind: 'party' }, items: [itemOf('fx-it-soc', 'party', 'Social', '22:00', '02:00', [], [person('fx-p-leo', 'DJ Leo', 'dj')])] },
    ] }]
  : [{ day: { id: `${id}-d` }, sections: [{ section: { id: `${id}-sp`, kind: 'party' }, items: [
      itemOf('fx-it-ws', 'party', 'Winter social', '21:00', '03:00', [], [person('fx-p-mia', 'DJ Mia', 'dj'), person('fx-p-sam', 'DJ Sam', 'dj')]),
    ] }] }];
/** Invites on the night's classes (organiser_class_invite_list_v1 rows): Marco invited, James expired; Sofia has none (not claimed). */
const invitesOf = (itemId: string, name: string, status: 'open' | 'expired', n: number) =>
  ({ invite_id: `fx-inv-${n}`, display_name: name, program_item_id: itemId, added_session_id: null, forward: false, made_on_date: '2026-12-01', last_sent_at: '2026-12-02T10:00:00Z', expires_at: status === 'open' ? '2027-01-01T00:00:00Z' : '2026-12-05T00:00:00Z', status });
/** The admin_event_workspace_p5 payload shape (parseEventWorkspace reads it). */
const workspaceOf = (id: string, name: string, format: 'recurring' | 'one_off', dates: string[], life: string): unknown => ({
  series: {
    program: programOf(id),
    series: {
      id, version: 7, format, name, slug: id, lifecycle_status: life, recurrence_rule: format === 'recurring' ? RULE : null, default_local_start_time: '20:00',
      default_start_date: dates[0], created_at: '2026-12-10T10:00:00Z', default_music_styles: ['Bachata', 'Sensual'], organiser_ids: [ORG], removed_dates: [],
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
const PAST = homeRow('fx-past', 'Summer social', 'ended', []);
const SUN = homeRow('fx-bs', 'Bachata Sundays', 'live', SUNDAYS);
const rowsOf = (c: EventFixtureCase) => {
  if (isDateCase(c)) return datesRows(c, datesCtx(undefined));
  if (isCancelCase(c)) return cancelRows(c, cancelCtx(undefined));
  const bf = (life: string) => homeRow(BF, 'Bachata Fridays', life, FRIDAYS);
  const ws = (life: string) => homeRow(WS, 'Winter social', life, ['2026-12-19']);
  switch (c) {
    case 'ev-paused': case 'ev-restarted': case 'ev-liveagain': return [bf('paused'), SUN, XMAS, PAST];
    case 'ev-ended': return [bf('ended'), SUN, XMAS, PAST];
    case 'ev-lastnight': return [bf('live'), SUN, XMAS, PAST];
    case 'ev-removed': return [SUN, XMAS, PAST];
    case 'ev-one-paused': return [ws('paused'), PAST];
    case 'ev-one-ended': return [ws('ended'), PAST];
    case 'ev-one-night': case 'ev-one-end': case 'ev-o-oneoff-box': return [ws('live'), SUN];
    default: return [bf('live'), SUN, XMAS];
  }
};
/** Router state a frame that follows a save arrives with (the same state the status sheets navigate with). */
const stateOf = (c: EventFixtureCase): Record<string, string> | undefined =>
  isDateCase(c) ? datesState(c, BF) : c === 'ev-ended' ? { p3Finished: BF } : c === 'ev-one-ended' ? { p3Finished: WS } : c === 'ev-removed' ? { p3Toast: 'Removed from your events.', p3RemovedDay: 'Friday' } : undefined;

/** The sessions of one night in the occurrence-programme read shape (organiser_get_occurrence_programme_v1): sessions plus session_people, roles teaching / djing. */
const wire = (id: string, type: string, title: string, start: string, end: string, levels: string[], people: Array<[string, string, string]>) => ({
  session: { series_item_id: id, type, title, start_time: `${start}:00`, end_time: `${end}:00`, level_keys: levels },
  line: { series_item_id: id, people: people.map(([pid, name, role]) => ({ profile_id: pid, display_name: name, role })) },
});
const NIGHT_SESSIONS = (sid: string) => sid === BF
  ? [
    wire('fx-it-beg', 'class', 'Beginners class', '20:00', '21:00', ['beginner'], [['fx-p-ana', 'Ana', 'teaching'], ['fx-p-marco', 'Marco', 'teaching']]),
    wire('fx-it-imp', 'class', 'Improvers class', '21:00', '22:00', ['improver'], [['fx-p-sofia', 'Sofia', 'teaching'], ['fx-p-james', 'James', 'teaching']]),
    wire('fx-it-soc', 'party', 'Social', '22:00', '02:00', [], [['fx-p-leo', 'DJ Leo', 'djing']]),
  ]
  : [wire('fx-it-ws', 'party', 'Winter social', '21:00', '03:00', [], [['fx-p-mia', 'DJ Mia', 'djing'], ['fx-p-sam', 'DJ Sam', 'djing']])];
const guestRead = (occId: string) => ({
  ok: true, role: 'owner', can_edit: true, can_check_in: true, read_only_reason: null,
  night: { occurrence_id: occId, enabled: true, capacity_max: null, cutoff_time: null, closed: false, full: false, past: false, cancelled: false },
  counts: { names: 4, in: 0, places_left: null }, total: 4,
  entries: ['Ava', 'Ben', 'Cleo', 'Dan'].map((n, i) => ({ id: `fx-g-${i}`, first_name: n, is_permanent: false, status: 'confirmed' })),
});
/** One shown night's reads: programme (editable, v1), Guests (4 names), raffle (12 entries), "5 going" (A, B, C and +2), Sofia's "Not claimed". */
function seedNight(qc: QueryClient, sid: string, i: number, userId: string | undefined) {
  const occId = `${sid}-${i}`;
  const date = sid === BF ? FRIDAYS[i] : '2026-12-19';
  const list = NIGHT_SESSIONS(sid);
  qc.setQueryData(occurrenceProgrammeQueryKey(occId), {
    occurrenceId: occId, seriesId: sid, occurrenceDate: date, version: 1, editable: true, notEditableReason: null,
    sessions: list.map((x) => x.session), sessionPeople: list.map((x) => x.line),
  });
  qc.setQueryData([GL_KEY, occId, 'names', '', PAGE], parseGuestRead(guestRead(occId)));
  qc.setQueryData(raffleNightsQueryKey(sid), { kind: 'ok', read: {
    seriesId: sid, canEdit: true, role: 'owner', viewOnlyReason: null, seriesEnabled: true, adminLocked: false, audience: 'new_only', audienceAdminSet: false,
    nights: [{ occurrenceId: occId, date, startLocal: '20:00', cutoffTime: '02:00', chip: 'open', raffleOn: true, entries: 12, locked: false, winner: null, canSet: true, refuseReason: null }],
  } });
  // Merged, not replaced: a series seeded for two nights (ev-d) keeps both "5 going" rows.
  qc.setQueryData(goingKeys.event(userId, `series:${sid}`), (old: { nights: Array<{ occurrence_id: string }> } | undefined) => ({ public_event_id: sid, nights: [...(old?.nights ?? []).filter((n) => n.occurrence_id !== occId), {
    occurrence_id: occId, occurrence_date: date, starts_at_local: `${date}T20:00:00`, is_cancelled: false, going_count: 5,
    people: ['Aisha', 'Bea', 'Cal'].map((n, k) => ({ dancer_profile_id: null, first_name: n, photo_url: null, k })),
  }] }));
  if (sid === BF) qc.setQueryData(unclaimedKey(occId, ['fx-p-ana', 'fx-p-marco', 'fx-p-sofia', 'fx-p-james']), [{ profile_id: 'fx-p-sofia', link_sent_at: null }]);
}

/** What the ev-c-* cases need from this file's builders (their data is in eventCancelFixture.ts). */
const cancelCtx = (userId: string | undefined): CancelCtx => ({ BF, WS, FRIDAYS, userId, homeRow, workspaceOf, rows: { sun: SUN, xmas: XMAS, past: PAST } });

/** What the ev-o-* cases need from this file's builders (their data is in eventOrgFixture.ts). */
const orgCtx = (userId: string | undefined): OrgCtx => ({ BF, WS, FRIDAYS, userId, workspaceOf });

/** What the ev-v-* cases need from this file's builders (their data is in eventAboutFixture.ts). */
const aboutCtx: AboutCtx = { BF, FRIDAYS, workspaceOf };

/** What the ev-s-* cases need from this file's builders (their data is in eventSessionFixture.ts). */
const sessionCtx: SessionCtx = { BF, FRIDAYS, workspaceOf };

/** What the ev-d-* cases need from this file's builders (their data is in eventDatesFixture.ts). */
const datesCtx = (userId: string | undefined): DatesCtx => ({
  BF, WS, FRIDAYS, RULE, homeRow, workspaceOf, rows: { sun: SUN, xmas: XMAS, past: PAST },
  seedNight: (qc, sid, i) => seedNight(qc, sid, i, userId),
});

function clientOf(c: EventFixtureCase, userId: string | undefined) {
  const qc = eventsFixtureClient(rowsOf(c) as never, userId);
  const bfWs = parsed(BF, 'Bachata Fridays', 'recurring', FRIDAYS, 'live');
  // ev-lastnight: the run ends on Fri 18 Dec (until_date), so the page says "Last night".
  if (c === 'ev-lastnight') (bfWs.series as { recurrence_rule?: unknown }).recurrence_rule = { ...RULE, end: { kind: 'until_date', date: '2026-12-18' } };
  qc.setQueryData(eventWorkspaceQueryKey(BF), bfWs);
  qc.setQueryData(eventWorkspaceQueryKey(WS), parsed(WS, 'Winter social', 'one_off', ['2026-12-19'], 'live'));
  // The night card's read of each date (the date's own detail), so the page never fetches.
  for (const [sid, ds] of [[BF, FRIDAYS], [WS, ['2026-12-19']]] as const) {
    ds.forEach((d, i) => qc.setQueryData(dateDetailQueryKey(`${sid}-${i}`), {
      occurrenceId: `${sid}-${i}`, date: d, version: 1, cancelled: false, cancellationReason: null, start: '20:00', end: '02:00', venueOverride: null, descriptionOverride: null,
      coverImageOverride: null, ticketUrlOverride: null, titleOverride: null, galleryOverride: null, passesOverride: null, venueId: null, ticketUrl: null, coverImageUrl: null, sessionCount: 0, noDoor: false,
    }));
  }
  for (let i = 0; i < FRIDAYS.length; i++) qc.setQueryData(['class-invites', `${BF}-${i}`], [invitesOf('fx-it-beg', 'Marco', 'open', 1), invitesOf('fx-it-imp', 'James', 'expired', 2)]);
  // The organiser page name (the Organisers row reads ['org-organiser-pages', ...organiser_ids]).
  qc.setQueryData(['org-organiser-pages', ORG], [{ id: ORG, name: 'Latin Nights London', avatarUrl: null }]);
  seedNight(qc, BF, 4, userId);
  seedNight(qc, WS, 0, userId);
  if (isDateCase(c)) seedDates(qc, c, datesCtx(userId));
  qc.setQueryData(['cancellation-reasons'], [{ key: 'x', label: 'Venue not available' }, { key: 'n', label: 'No reason' }]);
  // 12 tickets sold on the one type (the Sold / cancel-all / remove-blocked frames).
  // The cache holds parsed TicketType rows (parseTypeRow: pricePence, seriesId ...), not raw table rows: a raw seed read as pricePence undefined, "Online ticket £NaN".
  for (const sid of [BF, WS]) qc.setQueryData(ticketKeys.types(ORG, sid), [parseTypeRow({ id: `${sid}-t1`, event_series_id: sid, name: 'Ticket', status: 'on_sale', price_pence: 800, capacity: 100, ...(sid === BF ? { occurrence_id: `${BF}-4` } : {}) })]);
  qc.setQueryData([...ticketKeys.summary(ORG), 'money'], { ok: true, types: [BF, WS].map((sid) => ({ id: `${sid}-t1`, ticketsSold: 12, reserved: 0 })) });
  // Last: the ev-c cases replace the base reasons list and sold count.
  if (isCancelCase(c)) seedCancel(qc, c, cancelCtx(userId));
  if (isOrgCase(c)) seedOrg(qc, c, orgCtx(userId));
  if (isSessionCase(c)) seedSession(qc, c, sessionCtx);
  if (isInviteCase(c)) seedInvite(qc, c, sessionCtx);
  if (isAboutCase(c)) seedAbout(qc, c, aboutCtx);
  if (isFlyerCase(c)) seedFlyer(qc, c, aboutCtx);
  if (isVenueCase(c)) seedVenue(qc, c, aboutCtx);
  return qc;
}

/** supabase.rpc answers locally while the page is mounted: a command succeeds, ev-remove-sold's remove is refused, every read stays pending.
 *  Installed during render (useMemo), not in an effect: a child's effects run before its parent's, so an effect-installed stub let the children's first reads reach the real client. */
function useStubbedRpc(c: EventFixtureCase | null, qc: QueryClient | null, userId: string | undefined) {
  const client = supabase as unknown as { rpc: (...a: unknown[]) => unknown; __fxReal?: (...a: unknown[]) => unknown };
  useMemo(() => {
    if (!c) return;
    const real = client.__fxReal ?? client.rpc;
    client.__fxReal = real;
    const state: DatesRpcState = { written: false };
    const cstate: CancelRpcState = newCancelState();
    const ostate: OrgRpcState = newOrgState();
    const sstate: SessionRpcState = newSessionState();
    const istate: InviteRpcState = newInviteState();
    client.rpc = (fn: unknown, args: unknown) => {
      if (fn === 'organiser_home_v1') return Promise.resolve({ data: { today: '2026-12-11', organisers: [{ id: ORG, name: 'Latin Nights', slug: null, avatar_url: null, city_id: 'c1', lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [] }] }, error: null });
      if (fn === 'organiser_night_reminder_get_v1') return new Promise(() => undefined);
      if (qc && isDateCase(c)) {
        const own = datesRpc(c, String(fn), state, qc, datesCtx(userId));
        if (own) return Promise.resolve(own);
      }
      if (qc && isCancelCase(c)) {
        const own = cancelRpc(c, String(fn), args, cstate, qc, cancelCtx(userId));
        if (own) return Promise.resolve(own);
      }
      if (qc && isOrgCase(c)) {
        const own = orgRpc(c, String(fn), args, ostate, qc, orgCtx(userId));
        if (own) return Promise.resolve(own);
      }
      if (qc && isSessionCase(c)) {
        const own = sessionRpc(c, String(fn), args, sstate, qc, sessionCtx);
        if (own) return Promise.resolve(own);
      }
      if (qc && isInviteCase(c)) {
        const own = inviteRpc(c, String(fn), args, istate, qc);
        if (own) return Promise.resolve(own);
      }
      if (qc && isAboutCase(c)) {
        const own = aboutRpc(String(fn), args, qc, aboutCtx);
        if (own) return Promise.resolve(own);
      }
      if (isVenueCase(c)) {
        const own = venueRpc(String(fn), args, qc, aboutCtx);
        if (own) return Promise.resolve(own);
      }
      if (fn === 'series_command_p5' || fn === 'occurrence_command_p5') {
        const kind = String((args as { p_envelope?: { command?: { kind?: string } } })?.p_envelope?.command?.kind ?? '');
        if (c === 'ev-remove-sold' && kind === 'series.remove') return Promise.resolve({ data: null, error: { message: 'series_has_sales tickets 2026-12-18', code: 'P0001' } });
        return Promise.resolve({ data: { ok: true, new_version: 8 }, error: null });
      }
      return new Promise(() => undefined);
    };
    // supabase.functions is a getter that builds a new client on every read, so the stub is an own property (removed again below).
    if (isAboutCase(c)) Object.defineProperty(client, 'functions', { configurable: true, get: () => ({ invoke: (name: string) => aboutFunction(c, name) }) });
    if (isVenueCase(c)) Object.defineProperty(client, 'functions', { configurable: true, get: () => ({ invoke: (name: string, opts: unknown) => venueFunction(name, opts) }) });
    // Every case: a picture picked on the page is never uploaded to the real bucket. Same own-property trick as functions (storage is a getter too).
    const fx = client as { __fxStorage?: PropertyDescriptor | null };
    if (!('__fxStorage' in fx)) fx.__fxStorage = Object.getOwnPropertyDescriptor(client, 'storage') ?? null;
    Object.defineProperty(client, 'storage', { configurable: true, get: () => ({ from: () => ({
      upload: (path: string) => Promise.resolve({ data: { path }, error: null }),
      getPublicUrl: (path: string) => ({ data: { publicUrl: `https://example.invalid/${path}` } }),
    }) }) });
  }, [c, client, qc, userId]);
  useEffect(() => () => {
    if (client.__fxReal) { client.rpc = client.__fxReal; delete client.__fxReal; }
    if (Object.prototype.hasOwnProperty.call(client, 'functions')) delete (client as { functions?: unknown }).functions;
    const fx = client as { __fxStorage?: PropertyDescriptor | null };
    if ('__fxStorage' in fx) {
      delete (client as { storage?: unknown }).storage;
      if (fx.__fxStorage) Object.defineProperty(client, 'storage', fx.__fxStorage);
      delete fx.__fxStorage;
    }
  }, [client]);
}

/* "now" is pinned to the frames' day while the page is mounted (the event page reads londonTodayKey(), not the home read): useFixedClock in ./clock. */

/** A date tile links to /events/:id/night/:occ; the real app redirects it to the event page with ?night= (ToEditor). */
function NightRedirect() {
  const { seriesId = '', occurrenceId = '' } = useParams();
  return <Navigate to={`${P3_PATHS.event(seriesId)}?night=${encodeURIComponent(occurrenceId)}`} replace />;
}

function MyEvents(): ReactNode {
  const c = useEventChoice();
  const redirect = useNoPageRedirect();
  return <R4EventsMatch c={c} redirect={redirect} confirmation={null} />;
}

export default function EventFixture({ go }: { go: 'details' | 'edit' | 'all' | 'adddate' | 'new' }) {
  const [params] = useSearchParams();
  const userId = useAuth().user?.id;
  const raw = params.get('case') ?? 'ev-v-venue-findby';
  const name = raw && (EVENT_FIXTURE_CASES as readonly string[]).includes(raw) ? (raw as EventFixtureCase) : null;
  useFixedClock(name ? clockOf(name) : null);
  const qc = useMemo(() => (name ? clientOf(name, userId) : null), [name, userId]);
  useStubbedRpc(name, qc, userId);
  useEffect(() => (name && isVenueCase(name) ? installVenueStubs() : undefined), [name]);
  if (!name || !qc) return <p data-testid="event-fixture-unknown">Unknown case. Use ?case={EVENT_FIXTURE_CASES.join(' | ')}</p>;
  const own = isDateCase(name) ? datesStart(name, { BF, WS }) : isCancelCase(name) ? cancelStart(name, { BF, WS }) : isOrgCase(name) ? orgStart(name, { BF, WS }) : isSessionCase(name) ? sessionStart(name, { BF }) : isInviteCase(name) ? BF : isAboutCase(name) ? aboutStart(name, { BF }) : isFlyerCase(name) ? flyerStart(name, { BF }) : isVenueCase(name) ? venueStart(name, { BF }) : null;
  const start = name && go === 'new' ? `${P3_PATHS.createStep('form', 'weekly', ORG)}&step=2` : name && go === 'adddate' ? P3_PATHS.event(BF) : name ? `${P3_PATHS.event(BF)}/${go}` : own ? `${P3_PATHS.event(own.split('?')[0])}${own.includes('?') ? `?${own.split('?')[1]}` : ''}` : (PAGE_CASES[name] ?? P3_PATHS.events);
  return (
    // Own router (a router cannot sit inside a router): the outer location and route contexts are cleared for this subtree.
    <UNSAFE_LocationContext.Provider value={null as never}>
      <UNSAFE_RouteContext.Provider value={{ outlet: null, matches: [], isDataRoute: false }}>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={[{ pathname: start.split('?')[0], search: start.includes('?') ? `?${start.split('?')[1]}` : '', state: stateOf(name) }]}>
            <Routes>
              <Route element={<R4Shell />}>
                <Route path={P3_PATHS.create} element={<CreateFlow />} />
                <Route path={`${P3_PATHS.events}/:seriesId/details`} element={<DetailsScreen />} />
                <Route path={`${P3_PATHS.events}/:seriesId/edit`} element={<R4EditNight />} />
                <Route path={`${P3_PATHS.events}/:seriesId/all`} element={<EventPage />} />
                <Route path={`${P3_PATHS.events}/:seriesId/night/:occurrenceId`} element={<NightRedirect />} />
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
