// Prototype only: batch 2 (Tickets and door). The real organiser routes, with made-up answers on the fake client.
import { useEffect, useMemo, useState } from 'react';
import { useFixedClock } from './clock';
import { MemoryRouter, Route, Routes, UNSAFE_LocationContext, UNSAFE_RouteContext } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import P3Routes from '@/modules/organiser/p3/shell/P3Routes';
import { eventsFixtureClient } from '@/modules/organiser/p3/r4/__fixtures__/eventsFixture';
import { parseEventWorkspace } from '@/modules/organiser/events/eventModel';
import { occurrenceProgrammeQueryKey, organiserHomeQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { parseProgramme } from '@/modules/organiser/shared/programmeModel';
import { eventWorkspaceQueryKey }from '@/modules/organiser/shared/runCommands';

export const BATCH2 = [
  { k: 'price', label: 'Price', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf' },
  { k: 'tickets', label: 'Tickets tab', path: '/account/p3/tickets' },
  { k: 'shtickets', label: 'Event tickets', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/tickets' },
  { k: 'door', label: 'Door', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/door' },
  { k: 'whoin', label: 'Who is in', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/in' },
  { k: 'compare', label: 'Compare', path: '/account/p3/compare' },
  { k: 'edit', label: 'Edit night', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/night/00000000-0000-4000-8000-0000000000bf-4' },
  { k: 'all', label: 'One date', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/night/00000000-0000-4000-8000-0000000000bf-5' },
  { k: 'every', label: 'Weekly', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf' },
  { k: 'oneoff', label: 'One-off', path: '/account/p3/events/00000000-0000-4000-8000-0000000000c1' },
  { k: 'course', label: 'Course', path: '/account/p3/events/00000000-0000-4000-8000-0000000000c2' },
  { k: 'festival', label: 'Festival', path: '/account/p3/events/00000000-0000-4000-8000-0000000000c3' },
  { k: 'settings', label: 'Settings', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/all' },
  { k: 'dates', label: 'All dates', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/dates' },
  { k: 'namedet', label: 'Name+details', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/details' },
  { k: 'prices', label: 'Prices', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/prices' },
  { k: 'history', label: 'History', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/history' },
  { k: 'organisers', label: 'Organisers', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/organisers' },
  { k: 'raffle', label: 'Raffle', path: '/account/p3/events/00000000-0000-4000-8000-0000000000bf/raffle' },
  // batch 4: Home, New event, You, page and team
  { k: 'home', label: 'Home', path: '/account/p3' },
  { k: 'events', label: 'My events', path: '/account/p3/events' },
  { k: 'create', label: 'New event', path: '/account/p3/create' },
  { k: 'new', label: 'Name and date', path: '/account/p3/create?at=form&kind=weekly&o=fx-org&step=2' },
  { k: 'you', label: 'You', path: '/account/p3/you' },
  { k: 'page', label: 'Organiser page', path: '/account/p3/you/page' },
  { k: 'team', label: 'Team', path: '/account/p3/you/team' },
  { k: 'teamadd', label: 'Add someone', path: '/account/p3/you/team/add' },
  { k: 'doorinvite', label: 'Door invite', path: '/account/p3/you/team/door-invite' },
  { k: 'handover', label: 'Hand over', path: '/account/p3/you/handover' },
  { k: 'account', label: 'Account', path: '/account/p3/you/account' },
  { k: 'help', label: 'Help', path: '/account/p3/you/help' },
  { k: 'getpaid', label: 'Get paid', path: '/account/p3/you/get-paid' },
  { k: 'switch', label: 'Switch page', path: '/account/p3/you/switch' },
  { k: 'addpage', label: 'Add a page', path: '/account/p3/you/add' },
  // Add a page, two more faces of the same screen (owner click 2026-12-23): the found pages, and the first visit with no page yet.
  { k: 'addfound', label: 'Add a page: found', path: '/account/p3/you/add' },
  { k: 'addfirst', label: 'Welcome: no page yet', path: '/account/p3/you/add' },
] as const;
export type Batch2Key = (typeof BATCH2)[number]['k'];

const BF = '00000000-0000-4000-8000-0000000000bf';
const ORG = 'fx-org';
const FRIDAYS = ['2026-12-11', '2026-12-18', '2026-12-25', '2027-01-01', '2027-01-08', '2027-01-15'];
const PAST = ['2026-11-13', '2026-11-20', '2026-12-04'];

const row = {
  id: BF, name: 'Bachata Fridays', slug: 'bachata-fridays', format: 'recurring', category: 'social', lifecycle_status: 'live', default_local_start_time: '20:00',
  default_cover_image_url: 'https://example.invalid/c.jpg', created_at: '2026-12-01T10:00:00Z', default_venue_name: 'The Studio', upcoming_count: FRIDAYS.length,
  cancelled_upcoming_count: 0, latest_decision: null,
  next_dates: FRIDAYS.map((d, i) => ({ occurrence_id: `${BF}-${i + PAST.length}`, occurrence_date: d, lifecycle_status: 'scheduled', materialised_start_utc: `${d}T20:00:00`, has_own_changes: false })),
};

const TYPES = [
  { id: 'fx-t1', name: 'Class and social', price_pence: 1200, sold: 34, capacity: 80 },
  { id: 'fx-t2', name: 'Social only', price_pence: 800, sold: 21, capacity: 60 },
  { id: 'fx-t3', name: 'Early bird, first fifty dancers through the door', price_pence: 900, sold: 50, capacity: 50 },
];

// Made-up sessions so the Weekly timeline shows its blocks.
const who = (id: string, name: string, type = 'teacher') => ({ profile_id: id, display_name: name, profile_type: type, role: type === 'dj' ? 'djing' : 'teaching', level: null });
const item = (id: string, type: string, title: string, start: string, end: string, people: unknown[]) => ({ item: { id, type, title, start_time: start, end_time: end, level_keys: type === 'class' ? [title.startsWith('Improvers') ? 'intermediate' : 'beginner'] : [] }, people });
const PROGRAM = [{ day: { id: 'fx-d' }, sections: [
  { section: { id: 'fx-sc', kind: 'classes' }, items: [item('fx-i1', 'class', 'Beginners class', '20:00', '21:00', [who('fx-p1', 'Ana'), who('fx-p2', 'Marco')]), item('fx-i2', 'class', 'Improvers class', '21:00', '22:00', [who('fx-p3', 'Sofia')])] },
  { section: { id: 'fx-sp', kind: 'party' }, items: [item('fx-i3', 'party', 'Social', '22:00', '02:00', [who('fx-p4', 'DJ Leo', 'dj')])] },
] }];

const table: Record<string, unknown> = {
  organiser_profiles: [{ id: 'fx-org', name: 'Bachata Fridays', slug: 'bachata-fridays', avatar_url: null, bio: 'A friendly Friday night: a class at 8, social until late.', instagram: 'bachatafridays', website: 'https://bachatafridays.example', socials: {}, city_id: null, lifecycle_status: 'live', organisation_category: null, founded_year: null }],
  organiser_stripe_accounts: { charges_enabled: true, payouts_enabled: true, details_submitted: true },
  ticket_types: TYPES.map((t) => ({ id: t.id, event_series_id: BF, occurrence_id: null, name: t.name, price_pence: t.price_pence, capacity: t.capacity, sales_open_at: null, sales_close_at: null, status: 'on_sale', manual_sold_out: false, kind: 'standard', valid_from: null, valid_to: null, created_at: '2026-11-01T10:00:00Z' })),
};

const rpc: Record<string, unknown> = {
  get_organiser_venue_options_v1: [{ id: 'fx-v1', name: 'The Vaults Bar', neighbourhood: 'Soho', city_name: 'London', address: '1 Dean Street', postcode: 'W1D 3RE' }],
  get_organiser_contact_settings_v1: { contact_phone: '+447700900123', contact_email: 'organiser@example.test', show_phone_publicly: true, show_email_publicly: false },
  organiser_team_people_v1: {
    people: [
      { user_id: 'fx-user', display_name: 'Alex Romero', role: 'owner', can_sign_in: true, on_public: true, is_you: true },
      { user_id: 'fx-u2', display_name: 'Christopher-James Okonkwo', role: 'manager', can_sign_in: true, on_public: false },
      { user_id: 'fx-u3', display_name: 'Dee', role: 'door', can_sign_in: true, on_public: false },
    ],
    pending_invites: [],
  },
  // Add someone: found dancers as organiser_team_search_people_v1 returns them (made up; the same two for any typed name),
  // and a made-up invite token as organiser_team_invite_link_v1 returns it.
  organiser_team_search_people_v1: [
    { profile_id: 'fx-pf7', display_name: 'Maria Santos', photo_url: null, city_name: 'London' },
    { profile_id: 'fx-pf8', display_name: 'Jonathan Alexander Whitmore-Castellanos', photo_url: null, city_name: 'Brighton and Hove' },
  ],
  organiser_team_invite_link_v1: { token: 'made-up-invite' },
  // Door invite: a made-up link as ticket_door_seat_invite_v1 returns it (the token must be 64 hex characters to pass parseMint).
  ticket_door_seat_invite_v1: { result: 'ok', token: 'a1b2c3d4'.repeat(8), expires_at: '2026-12-12T12:00:00Z' },
  // Recent team changes as organiser_team_recent_changes_v1 returns them (made up; shown when the "Recent changes" chip is open).
  organiser_team_recent_changes_v1: [
    { id: 'fx-c1', at: '2026-12-04T19:10:00Z', actor_name: 'Alex Romero', person_name: 'Dee', action: 'door_added', from_role: null, to_role: 'door', can_undo: true },
    { id: 'fx-c2', at: '2026-03-06T10:00:00Z', actor_name: 'Alex Romero', person_name: 'Christopher-James Okonkwo', action: 'added', from_role: null, to_role: 'manager', can_undo: false },
  ],
  // The seats (owner, manager, contributor) as organiser_team_v1 returns them. A door helper has no seat, so Dee is not in this read.
  organiser_team_v1: {
    organiser_id: ORG, my_role: 'owner',
    members: [
      { user_id: 'fx-user', member_role: 'owner', is_primary: true, joined_at: '2026-01-09T10:00:00Z', is_me: true, email: 'organiser@example.test', display_name: 'Alex Romero', photo_url: null, person_id: 'fx-pe1', added_by_display_name: null },
      { user_id: 'fx-u2', member_role: 'manager', is_primary: false, joined_at: '2026-03-06T10:00:00Z', is_me: false, email: 'cj@example.test', display_name: 'Christopher-James Okonkwo', photo_url: null, person_id: 'fx-pe2', added_by_display_name: null },
    ],
  },
  ticket_sales_summary_v2: {
    ok: true, money_visible: true,
    ticket_types: TYPES.map((t) => ({ id: t.id, event_series_id: BF, name: t.name, status: 'on_sale', price_pence: t.price_pence, capacity: t.capacity, reserved_count: t.sold, tickets_sold: t.sold, orders_paid: t.sold - 3, gross_pence: t.sold * t.price_pence, net_pence: t.sold * t.price_pence, booking_fees_pence: t.sold * 40, refunded_pence: 0, nights: [{ occurrence_id: `${BF}-0`, tickets_sold: Math.round(t.sold / 3) }] })),
  },
  ticket_types_manage_v1: { ok: true, ticket_types: TYPES.map((t) => ({ id: t.id, base_price_pence: t.price_pence, effective_price_pence: t.price_pence, has_orders: true, steps: [] })) },
  ticket_night_prices_v1: { ok: true, night_open: true, tickets: TYPES.map((t) => ({ ticket_type_id: t.id, name: t.name, usual_price_pence: t.price_pence, night_price_pence: null, can_change: true })) },
  ticket_door_list_v3: {
    result: 'ok', truncated: false, in_count: 2, total_count: 5,
    rows: [['Alexandra', 'Class and social'], ['Ben', 'Social only'], ['Christopher-James', 'Early bird, first fifty dancers through the door'], ['Dee', 'Social only'], ['Eli', 'Class and social']]
      .map(([first_name, ticket_type_name], i) => ({ ticket_id: `fx-tk-${i}`, first_name, quantity_in_order: i === 2 ? 4 : 1, ticket_type_name, checked_in_at: i < 2 ? '2026-12-11T20:10:00Z' : null })),
  },
  organiser_raffle_nights_v1: { ok: true, series_id: BF, can_edit: true, role: 'owner', series_raffle_enabled: false, nights: [...PAST.map((date, i) => ({ occurrence_id: `${BF}-p${i}`, date, chip: 'past', can_set: false })), ...FRIDAYS.map((date, i) => ({ occurrence_id: `${BF}-${i}`, date, chip: 'open', can_set: true }))] },
  ticket_sales_by_night_v1: { ok: true, nights: PAST.map((d, i) => ({ occurrence_id: `${BF}-p${i}`, occurrence_date: d, gross_pence: 42000 + i * 9000, booking_fees_pence: 1600, refunded_pence: 0, net_pence: 40400 + i * 9000, orders_paid: 30 + i * 4, tickets_sold: 38 + i * 6 })) },
  organiser_home_v1: { today: '2026-12-11', organisers: [{ id: ORG, name: 'Bachata Fridays', slug: 'bachata-fridays', avatar_url: null, city_id: null, lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [row] }] },
};

/** One table answer: every filter returns the same builder; awaiting it gives the rows, maybeSingle/single the first. */
const query = (data: unknown): unknown => {
  const q: Record<string, unknown> = {
    then: (r: (v: unknown) => void) => r({ data, error: null, count: Array.isArray(data) ? data.length : null }),
    maybeSingle: async () => ({ data: Array.isArray(data) ? (data[0] ?? null) : data, error: null }),
    single: async () => ({ data: Array.isArray(data) ? (data[0] ?? null) : data, error: null }),
  };
  return new Proxy(q, { get: (t, p: string) => (p in t ? t[p] : () => query(data)) });
};

const client = supabase as unknown as { rpc: unknown; from: unknown };
// Installed in an effect, after the event fixture's cleanup has put the fake client's own rpc back. Nothing is read before this returns true.
// Hand over frame only: the same team, but the Manager's email is not confirmed yet (email null, as organiser_team_v1
// returns it then), so the screen shows its "No one can take over yet" face. The face with a person is reached from Team > Hand over.
const TEAM = rpc.organiser_team_v1 as { members: Array<{ is_me: boolean }> };
const frameRpc: Partial<Record<Batch2Key, Record<string, unknown>>> = {
  handover: { organiser_team_v1: { ...TEAM, members: TEAM.members.map((m) => (m.is_me ? m : { ...m, email: null })) } },
  // Switch page: the person also dances (a link chip) and ticked DJ at sign-up (a greyed "Coming soon" chip), so the
  // "Your other pages" face is in the shot. Without these two answers the screen shows only the page and "Add a page".
  switch: {
    my_roles_v1: [{ role: 'organiser', active: true, complete: true }, { role: 'dancer', active: true, complete: true }],
    my_role_intent_v1: { roles: ['dj'], declined: [] },
  },
  // Add a page, found face: what the database says about each found page (organiser_claim_hints_v1), one of each kind the
  // screen can show, and one request this person already sent (list_organiser_access_requests_v1, scope 'mine').
  addfound: {
    organiser_claim_hints_v1: [
      { organiser_id: ORG, hint: 'yours' },
      { organiser_id: 'fx-o2', hint: 'email_matches' },
      { organiser_id: 'fx-o3', hint: 'managed' },
      { organiser_id: 'fx-o4', hint: 'no_email' },
      { organiser_id: 'fx-o5', hint: 'email_differs' },
    ],
    list_organiser_access_requests_v1: [
      { request_id: 'fx-rq1', organiser_id: 'fx-o5', organiser_name: 'Bachata Underground', status: 'open', created_at: '2026-12-08T18:30:00Z', resolved_at: null, decision_note: null },
    ],
  },
  // Welcome, the first visit: organiser_home_v1 as it answers a login with no page yet.
  addfirst: { organiser_home_v1: { today: '2026-12-11', organisers: [] } },
};

// Add a page, found face: the pages the search finds for "Bachata" (made up; the fake client returns the same rows for any
// typed name), in name order as the real read sorts them. The person's own page comes first with its full row.
const found = (id: string, name: string) => ({ id, name, slug: id, avatar_url: null, city_id: null });
const frameTable: Partial<Record<Batch2Key, Record<string, unknown>>> = {
  addfound: {
    organiser_profiles: [
      ...(table.organiser_profiles as unknown[]),
      found('fx-o2', 'Bachata Loft'),
      found('fx-o3', 'Bachata Sensual Wednesdays at The Vaults Bar'),
      found('fx-o4', 'Bachata Sundays Brighton'),
      found('fx-o5', 'Bachata Underground'),
    ],
  },
};

function useMadeUpData(go: Batch2Key) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    client.rpc = (fn: string, args?: { p_nights?: unknown[] }) => Promise.resolve({
      // Live asks a list of nights in one call: one answer per night asked.
      data: fn === 'ticket_door_counts_batch_v1' ? (args?.p_nights ?? []).map(() => ({ ok: true, data: rpc.ticket_door_list_v3 })) : (frameRpc[go]?.[fn] ?? rpc[fn] ?? null),
      error: null,
    });
    client.from = (name: string) => query(frameTable[go]?.[name] ?? table[name] ?? []);
    setReady(true);
  }, [go]);
  return ready;
}

/** Prototype only: types into a real box once it is on screen, so a frame can open on a face that needs typed words. The box is a controlled input, so the value goes in through the native setter and an 'input' event, as typing does. */
function useTyped(on: boolean, selector: string, text: string) {
  useEffect(() => {
    if (!on) return undefined;
    const id = window.setInterval(() => {
      const box = document.querySelector<HTMLInputElement>(selector);
      if (!box) return;
      window.clearInterval(id);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, text);
      box.dispatchEvent(new Event('input', { bubbles: true }));
    }, 50);
    return () => window.clearInterval(id);
  }, [on, selector, text]);
}

/** The frames' day is Fri 11 Dec 2026, 8:30pm, so the door is open. Home is at midday, before the door, so it shows its everyday face. */
const DOOR_TIME = '2026-12-11T20:30:00Z';
const HOME_TIME = '2026-12-11T12:00:00Z';

function Screen({ go }: { go: Batch2Key }) {
  const userId = useAuth().user?.id;
  useFixedClock(go === 'home' ? HOME_TIME : DOOR_TIME);
  const ready = useMadeUpData(go);
  useTyped(ready && go === 'addfound', '[data-testid=onboarding-search]', 'Bachata');
  const qc = useMemo(() => {
    const c = eventsFixtureClient([row] as never, userId);
    // A frame with its own home answer (the first visit: no page yet) starts from it, not from the fixture's one page.
    const ownHome = frameRpc[go]?.organiser_home_v1;
    if (ownHome) c.setQueryData(organiserHomeQueryKey(userId), ownHome);
    c.setQueryData(eventWorkspaceQueryKey(BF), parseEventWorkspace({
      series: { program: PROGRAM, series: { id: BF, version: 7, format: 'recurring', name: 'Bachata Fridays', slug: 'bachata-fridays', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [5], end: { kind: 'none' } }, default_local_start_time: '20:00', default_start_date: PAST[0], created_at: '2026-11-01T10:00:00Z', default_music_styles: ['Bachata'], default_venue_id: 'fx-v1', organiser_ids: [ORG], removed_dates: [] } },
      occurrences: [...PAST, ...FRIDAYS].map((d, i) => ({ id: `${BF}-${i}`, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: `${d}T20:00:00Z` })),
    }));
    // A course: the weekly data under its own id, six Fridays.
    const C2 = '00000000-0000-4000-8000-0000000000c2';
    c.setQueryData(eventWorkspaceQueryKey(C2), parseEventWorkspace({
      series: { program: PROGRAM, series: { id: C2, version: 1, format: 'course', name: 'Beginners Course', slug: C2, lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [5], end: { kind: 'none' } }, default_local_start_time: '20:00', default_start_date: FRIDAYS[0], created_at: '2026-11-01T10:00:00Z', default_music_styles: ['Bachata'], organiser_ids: [ORG], removed_dates: [] } },
      occurrences: FRIDAYS.map((d, i) => ({ id: `${C2}-${i}`, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: `${d}T20:00:00Z` })),
    }));
    for (const [id, format, name] of [['00000000-0000-4000-8000-0000000000c1', 'one_off', 'Summer Social'], ['00000000-0000-4000-8000-0000000000c3', 'festival', 'Winter Bachata Festival']]) {
      c.setQueryData(eventWorkspaceQueryKey(id), parseEventWorkspace({
        series: { program: PROGRAM, series: { id, version: 1, format, name, slug: id, lifecycle_status: 'live', recurrence_rule: null, default_local_start_time: '20:00', default_start_date: FRIDAYS[1], created_at: '2026-11-01T10:00:00Z', default_music_styles: ['Bachata'], organiser_ids: [ORG], removed_dates: [] } },
        occurrences: [{ id: `${id}-0`, occurrence_date: FRIDAYS[1], lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: `${FRIDAYS[1]}T20:00:00Z` }],
      }));
    }
    // The page reads each night's classes per date, not from the series: seed the night every event screen opens on.
    const all = PROGRAM[0].sections.flatMap((x) => x.items);
    for (const occ of [`${BF}-3`, `${BF}-4`, `${BF}-5`, `${C2}-0`, '00000000-0000-4000-8000-0000000000c1-0', '00000000-0000-4000-8000-0000000000c3-0']) {
      c.setQueryData(occurrenceProgrammeQueryKey(occ), parseProgramme({
        occurrence_id: occ, version: 1, editable: true,
        sessions: all.map((x) => ({ series_item_id: x.item.id, ...x.item })),
        session_people: all.map((x) => ({ series_item_id: x.item.id, people: x.people })),
      }));
    }
    return c;
  }, [userId, go]);
  const start = BATCH2.find((x) => x.k === go)!.path;
  if (!ready) return null;
  return (
    // Own router (a router cannot sit inside a router): the outer location and route contexts are cleared for this subtree.
    <UNSAFE_LocationContext.Provider value={null as never}>
      <UNSAFE_RouteContext.Provider value={{ outlet: null, matches: [], isDataRoute: false }}>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={[start]}>
            <Routes><Route path="/account/p3/*" element={<P3Routes />} /></Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </UNSAFE_RouteContext.Provider>
    </UNSAFE_LocationContext.Provider>
  );
}

export default function Batch2({ go }: { go: Batch2Key }) {
  return <AuthProvider><Screen go={go} /></AuthProvider>;
}
