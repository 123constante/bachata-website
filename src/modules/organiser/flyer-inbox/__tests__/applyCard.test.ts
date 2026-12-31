// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-explicit-any -- hand-made server answers */
import { createElement, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  rpc: vi.fn(), invoke: vi.fn(), download: vi.fn(), upload: vi.fn(), city: vi.fn(),
  admin: { isAdmin: true, isPending: false, isError: false, refetch: vi.fn() }, user: { id: 'u1' } as { id: string } | null,
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: h.rpc, functions: { invoke: h.invoke },
    from: (table: string) => { const q: any = { select: () => q, in: () => q, order: () => q, range: () => h.rpc(`table:${table}`, {}) }; return q; },
    storage: { from: () => ({ download: h.download, createSignedUrls: async (p: string[]) => ({ data: p.map((path) => ({ path, signedUrl: `https://signed/${path}` })), error: null }) }) },
  },
}));
vi.mock('../../events/media', () => ({ uploadEventPicture: h.upload }));
vi.mock('@/lib/city-canonical', async (real) => ({ ...(await real<object>()), resolveCanonicalCity: h.city }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => h.admin }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: unknown }) => (h.user ? children : 'SIGN IN') }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: unknown }) => children }));
vi.mock('../shareStore', () => ({ loadShares: async () => [], keepEncoded: vi.fn(), removeShare: vi.fn(), registerShareWorker: vi.fn() }));

import InboxPage from '../InboxPage';
import { linkedOrganiserIds } from '../../shared/selfServeApi';
import { fetchNights } from '../inboxApi';

const C1 = '11111111-1111-4111-8111-111111111111', C2 = '22222222-2222-4222-8222-222222222222';
const flyer = (e: object = {}) => ({ kind: 'one_off', title: 'Friday Fusion', venue_name: 'Sample Hall', start_time: '20:00', end_time: '23:30', dates: [{ date_start: '2027-01-08', year_printed: true }], ...e });
const mk = (id: string, o: any = {}, e: object = {}) => ({ id, status: 'ready', image_paths: [`u1/${id}.webp`], words: null, read: { events: [flyer(e)] }, picked: {}, version: 1, created_at: '2026-12-31T09:00:00Z', updated_at: '2026-12-31T09:00:00Z', ...o });
const date = (day: string, o: any = {}) => ({ occurrence_id: `o-${day}`, date: day, start: '19:00', end: '23:00', cancelled: false, venue_name: 'Sample Hall', city: 'London', own_cover_url: null, ...o });
const FRIDAY = { series_id: 's1', name: 'Friday Fusion', status: 'live', organisers: [], venue_name: 'Sample Hall', city: 'London', dates: [date('2027-01-08'), date('2027-01-15')] };
const OTHER = { ...FRIDAY, series_id: 's2', name: 'Sunday Social', dates: [date('2027-01-10')] };

/** A small copy of the server's rules: one card, one version, done answers a replay. */
let db: { life?: string; backOn?: string; seriesVersion?: number; keys?: Record<string, string>; counts: any; format?: string; gone?: boolean; nights: Record<string, { type?: string; people?: any[]; own?: any[] }>; persons: any[]; made: any[]; programmes: any[]; program?: any[]; rule?: string; cards: any[]; series: any[]; dateVersion: number; holders: any; writes: any[]; people: number };
let hook: ((fn: string, a: any) => any) | null;
const ok = (data: unknown) => ({ data, error: null });
async function server(fn: string, a: any): Promise<any> {
  const early = await hook?.(fn, a);
  if (early) return early;
  const card = db.cards.find((c) => c.id === (a?.p_card_id ?? a?.p_id));
  if (fn === 'flyer_inbox_list_v1') { const cards = db.cards.filter((c) => ['ready', 'failed', 'reading'].includes(c.status)); return ok({ ok: true, to_check: cards.length, cards }); }
  if (fn === 'flyer_inbox_match_v1') return ok({ ok: true, series: db.series });
  if (fn === 'flyer_inbox_save_v1') {
    if (!card) return ok({ ok: false, reason: 'not_found' });
    if (card.version !== a.p_expected_version) return ok({ ok: false, reason: 'stale_version', card: { ...card } });
    Object.assign(card, { picked: a.p_picked, status: a.p_status, version: card.version + 1 });
    return ok({ ok: true, card: { ...card } });
  }
  if (fn === 'flyer_inbox_apply_v1') {
    if (!card) return ok({ ok: false, reason: 'not_found' });
    if (card.status === 'done') return ok({ ok: true, replay: true, card: { ...card } });
    if (card.version !== a.p_expected_version) return ok({ ok: false, reason: 'stale_version', card: { ...card } });
    const first = a.p_items[0]?.envelope;
    if (first?.command.kind === 'series.set_lifecycle') {
      if (first.expected_version !== (db.seriesVersion ?? 7)) return { data: null, error: { code: 'P0001', message: 'version_conflict: expected 7' } };
      db.life = first.command.payload.to; db.backOn = first.command.payload.back_on;
    }
    if (first?.target_id.startsWith('o-') && first.expected_version !== db.dateVersion) return { data: null, error: { code: 'P0001', message: `version_conflict: expected ${first.expected_version}, got ${db.dateVersion}` } };
    if (a.p_programmes.some((p: any) => p.expected_version !== db.dateVersion)) return ok({ ok: false, reason: 'stale_programme', dates: [], card: { ...card } });
    db.programmes.push(a.p_programmes);
    db.writes.push(a.p_items);
    Object.assign(card, { status: 'done', version: card.version + 1 });
    return ok({ ok: true, replay: false, card: { ...card }, results: [] });
  }
  if (fn === 'organiser_occurrence_programmes_batch_v1') {
    return ok(a.p_occurrence_ids.map((id: string) => {
      const n = db.nights[id] ?? {};
      return { ok: true, data: { occurrence_id: id, version: db.dateVersion, editable: true, sessions: [{ series_item_id: 'i', type: n.type ?? 'party', title: 'P', start_time: '19:00', end_time: '23:00', ends_next_day: false, level_keys: [], removed: false }], session_people: [{ series_item_id: 'i', people: [...(n.people ?? []), ...(n.own ?? [])] }] } };
    }));
  }
  if (fn === 'table:event_occurrence_session_override_p5') return ok(Object.entries(db.nights).map(([id, n]) => ({ occurrence_id: id, program_item_id: 'i', people_added: n.own ?? [] })));
  if (fn === 'table:event_occurrence_added_session_p5') return ok([]);
  if (fn === 'organiser_search_people_v1') return ok(db.persons.filter((p) => p.roles.includes(a.p_role) && p.display_name.toLowerCase().includes(a.p_query.toLowerCase())));
  if (fn === 'admin_add_named_person_v1') {
    if (db.made.some((p) => p.id === a.p_request_id)) return ok({ status: 'added', profile_id: a.p_request_id, name: a.p_name });
    const same = db.persons.filter((p) => p.display_name.toLowerCase() === a.p_name.toLowerCase());
    if (same.length && !a.p_confirm_same_name) return ok({ status: 'same_name', matches: same.map((p) => ({ profile_id: p.id, name: p.display_name })) });
    db.made.push({ id: a.p_request_id, name: a.p_name, role: a.p_role });
    return ok({ status: 'added', profile_id: a.p_request_id, name: a.p_name });
  }
  if (fn === 'admin_event_workspace_p5') {
    const s = db.series.find((x) => x.series_id === a.p_series_id);
    return ok({ series: { series: { id: a.p_series_id, name: s?.name, slug: 'x', format: db.format ?? 'recurring', lifecycle_status: db.life ?? 'live', back_on: db.backOn ?? null, version: db.seriesVersion ?? 7, recurrence_rule: { mode: db.rule ?? 'weekly' }, default_venue_id: 'v1', default_description: 'Old words' },
      program: [{ day: { id: 'd' }, sections: [{ section: { id: 'x', kind: 'party' }, items: [{ item: { id: 'i', type: 'party', title: 'P', start_time: '19:00:00', end_time: '23:00:00' }, people: [] }] }] }] }, occurrences: (s?.dates ?? []).map((d: any) => ({ id: d.occurrence_id, occurrence_date: d.date, lifecycle_status: d.cancelled ? 'cancelled' : 'scheduled', version: 1, materialised_start_utc: `${d.date}T${d.start}:00Z` })) });
  }
  if (fn === 'owner_add_date_v1') {
    const { target_id, idempotency_key: key, expected_version, command } = a.p_envelope, day = command.payload.date;
    const s = db.series.find((x) => x.series_id === target_id), no = (message: string) => ({ data: null, error: { code: 'P0001', message } });
    db.keys ??= {};
    if (db.keys[key]) return ok({ ok: true, occurrence_id: db.keys[key], idempotent_replay: true });
    const there = s.dates.find((d: any) => d.date === day);
    if (there) return no(`date_taken: 44444444-4444-4444-8444-444444444444 ${there.cancelled ? 'cancelled' : 'scheduled'}`);
    if (expected_version !== (db.seriesVersion ?? 7)) return no(`version_conflict: expected ${expected_version}`);
    db.keys[key] = `o-${day}`; db.seriesVersion = expected_version + 1;
    db.series = db.series.map((x) => (x === s ? { ...s, dates: [...s.dates, date(day, { own_cover_url: a.p_date_commands[0].payload.cover_image_url })] } : x));
    return ok({ ok: true, occurrence_id: `o-${day}`, new_version: db.seriesVersion, idempotent_replay: false });
  }
  if (fn === 'event_view_batch_p5' || fn === 'event_view_p5') {
    const view = (id: string) => ({ event: { venue_id: 'v1' }, occurrence: { id, date: id.slice(2), version: db.dateVersion, lifecycle_status: db.gone ? 'cancelled' : 'scheduled' }, schedule: { local_start_time: '19:00', local_end_time: '23:00' }, program: db.program });
    if (fn === 'event_view_p5') return ok(view(a.p_target.occurrence_id));
    return { data: null, error: { code: 'P0001', message: 'viewer_role_mismatch' } };
  }
  if (fn === 'get_organiser_venue_options_v1') return ok([{ id: 'v1', name: 'Sample Hall', city_name: 'London' }, { id: 'v2', name: 'Dance Loft', city_name: 'London' }]);
  if (fn === 'flyer_inbox_date_people_v1') return ok({ ...db.counts });
  if (fn === 'organiser_venue_change_check_v1') { db.people += 1; return ok({ ok: true, holders: 0, guest_list: 0, holders_all: 0, own_venue_dates: 0, ...db.holders }); }
  return ok(null);
}
let where = '', go: (n: number) => void = () => undefined;
function Spy() { const l = useLocation(); const n = useNavigate(); useEffect(() => { where = l.search; go = (x) => n(x); }); return null; }
const show = (at = `?card=${C1}`) => render(createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retryDelay: 0, staleTime: 60_000 } } }) },
  createElement(MemoryRouter, { initialEntries: [`/account/flyer-inbox${at}`] }, createElement(Spy), createElement(InboxPage))));
const signal = (yes: boolean) => Object.defineProperty(navigator, 'onLine', { configurable: true, value: yes });
const btn = (name: RegExp | string) => screen.findByRole('button', { name });
const tap = async (name: RegExp | string) => { const b = await btn(name); await waitFor(() => expect((b as HTMLButtonElement).disabled).toBe(false)); fireEvent.click(b); };
const applies = () => h.rpc.mock.calls.filter(([fn]) => fn === 'flyer_inbox_apply_v1');
const text = (t: RegExp) => screen.findByText(t);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T12:00:00Z') });
  db = { counts: { sold: 0, cancel_emails: 0, move_emails: 0 }, nights: {}, persons: [], made: [], programmes: [], cards: [mk(C1), mk(C2, {}, { title: 'Sunday Social', dates: [{ date_start: '2027-01-10', year_printed: true }] })], series: [FRIDAY, OTHER], dateVersion: 3, holders: {}, writes: [], people: 0 };
  hook = null; signal(true); sessionStorage.clear(); h.user = { id: 'u1' }; h.admin.isAdmin = true; window.scrollTo = vi.fn() as never;
  h.rpc.mockImplementation(server);
  h.download.mockResolvedValue({ data: new Blob(['x'], { type: 'image/webp' }), error: null });
  h.upload.mockResolvedValue('https://pub/new.webp');
  h.city.mockResolvedValue({ cityId: 'city1' });
  h.invoke.mockResolvedValue({ data: { ok: true }, error: null });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.useRealTimers(); });

describe('opening', () => {
  it('a row opens its card, Back returns to the list, and Bin on a row never opens it', async () => {
    show('');
    await tap(/^(?!Bin).*Friday Fusion.*8 Jan/);
    expect(where).toBe(`?card=${C1}`);
    await text(/1 thing on the flyer differs/);
    act(() => go(-1));
    await tap(/Bin Friday Fusion/);
    await screen.findAllByText(/Binned\. Nothing on the calendar changed/);
    expect(where).toBe('');
  });
  it('signed out: the sign-in prompt, no calls, and the address stays', () => {
    h.user = null; show();
    expect(document.body.textContent).toContain('SIGN IN');
    expect(where).toBe(`?card=${C1}`);
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('not an admin: No access, no calls', async () => {
    h.admin.isAdmin = false; show();
    await text(/No access/);
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('a card that is not there, one with a broken address, and one with no read', async () => {
    show('?card=nope'); await text(/This flyer is not here/); cleanup();
    show('?card=33333333-3333-4333-8333-333333333333'); await text(/This flyer is not here/); cleanup();
    db.cards[0].read = null; show(); await tap(/Try reading it again/);
    await waitFor(() => expect(h.invoke).toHaveBeenCalledWith('flyer-inbox-read', { body: { card_id: C1, today: '2026-12-31' } }));
    expect(screen.queryByRole('button', { name: /^Save|^Use/ })).toBeNull();
  });
  it.each(['flyer_inbox_save_v1', 'flyer_inbox_match_v1', 'admin_event_workspace_p5', 'event_view_p5'])('%s fails: an error with Try again, which works', async (bad) => {
    hook = (fn) => (fn === bad ? { data: null, error: { code: '', message: 'Failed to fetch' } } : null);
    show();
    await text(/Could not load/);
    hook = null;
    await tap('Try again');
    await text(/1 thing on the flyer differs/);
  });
});

describe('saving', () => {
  it('two taps: one save, only the ticked row, then the next card', async () => {
    let free: () => void = () => undefined;
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' ? new Promise((r) => { free = () => r(null); }) : null);
    show();
    await tap(/^Time/);
    const save = await btn('Save 1 change to Fri 8 Jan');
    fireEvent.click(save); fireEvent.click(save);
    await waitFor(() => expect(applies()).toHaveLength(1));
    expect((await btn('Saving') as HTMLButtonElement).disabled).toBe(true);
    expect((await btn('Bin') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => free());
    await text(/Saved: 1 change on Friday Fusion/);
    expect(where).toBe(`?card=${C2}`);
    expect(db.writes).toHaveLength(1);
    expect(applies()[0][1]).toMatchObject({ p_card_id: C1, p_expected_version: 1, p_programmes: [], p_items: [{ envelope: { target_id: 'o-2027-01-08', expected_version: 3, command: { kind: 'occurrence.set_time', payload: { new_local_start: '20:00', new_local_end: '23:30' } } } }] });
    expect(h.upload).not.toHaveBeenCalled();
  });
  it('they left while it was saving: the late answer does not move them', async () => {
    let free: () => void = () => undefined;
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' ? new Promise((r) => { free = () => r(null); }) : null);
    show(''); await tap(/^(?!Bin).*Friday Fusion.*8 Jan/); await tap(/^Time/); await tap(/^Save 1/);
    await waitFor(() => expect(applies()).toHaveLength(1));
    act(() => go(-1));
    await act(async () => free());
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(where).toBe('');
  });
  it('already saved on another phone: said, no second write', async () => {
    show(); await tap(/^Time/);
    Object.assign(db.cards[0], { status: 'done', version: 5 });
    await tap(/^Save 1/);
    await text(/already saved, so nothing was written again/);
    expect(db.writes).toHaveLength(0);
  });
  it('the answer was lost after it saved: saving again is a replay', async () => {
    hook = async (fn, a) => { if (fn !== 'flyer_inbox_apply_v1') return null; hook = null; await server(fn, a); return { data: null, error: { code: '', message: 'Failed to fetch' } }; };
    show(); await tap(/^Time/); await tap(/^Save 1/);
    await text(/No signal, so this is not saved yet/);
    await tap(/^Save 1/);
    await text(/already saved/);
    expect(db.writes).toHaveLength(1);
  });
  it('a done card says it is saved, also after a reload', async () => {
    db.cards[0].status = 'done'; show();
    await text(/This flyer is saved/);
    expect(screen.queryByRole('button', { name: /Save/ })).toBeNull();
  });
  it('the event changed since: nothing saved, the tick stays, the next save sends the new version', async () => {
    show(); await tap(/^Time/);
    db.dateVersion = 4;
    await tap(/^Save 1/);
    await text(/The event changed since you opened this/);
    expect(db.writes).toHaveLength(0);
    expect((await btn(/^Time/)).getAttribute('aria-pressed')).toBe('true');
    await tap(/^Save 1/);
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(db.writes[0][0].envelope.expected_version).toBe(4);
  });
  it('the card changed on another phone: said, then it saves', async () => {
    show(); await tap(/^Time/);
    db.cards[0].version = 8;
    await tap(/^Save 1/); await text(/changed on another phone/);
    await tap(/^Save 1/);
    await waitFor(() => expect(db.writes).toHaveLength(1));
  });
  it.each<[string, any, RegExp]>([
    ['tickets are sold', { data: { ok: false, reason: 'paid_tickets', dates: [{ date: '2027-01-08' }] }, error: null }, /Tickets are sold for Fri 8 Jan/],
    ['the event is gone', { data: null, error: { code: 'P0001', message: 'not_found: occurrence x does not exist' } }, /no longer there/],
    ['an unknown refusal', { data: { ok: false, reason: 'bad_items' }, error: null }, /could not be saved/],
    ['not ready', { data: { ok: false, reason: 'not_ready' }, error: null }, /no longer waiting/],
    ['closed while saving', { data: null, error: { code: 'P0001', message: 'stale_version: the card changed while it was being applied' } }, /changed on another phone/],
  ])('%s', async (_n, answer, words) => {
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' ? answer : null);
    show(); await tap(/^Time/); await tap(/^Save 1/);
    await text(words);
    expect(db.writes).toHaveLength(0);
    expect(where).toBe(`?card=${C1}`);
  });
});

describe('a date with a class and a party', () => {
  beforeEach(() => { db.program = [{ start_time: '19:00:00', end_time: '20:00:00' }, { start_time: '20:00:00', end_time: '23:00:00' }]; });
  it('a new start and end: only the start is sent, and the card says where the end is changed', async () => {
    show(); const row = await btn(/^Time/);
    expect(row.textContent).toContain('All sessions on this date move by the same amount.');
    expect(row.textContent).not.toContain('23:30');
    await text(/The flyer.s end time is not set here\. Change the end time on the event page\./);
    expect(screen.getByRole('link', { name: 'Open the event' }).getAttribute('href')).toBe('/account/p3/events/s1');
    await tap(/^Time/); await tap(/^Save 1/);
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(db.writes[0].map((i: any) => i.envelope.command)).toEqual([{ kind: 'occurrence.set_time', payload: { new_local_start: '20:00', new_local_end: null } }]);
  });
  it('only the end differs: it cannot be ticked, also after a reload, and nothing can be saved', async () => {
    db.cards = [mk(C1, {}, { start_time: '19:00' })];
    for (let i = 0; i < 2; i += 1) {
      show();
      const row = await screen.findByTestId('row-blocked');
      expect(row.textContent).toContain('7pm to 11pm');
      expect(row.textContent).toContain('Change the end time on the event page');
      expect(row.querySelector('a')?.getAttribute('href')).toBe('/account/p3/events/s1');
      expect(screen.queryByRole('button', { name: /^Time/ })).toBeNull();
      expect((await btn(/^Save/) as HTMLButtonElement).disabled).toBe(true);
      cleanup();
    }
    expect(applies()).toHaveLength(0);
  });
  it('a second session was added meanwhile: the old tick is not kept', async () => {
    db.program = undefined; db.cards = [mk(C1, {}, { start_time: '19:00' })];
    show(); await tap(/^Time/); cleanup();
    db.program = [{ start_time: '19:00:00' }, { start_time: '20:00:00' }];
    show(); await screen.findByTestId('row-blocked');
    await waitFor(() => expect(Object.values(sessionStorage).join()).not.toContain('"time":true'));
    cleanup(); db.program = undefined;
    show(); expect((await btn(/^Time/)).getAttribute('aria-pressed')).toBe('false');
  });
});

describe('while it saves, and after', () => {
  it('nothing can be ticked while it saves, so the save is what is on screen', async () => {
    let free: () => void = () => undefined;
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' ? new Promise((r) => { free = () => r({ data: null, error: { code: '', message: 'Failed to fetch' } }); }) : null);
    show(); await tap(/^Time/); await tap(/^Save 1/);
    await waitFor(() => expect(applies()).toHaveLength(1));
    const picture = await btn(/^Picture/);
    expect(picture.matches(':disabled')).toBe(true);
    await act(async () => free());
    await text(/Your ticks are kept/);
    expect((await btn(/^Time/)).getAttribute('aria-pressed')).toBe('true');
    expect((await btn(/^Picture/)).matches(':disabled')).toBe(false);
  });
  it('binned from the card, put back, opened again: the card, not the bin', async () => {
    db.cards = [mk(C1)];
    show(''); await tap(/^(?!Bin).*Friday Fusion.*8 Jan/); await tap('Bin');
    await tap(/Undo/); await tap(/^(?!Bin).*Friday Fusion.*8 Jan/);
    await text(/1 thing on the flyer differs/);
  });
  it('another phone picked another event: the ticks do not move over to it', async () => {
    db.series = [FRIDAY, { ...OTHER, dates: [date('2027-01-08')] }];
    show(); await tap(/^Time/);
    Object.assign(db.cards[0], { version: 4, picked: { series_id: 's2' } });
    await tap(/^Save 1/); await text(/changed on another phone/);
    await screen.findByRole('link', { name: 'Sunday Social' });
    expect((await btn(/^Time/)).getAttribute('aria-pressed')).toBe('false');
    expect((await btn(/^Save/) as HTMLButtonElement).disabled).toBe(true);
  });
  it('a price on the flyer is not shown and not sent', async () => {
    db.cards = [mk(C1, {}, { price: { amount: 47, text: 'Tickets 47 pounds' } })];
    show(); await tap(/^Time/);
    expect(document.body.textContent).not.toMatch(/47/);
    await tap(/^Save 1/); await waitFor(() => expect(db.writes).toHaveLength(1));
    // The random key of each command can hold any two digits.
    expect(JSON.stringify(db.writes, (k, v) => (k === 'idempotency_key' ? undefined : v))).not.toMatch(/47|pass|price/i);
  });
});

describe('the venue', () => {
  beforeEach(() => { db.cards = [mk(C1, {}, { venue_name: 'Dance Loft', start_time: null, end_time: null })]; });
  it('people have a place: said before saving, and the server is told they were seen', async () => {
    db.holders = { holders: 5, guest_list: 2 };
    show(); await tap(/^Venue/);
    await text(/5 people have a place on Fri 8 Jan/); await text(/They get an email/); await text(/2 names on the guest list/);
    expect(document.body.textContent).not.toMatch(/email nobody|no email/i);
    await tap(/^Save 1/);
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(db.writes[0][0].envelope.command).toEqual({ kind: 'occurrence.set_override', acknowledge_people: true, payload: { venue_id: 'v2', city_id: 'city1' } });
    await text(/People with a place get an email/);
  });
  it('someone booked meanwhile: not saved, the new number is shown', async () => {
    show(); const row = await btn(/^Venue/); fireEvent.click(row);
    await waitFor(() => expect(db.people).toBe(1));
    db.holders = { holders: 1 };
    await tap(/^Save 1/);
    await text(/Who has a place changed/); await text(/1 person has a place/);
    expect(db.writes).toHaveLength(0);
  });
  it('the check fails: Save waits, Check again', async () => {
    hook = (fn) => (fn === 'organiser_venue_change_check_v1' ? { data: null, error: { code: 'X', message: 'no' } } : null);
    show(); await tap(/^Venue/);
    await text(/could not check who has a place/);
    expect((await btn(/^Save 1/) as HTMLButtonElement).disabled).toBe(true);
    hook = null; await tap('Check again'); await tap(/^Save 1/);
    await waitFor(() => expect(db.writes).toHaveLength(1));
  });
});

describe('the picture', () => {
  beforeEach(() => { db.cards = [mk(C1, {}, { start_time: '19:00', end_time: '23:00' })]; });
  it.each<[string, object, boolean, RegExp?]>([
    ['nothing else on it', {}, true],
    ['a guest', { people: [{ name: 'Alex Example' }] }, false, /^1 thing on the flyer differs/], // a row of its own now
    ['a price', { price: { text: '12' } }, false],
    ['a date that is not on the calendar', { dates: [{ date_start: '2027-01-09', year_printed: true }] }, false],
    ['no date', { dates: [] }, false],
  ])('says everything matches only when it was all compared: %s', async (_n, e, all, says = /^The time, venue and name we could read match/) => {
    db.life = 'paused'; // a live event would be offered the missing date instead
    db.cards = [mk(C1, {}, { start_time: '19:00', end_time: '23:00', ...e })];
    show(); await text(all ? /^Everything on the flyer matches the calendar/ : says);
    expect(/Everything on the flyer matches/.test(document.body.textContent ?? '')).toBe(all);
  });
  it('another time on a date that is not on the calendar: it does not say the time matches, and the date picked then shows it', async () => {
    const other = { start_time: '21:00', end_time: null, dates: [{ date_start: '2027-01-09', year_printed: true }] };
    db.life = 'paused'; // a live event would be offered the missing date instead
    db.cards = [mk(C1, {}, other)];
    show(); await btn('Use for one date only');
    expect(document.body.textContent).not.toContain('match the calendar');
    await tap('Fri 15 Jan'); await tap('Only Fri 15 Jan'); await text(/1 thing on the flyer differs/);
    cleanup(); sessionStorage.clear(); db.cards = [mk(C1, { image_paths: [] }, other)];
    show(); await text(/^Not everything compared$/);
    expect(document.body.textContent).not.toContain('Nothing differs');
  });
  it('no picture and a guest: it does not say nothing differs', async () => {
    db.cards = [mk(C1, { image_paths: [] }, { start_time: '19:00', end_time: '23:00', people: [{ name: 'Alex Example' }] })];
    show(); await text(/^Something changed$/); // was "Not everything compared": the guest is a row of its own now
    expect(document.body.textContent).not.toContain('Nothing differs');
  });
  it.each([['four weeks apart', ['2027-01-08', '2027-02-05', '2027-03-05']], ['some a week apart', ['2027-01-08', '2027-01-15', '2027-02-05']]])('a monthly event never says a weekday or every week: %s', async (_n, days) => {
    db.rule = 'monthly'; db.series = [{ ...FRIDAY, dates: days.map((x) => date(x)) }];
    db.cards = [mk(C1, {}, { start_time: '19:00', end_time: '23:00', dates: [] })];
    show(); await tap('Use for every date'); await btn('Save for every date');
    await tap('Back'); await text(/Pick the date first, or use it for every date/);
    expect(document.body.textContent).not.toMatch(/every (Friday|week)|Fridays/);
  });
  it('a weekly event says its usual day and time under its name, and in the list to pick from', async () => {
    show(); await text(/^Everything on the flyer matches/); await text(/Fridays, 7pm/);
    await tap('Not this event?');
    expect((await btn(/^Friday Fusion/)).textContent).toContain('Sample Hall \u00b7 Fridays, 7pm');
  });
  it('one date; a save that fails after the upload does not upload again, also after a reload', async () => {
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' ? { data: null, error: { code: '', message: 'Failed to fetch' } } : null);
    show(); await text(/Only the picture is new/); await tap('Use for Fri 8 Jan only');
    await text(/No signal, so this is not saved yet/);
    cleanup(); hook = null; show();
    await tap('Use for Fri 8 Jan only');
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(h.upload).toHaveBeenCalledTimes(1);
    expect(db.writes[0][0].envelope.command).toEqual({ kind: 'occurrence.set_override', payload: { cover_image_url: 'https://pub/new.webp' } });
  });
  it('every Friday: dates with their own picture keep it unless ticked', async () => {
    db.series = [{ ...FRIDAY, dates: [date('2027-01-08', { own_cover_url: 'https://a' }), date('2027-01-15', { own_cover_url: 'https://b' })] }];
    show(); await tap('Use for every Friday');
    fireEvent.click(await screen.findByLabelText(/Replace the picture on Fri 15 Jan/));
    await tap('Save for every Friday');
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(db.writes[0].map((i: any) => [i.envelope.target_id, i.envelope.expected_version])).toEqual([['o-2027-01-15', 3], ['s1', 7]]);
  });
  it('the picture cannot be opened: said, nothing saved', async () => {
    h.download.mockResolvedValue({ data: null, error: { message: 'gone' } });
    show(); await tap('Use for Fri 8 Jan only');
    await text(/could not be opened, so nothing was saved/);
    expect(applies()).toHaveLength(0);
  });
  it('the link on screen expired: the save downloads the picture itself', async () => {
    show(); const [img] = await screen.findAllByAltText('Flyer: Friday Fusion'); fireEvent.error(img);
    await text(/The picture did not load/);
    await tap('Use for Fri 8 Jan only');
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(h.download).toHaveBeenCalledWith(`u1/${C1}.webp`);
  });
  it('the flyer date passed: pick a coming one first', async () => {
    db.cards = [mk(C1, {}, { start_time: '19:00', end_time: '23:00', dates: [{ date_start: '2026-12-25', year_printed: true }] })];
    show(); await text(/date on this flyer has passed/);
    expect((await btn('Use for one date only') as HTMLButtonElement).disabled).toBe(true);
    await tap('Fri 15 Jan'); await tap('Use for Fri 15 Jan only');
    await waitFor(() => expect(db.writes[0][0].envelope.target_id).toBe('o-2027-01-15'));
  });
});

describe('which event', () => {
  beforeEach(() => { db.cards = [mk(C1, {}, { title: 'Mystery', venue_name: 'Sample Hall' })]; });
  it('pick by search: kept on the card, "a new event" is offered, then checked against it', async () => {
    show(); await tap(/Another event|Search your events/);
    expect(document.body.textContent).toMatch(/It is a new event/);
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'sunday' } });
    expect(screen.queryByRole('button', { name: /Friday Fusion/ })).toBeNull();
    await tap(/Sunday Social/);
    await text(/Checked again against Sunday Social/);
    expect(db.cards[0].picked).toEqual({ series_id: 's2' });
    cleanup(); sessionStorage.clear(); show('');
    await text(/You picked the event/);
  });
  it('no signal: the pick and the ticks stay through a reload, and it saves once there is signal', async () => {
    show(); await screen.findByText(/nothing is picked/);
    signal(false);
    const down = (fn: string) => (fn.startsWith('flyer_inbox_save') || fn === 'flyer_inbox_apply_v1' ? { data: null, error: { code: '', message: 'Failed to fetch' } } : null);
    hook = down;
    await tap(/Friday Fusion/); await text(/kept on this phone/);
    await tap(/^Time/); await tap(/^Save 1/); await text(/Your ticks are kept/);
    signal(true); hook = null; cleanup(); show();
    expect((await btn(/^Time/)).getAttribute('aria-pressed')).toBe('true');
    await tap(/^Save 1/);
    await waitFor(() => expect(db.writes).toHaveLength(1));
  });
  it('several events on one flyer: one is picked first', async () => {
    db.cards = [mk(C1, { read: { events: [flyer(), flyer({ title: 'Sunday Social', dates: [{ date_start: '2027-01-10', year_printed: true }] })] } })];
    show(); await text(/Pick the one to save/);
    await tap('Friday Fusion, Fri 8 Jan'); await tap(/^Time/); await tap('Choose another event from this flyer');
    await tap('Sunday Social, Sun 10 Jan'); await tap(/^Time/); await tap('Save 1 change to Sun 10 Jan');
    await waitFor(() => expect(db.writes[0][0].envelope.target_id).toBe('o-2027-01-10'));
  });
});

const ALEX = { id: 'alex', display_name: 'Alex Example', dj_name: null, roles: ['djing'], city_name: 'London' };
const guestCard = (o: object = {}, extra: object = {}) => { db.cards = [mk(C1, { image_paths: [], ...extra }, { start_time: '19:00', end_time: '23:00', people: [{ name: 'Alex Example', role: 'DJ' }], ...o })]; };
const added = () => db.programmes.flat().map((p) => [p.occurrence_id, ...p.sessions.flatMap((s: any) => (s.people_add ?? []).map((x: any) => x.profile_id))]);
const dropped = () => db.programmes.flat().flatMap((p) => p.sessions.flatMap((s: any) => s.people_remove ?? []));
const own = (id: string, name: string) => ({ profile_id: id, display_name: name, role: 'djing' });
const pressed = async (name: RegExp) => (await btn(name)).getAttribute('aria-pressed');

/** The one-date guest row starts unticked: open the card and tick it. A kept tick is left alone. */
const openTicked = async () => { show(); if ((await pressed(/People and guest/)) === 'false') await tap(/People and guest/); };

describe('a guest on one date', () => {
  beforeEach(() => { db.persons = [ALEX]; guestCard(); });
  it('no guest yet: not ticked until tapped, two taps save once, and a second save writes nothing', async () => {
    db.nights['o-2027-01-08'] = { people: [own('w', 'DJ Weekly')] };
    await openTicked(); expect(await pressed(/People and guest/)).toBe('true');
    expect((await btn(/People and guest/)).textContent).toContain('DJ Weekly');
    const save = await btn('Save 1 change to Fri 8 Jan');
    fireEvent.click(save); fireEvent.click(save);
    await waitFor(() => expect(db.programmes).toHaveLength(1));
    expect(added()).toEqual([['o-2027-01-08', 'alex']]);
    expect(dropped()).toEqual([]);
    expect(applies()).toHaveLength(1);
    cleanup(); show(); await text(/This flyer is saved/);
  });
  it('its own guest: not ticked; ticked it takes that guest off and says so', async () => {
    db.nights['o-2027-01-08'] = { own: [own('g', 'DJ Old')] };
    show(); expect(await pressed(/People and guest/)).toBe('false');
    await text(/Takes DJ Old off this date/);
    await tap(/People and guest/); await tap('Save 1 change to Fri 8 Jan');
    await waitFor(() => expect(db.programmes).toHaveLength(1));
    expect(dropped()).toEqual(['g']);
  });
  it('already on the date: no row, and only then everything matches', async () => {
    db.nights['o-2027-01-08'] = { people: [own('alex', 'ALEX EXAMPLE')] };
    guestCard({}, { image_paths: ['a.webp'] });
    show(); await text(/Everything on the flyer matches the calendar/);
    expect(screen.queryByText('People and guest')).toBeNull();
    cleanup(); guestCard({ price: { amount: 5 } }, { image_paths: ['a.webp'] });
    show(); await text(/The time, venue and name we could read match/);
  });
  it('a time and a guest in one save: the new times go with the guest', async () => {
    guestCard({ start_time: '20:00', end_time: '01:00' });
    await openTicked(); await tap(/^Time/); await tap('Save 2 changes to Fri 8 Jan');
    await waitFor(() => expect(db.programmes).toHaveLength(1));
    expect(db.writes[0][0].envelope).toMatchObject({ expected_version: 3, command: { kind: 'occurrence.set_time' } });
    expect(db.programmes[0][0]).toMatchObject({ expected_version: 3, sessions: [{ start_time: '20:00', end_time: '01:00', ends_next_day: true }] });
  });
  it('the date changed since: nothing saved, the next save sends the new version', async () => {
    await openTicked(); await btn('Save 1 change to Fri 8 Jan'); db.dateVersion = 4;
    await tap('Save 1 change to Fri 8 Jan'); await text(/The event changed since/);
    expect(db.programmes).toHaveLength(0);
    await tap('Save 1 change to Fri 8 Jan');
    await waitFor(() => expect(db.programmes[0]?.[0].expected_version).toBe(4));
  });
  it('the server names the date it refused', async () => {
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' ? { data: null, error: { code: 'P0001', message: 'permission_denied: programme edit on a cancelled date is not allowed', details: 'programme_item:0' } } : null);
    await openTicked(); await tap('Save 1 change to Fri 8 Jan');
    await text(/Fri 8 Jan: This date is cancelled, so its schedule cannot be changed. Nothing was saved./);
  });
  it('no party on the date: said, nothing to tick', async () => {
    db.nights['o-2027-01-08'] = { type: 'class' };
    show(); await text(/No party on this date for Alex Example/);
    expect(screen.queryByRole('button', { name: /People and guest/ })).toBeNull();
  });
  it('the search fails: Save waits, the rest can be saved, Look again works', async () => {
    guestCard({ venue_name: 'Dance Loft' });
    hook = (fn) => (fn === 'organiser_search_people_v1' ? { data: null, error: { message: 'boom' } } : null);
    await openTicked(); await text(/We could not look up the names/);
    expect(((await btn(/^Save 1 change/)) as HTMLButtonElement).disabled).toBe(true);
    hook = null; await tap('Look again');
    await waitFor(async () => expect(((await btn(/^Save 1 change/)) as HTMLButtonElement).disabled).toBe(false));
  });
  it('the programme cannot be read: an error with Try again', async () => {
    hook = (fn) => (fn === 'organiser_occurrence_programmes_batch_v1' ? { data: null, error: { message: 'boom' } } : null);
    show(); await text(/Could not load the event/);
    hook = null; await tap('Try again'); await btn(/People and guest/);
  });
  it('a card with a date note never says nothing differs', async () => {
    guestCard({ people: [], dates: [{ date_start: '2027-01-09', year_printed: true }] });
    show(); await text(/is not on the calendar/); await tap('Fri 8 Jan');
    await text(/^Not everything compared$/);
    expect(document.body.textContent).not.toContain('Nothing differs');
  });
});

describe('who the guest is', () => {
  const OTHER_ALEX = { ...ALEX, id: 'alex2', city_name: 'Bristol' };
  it('two people: none picked, the pick survives a reload, then it saves that one', async () => {
    db.persons = [ALEX, OTHER_ALEX]; guestCard();
    await openTicked(); await text(/two people have this name/); await text(/Say who Alex Example is first/);
    await tap(/Bristol/); cleanup(); show();
    expect(await pressed(/Bristol/)).toBe('true');
    await tap('Save 1 change to Fri 8 Jan');
    await waitFor(() => expect(added()).toEqual([['o-2027-01-08', 'alex2']]));
    expect(db.made).toHaveLength(0);
  });
  it('nobody: made only on Save, and a save that fails then works makes one person', async () => {
    guestCard(); let fail = true;
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' && fail ? { data: null, error: { message: 'boom' } } : null);
    await openTicked(); await tap(/Add a new person/);
    fireEvent.change(await screen.findByLabelText('Their name'), { target: { value: 'Alexa Example' } });
    expect(db.made).toHaveLength(0);
    await tap('Save 1 change to Fri 8 Jan'); await waitFor(() => expect(applies()).toHaveLength(1));
    await screen.findByRole('alert'); fail = false; cleanup(); show();
    await tap('Save 1 change to Fri 8 Jan'); await waitFor(() => expect(db.programmes).toHaveLength(1));
    expect(db.made).toMatchObject([{ name: 'Alexa Example', role: 'djing' }]);
    expect(added()).toEqual([['o-2027-01-08', db.made[0].id]]);
  });
  it('the answer to "add" was lost: asking again uses the same id', async () => {
    guestCard(); let lost = true;
    hook = async (fn, a) => { if (fn !== 'admin_add_named_person_v1' || !lost) return null; lost = false; db.made.push({ id: a.p_request_id, name: a.p_name }); return { data: null, error: { message: 'TypeError: Failed to fetch' } }; };
    await openTicked(); await tap(/Add a new person/); await tap('Save 1 change to Fri 8 Jan'); await text(/No signal, so this is not saved yet/);
    await tap('Save 1 change to Fri 8 Jan'); await waitFor(() => expect(db.programmes).toHaveLength(1));
    expect(db.made).toHaveLength(1);
  });
  it('the site has that name already: they are offered, and a new one is made only when asked again', async () => {
    db.persons = [{ ...ALEX, roles: ['teaching'] }]; guestCard();
    await openTicked(); await tap(/Add a new person/); await tap('Save 1 change to Fri 8 Jan');
    await text(/already has someone called Alex Example/); await text(/On the site, but not listed as a DJ/);
    expect([db.made.length, applies().length]).toEqual([0, 0]);
    await tap(/Add a new person/); await tap('Save 1 change to Fri 8 Jan');
    await waitFor(() => expect(db.programmes).toHaveLength(1));
    expect(db.made).toHaveLength(1);
  });
  it('saved on another phone meanwhile: no new person, no second write', async () => {
    guestCard(); await openTicked(); await tap(/Add a new person/); await btn('Save 1 change to Fri 8 Jan');
    Object.assign(db.cards[0], { status: 'done', version: 2 });
    await tap('Save 1 change to Fri 8 Jan'); await waitFor(() => expect(where).not.toContain(C1));
    expect([db.made.length, db.programmes.length]).toEqual([0, 0]);
  });
  it('no role on the flyer and a new person: DJ or Teacher is asked', async () => {
    guestCard({ people: [{ name: 'Alex Example' }] });
    await openTicked(); await tap(/Add a new person/); await text(/Say if Alex Example is a DJ or a teacher first/);
    await tap('DJ'); await tap('Save 1 change to Fri 8 Jan');
    await waitFor(() => expect(db.made).toMatchObject([{ role: 'djing' }]));
  });
  it('the name typed is kept when the site has it already, and somebody who is not a DJ cannot be picked', async () => {
    db.persons = [{ ...ALEX, display_name: 'Luca Rossi', roles: ['teaching'] }]; guestCard({ people: [{ name: 'Luca', role: 'DJ' }] });
    await openTicked(); await tap(/Add a new person/); fireEvent.change(await screen.findByLabelText('Their name'), { target: { value: 'Luca Rossi' } });
    await tap('Save 1 change to Fri 8 Jan'); await text(/not listed as a DJ/);
    expect(((await btn(/Luca Rossi/)) as HTMLButtonElement).disabled).toBe(true);
    await tap(/Add a new person/);
    expect(((await screen.findByLabelText('Their name')) as HTMLInputElement).value).toBe('Luca Rossi');
    await tap('Save 1 change to Fri 8 Jan'); await waitFor(() => expect(db.programmes).toHaveLength(1));
    expect(db.made).toMatchObject([{ name: 'Luca Rossi' }]);
  });
  it('an accent on the site and none on the flyer: found by the other word', async () => {
    db.persons = [{ ...ALEX, display_name: 'Jos\u00e9 Diaz' }]; guestCard({ people: [{ name: 'JOSE DIAZ', role: 'DJ' }] });
    await openTicked(); await tap('Save 1 change to Fri 8 Jan'); await waitFor(() => expect(added()).toEqual([['o-2027-01-08', 'alex']]));
  });
  it('a guest for a day that is not used is said, not dropped', async () => {
    guestCard({ people: [], dates: [], date_guests: [{ date: '2027-01-09', names: ['Alex Example'] }] });
    show(); await tap('Fri 8 Jan'); await text(/The flyer names Alex Example for Sat 9 Jan only, so that guest is not saved here/);
  });
  it('left out, and put back', async () => {
    guestCard(); await openTicked(); await tap('Leave Alex Example out'); await text(/Alex Example is left out/);
    await tap('Put Alex Example back'); await text(/Say who Alex Example is first/);
  });
});

describe('guests for many dates', () => {
  const g = (d: string, ...names: string[]) => ({ date: d, names });
  const poster = (guests: object[]) => { db.cards = [mk(C1, {}, { dates: [], people: [{ name: 'Alex Example', role: 'DJ' }], date_guests: guests })]; };
  beforeEach(() => {
    db.persons = [ALEX];
    db.series = [{ ...FRIDAY, dates: [...FRIDAY.dates, date('2027-01-22'), date('2027-01-29', { cancelled: true })] }];
    db.nights = { 'o-2027-01-15': { own: [own('g', 'DJ Old')] }, 'o-2027-01-22': { own: [own('alex', 'Alex Example')] } };
    poster(['2026-12-25', '2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29', '2027-02-05'].map((d) => g(d, 'Alex Example')));
  });
  it('opens from the inbox, ticks the empty date, saves the guest only', async () => {
    show(''); fireEvent.click((await screen.findAllByRole('button', { name: /Friday Fusion/ }))[0]); await text(/^Guests for 6 dates$/);
    for (const said of [/Alex Example: already right/, /Date passed: left alone/, /Cancelled: left alone/, /Not on the calendar: left alone/]) await text(said);
    expect([await pressed(/^.?Fri 8 Jan/), await pressed(/^.?Fri 15 Jan/)]).toEqual(['true', 'false']);
    await tap('Save the guest on 1 date'); await waitFor(() => expect(db.programmes).toHaveLength(1));
    expect([added(), dropped(), db.writes]).toEqual([[['o-2027-01-08', 'alex']], [], [[]]]);
    expect(h.upload).not.toHaveBeenCalled();
    await text(/Saved: guest on 1 date of Friday Fusion/);
  });
  it('a ticked date loses its own guest; the tick stays through a reload; no signal keeps it', async () => {
    show(); await tap(/^.?Fri 15 Jan/); cleanup(); show(); await btn('Save the guest on 2 dates');
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' ? { data: null, error: { message: 'TypeError: Failed to fetch' } } : null); signal(false);
    await tap('Save the guest on 2 dates'); await text(/No signal, so this is not saved yet/);
    hook = null; signal(true); await tap('Save the guest on 2 dates');
    await waitFor(() => expect(dropped()).toEqual(['g']));
    expect(added()).toHaveLength(2);
  });
  it('a guest added by somebody else since the tick is not taken off by it', async () => {
    show(); await tap(/^.?Fri 8 Jan/); await tap(/^.?Fri 8 Jan/); await btn('Save the guest on 1 date');
    db.nights['o-2027-01-08'] = { own: [own('new', 'DJ New')] }; db.dateVersion = 4;
    await tap('Save the guest on 1 date'); await text(/The event changed since/);
    await waitFor(async () => expect(await pressed(/^.?Fri 8 Jan/)).toBe('false'));
  });
  it('midnight passes with the card open: nothing saved, the passed date is left alone', async () => {
    db.series = [{ ...FRIDAY, dates: [date('2026-12-31'), date('2027-01-08')] }]; db.nights = {};
    poster([g('2026-12-31', 'Alex Example'), g('2027-01-08', 'Alex Example')]);
    show(); await btn('Save the guest on 2 dates'); vi.setSystemTime(new Date('2027-01-01T00:05:00Z'));
    await tap('Save the guest on 2 dates'); await text(/Thu 31 Dec has passed, so nothing was saved/);
    expect(applies()).toHaveLength(0);
    await btn('Save the guest on 1 date');
  });
  it('31 dates go in one save, asked for once', async () => {
    const days = Array.from({ length: 31 }, (_, i) => new Date(Date.UTC(2027, 0, 8 + 7 * i)).toISOString().slice(0, 10));
    db.series = [{ ...FRIDAY, dates: days.map((x) => date(x)) }]; db.nights = {}; poster(days.map((x) => g(x, 'Alex Example')));
    show(); await btn('Save the guest on 31 dates');
    expect(h.rpc.mock.calls.filter(([fn]) => fn === 'organiser_occurrence_programmes_batch_v1')).toHaveLength(1);
    await tap('Save the guest on 31 dates'); await waitFor(() => expect(db.programmes[0]).toHaveLength(31));
  });
  it('a date\u2019s own people: over 100 rows are all read, and a session added for that date counts too', async () => {
    let page = 0;
    hook = (fn) => {
      if (fn === 'table:event_occurrence_added_session_p5') return ok([{ id: 'x', occurrence_id: 'o1', event_occurrence_added_session_people_p5: [{ profile_id: 'b', role: 'teaching' }] }]);
      if (fn !== 'table:event_occurrence_session_override_p5') return null;
      page += 1;
      return ok(page === 1 ? Array.from({ length: 100 }, (_, i) => ({ occurrence_id: 'o1', program_item_id: `i${i}`, people_added: null })) : [{ occurrence_id: 'o1', program_item_id: 'last', people_added: [{ profile_id: 'a', role: 'djing' }] }]);
    };
    expect((await fetchNights(['o1']))[0].own).toEqual([{ date: 'o1', session: 'last', id: 'a', role: 'djing' }, { date: 'o1', session: 'x', id: 'b', role: 'teaching' }]);
  });
  it('not sure which event: it is asked, then the same card opens', async () => {
    db.series = [{ ...FRIDAY, name: 'Sample Night' }, { ...FRIDAY, series_id: 's2', name: 'Another Night' }];
    show(); await text(/Which event is this flyer for/);
    fireEvent.click((await screen.findAllByRole('button', { name: /Sample Night/ }))[0]);
    await text(/^Guests for 6 dates$/);
  });
});

describe('every week', () => {
  it('a series that is not weekly is not said to change every week', async () => {
    db.rule = 'monthly'; db.series = [{ ...FRIDAY, dates: ['2027-01-08', '2027-02-05'].map((x) => date(x)) }];
    db.cards = [mk(C1, {}, { start_time: '19:00', end_time: '23:00', dates: [] })];
    show(); await tap('Use for every date'); await tap('Save for every date');
    await text(/Saved: new picture on Friday Fusion, every date\./);
  });
  it('a weekly flyer asks one date or every week, and changes the event once', async () => {
    db.cards = [mk(C1, {}, { kind: 'weekly', dates: [{ weekday_printed: 'Friday' }] })];
    show(); await text(/Say if it is one date or every week/);
    await tap('Every Friday'); await tap(/^Time/); await tap('Save 1 change to every Friday');
    await waitFor(() => expect(db.writes).toHaveLength(1));
    expect(db.writes[0].map((i: any) => i.envelope.command.kind)).toEqual(['series.set_program']);
  });
  it('a time it cannot do safely offers the event page', async () => {
    db.series = [{ ...FRIDAY, dates: [date('2027-01-08'), date('2027-01-15', { start: '18:00' })] }];
    show(); await tap('Every Friday');
    expect((await screen.findByTestId('row-blocked')).textContent).toContain('Open the event');
    expect(screen.getByRole('link', { name: 'Open the event' }).getAttribute('href')).toBe('/account/p3/events/s1');
  });
});

describe('a flyer that says cancelled or moved', () => {
  const CANCEL = 'Cancel Fri 8 Jan and email 3 people';
  const cancelled = (e: object = {}, o: any = {}) => { db.cards = [mk(C1, o, { kind: 'cancelled', ...e })]; };
  const sent = () => db.writes.map((w) => w.map((i: any) => [i.envelope.target_id, i.envelope.expected_version, i.envelope.command]));
  const red = () => screen.queryByRole('button', { name: /^(Cancel|Move it)/ });
  const counts = () => h.rpc.mock.calls.filter(([fn]) => fn === 'flyer_inbox_date_people_v1').map(([, a]) => a.p_occurrence_id);
  beforeEach(() => { cancelled(); db.counts = { sold: 0, cancel_emails: 3, move_emails: 2 }; });

  it('two taps: one cancel, for the one date, with no email choice', async () => {
    let free: () => void = () => undefined;
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' ? new Promise((done) => { free = () => done(null); }) : null);
    show('');
    await tap(/^(?!Bin).*Friday Fusion.*8 Jan/);
    await text(/The flyer says Fri 8 Jan is cancelled/); await text(/Other dates of Friday Fusion stay as they are/);
    const b = await btn(CANCEL);
    expect((await screen.findByTestId('emails')).textContent).toBe('3 people have a place on Fri 8 Jan. We email them.');
    expect(document.body.textContent).not.toMatch(/nobody|no email/i);
    fireEvent.click(b); fireEvent.click(b);
    await waitFor(() => expect(applies()).toHaveLength(1));
    await act(async () => free());
    await text(/Cancelled: Friday Fusion, Fri 8 Jan\. 3 people emailed\./);
    expect(sent()).toEqual([[['o-2027-01-08', 3, { kind: 'occurrence.cancel', payload: { cancelled: true, reason: 'Other' } }]]]);
  });
  it('one person, and nobody', async () => {
    db.counts.cancel_emails = 1; show();
    await btn('Cancel Fri 8 Jan and email 1 person'); await text(/1 person has a place/); cleanup();
    db.counts.cancel_emails = 0; show(); await btn('Cancel Fri 8 Jan');
    expect(screen.queryByTestId('emails')).toBeNull();
    await tap('Cancel Fri 8 Jan'); await text(/Fri 8 Jan\. Nobody emailed\./);
  });
  it('a one-off is cancelled on the event', async () => {
    db.format = 'one_off'; db.series = [{ ...FRIDAY, dates: [date('2027-01-08')] }];
    show(); await tap(CANCEL); await text(/Cancelled: Friday Fusion/);
    expect(sent()).toEqual([[['s1', 7, { kind: 'series.cancel_one_off', payload: { reason: 'Other' } }]]]);
  });
  it('a one-off that is paused, or has started: why, a link, and no red button', async () => {
    db.format = 'one_off'; db.life = 'paused'; db.series = [{ ...FRIDAY, dates: [date('2027-01-08')] }];
    show(); await text(/It is hidden\. Show it again first/); expect(red()).toBeNull(); await screen.findByRole('link', { name: 'Open the event' }); cleanup();
    db.life = 'live'; vi.setSystemTime(new Date('2027-01-08T18:59:00Z')); show(); await btn(CANCEL); cleanup();
    vi.setSystemTime(new Date('2027-01-08T19:01:00Z')); show(); await text(/It has already started/); expect(red()).toBeNull();
  });
  it('moved: its own count, and the new date', async () => {
    cancelled({ kind: 'moved', moved_from: '2027-01-08', moved_to: '2027-01-09' });
    show(); await text(/Moving keeps the same event page/);
    await tap('Move it to Sat 9 Jan and email 2 people');
    await text(/Moved: Friday Fusion from Fri 8 Jan to Sat 9 Jan\. 2 people emailed\./);
    expect(sent()).toEqual([[['o-2027-01-08', 3, { kind: 'occurrence.move_date', payload: { to_date: '2027-01-09', acknowledge_people: true } }]]]);
  });
  it('moved onto a taken date, and with no new date: no button, and why', async () => {
    cancelled({ kind: 'moved', moved_from: '2027-01-08', moved_to: '2027-01-15' });
    show(); await text(/already has a date on Fri 15 Jan/); expect(red()).toBeNull(); cleanup();
    cancelled({ kind: 'moved', moved_from: '2027-01-08' });
    show(); await text(/does not say the new date/); expect(red()).toBeNull();
    expect(screen.getByRole('link', { name: 'Open the event' }).getAttribute('href')).toBe('/account/p3/events/s1');
  });
  it('tickets sold: said, a link to the event, no red button', async () => {
    db.counts.sold = 4; show();
    await text(/4 tickets are sold for Fri 8 Jan/);
    expect(red()).toBeNull(); await btn('It is not cancelled');
    expect(screen.getByRole('link', { name: 'Open the event' }).getAttribute('href')).toBe('/account/p3/events/s1');
  });
  it.each([['fails', { data: null, error: { code: '42883', message: 'no function' } }], ['answers nothing', { data: null, error: null }]])('the count %s: no button, never 0, and Retry works', async (_n, answer) => {
    hook = (fn) => (fn === 'flyer_inbox_date_people_v1' ? answer : null);
    show(); await text(/could not check who has a place/); expect(red()).toBeNull();
    hook = null; await tap('Retry'); await btn(CANCEL);
  });
  it('a ticket sold between the count and the save: refused, shown, not tried again', async () => {
    hook = (fn) => { if (fn !== 'flyer_inbox_apply_v1') return null; db.counts.sold = 1; return { data: { ok: false, reason: 'paid_tickets', dates: [{ date: '2027-01-08' }] }, error: null }; };
    show(); await tap(CANCEL);
    await text(/Tickets are sold for Fri 8 Jan, so nothing was saved/); await text(/1 ticket is sold for Fri 8 Jan/);
    expect(red()).toBeNull(); expect(applies()).toHaveLength(1);
  });
  it('someone booked meanwhile: nothing sent until the new number is seen', async () => {
    show(); await btn(CANCEL); db.counts.cancel_emails = 4; await tap(CANCEL);
    await text(/changed while you looked/); expect(applies()).toHaveLength(0);
    await tap('Cancel Fri 8 Jan and email 4 people'); await waitFor(() => expect(db.writes).toHaveLength(1));
  });
  it('cancelled by someone else meanwhile: nothing sent, then no button', async () => {
    show(); await btn(CANCEL);
    db.gone = true; db.dateVersion = 4; db.series = [{ ...FRIDAY, dates: [date('2027-01-08', { cancelled: true }), date('2027-01-15')] }];
    await tap(CANCEL);
    await text(/The event changed since/); await text(/Fri 8 Jan is already cancelled/);
    expect(red()).toBeNull(); expect(applies()).toHaveLength(0);
  });
  it('the date read is not the one on the list: no button until it is read again', async () => {
    db.gone = true; show(); await text(/This date just changed/); expect(red()).toBeNull();
    db.gone = false; await tap('Retry'); await btn(CANCEL);
  });
  it('the date passed while the card was open: nothing sent', async () => {
    show(); await btn(CANCEL); vi.setSystemTime(new Date('2027-01-09T12:00:00Z')); await tap(CANCEL);
    await text(/Fri 8 Jan has passed/); expect(applies()).toHaveLength(0); expect(red()).toBeNull();
  });
  it('saved on another phone, and an answer that got lost: a replay, one write', async () => {
    show(); await btn(CANCEL); Object.assign(db.cards[0], { status: 'done', version: 5 }); await tap(CANCEL);
    await text(/already saved/); expect(db.writes).toHaveLength(0); cleanup();
    cancelled(); db.dateVersion = 3;
    hook = async (fn, a) => { if (fn !== 'flyer_inbox_apply_v1') return null; hook = null; await server(fn, a); db.dateVersion = 4; db.gone = true; return { data: null, error: { code: '', message: 'Failed to fetch' } }; };
    show(); await tap(CANCEL); await text(/cannot tell if it is saved/);
    await tap(CANCEL); await text(/already saved/); expect(db.writes).toHaveLength(1);
  });
  it('a gateway gave up after it saved: not called a failure, and trying again is a replay', async () => {
    hook = async (fn, a) => { if (fn !== 'flyer_inbox_apply_v1') return null; hook = null; await server(fn, a); return { data: null, error: { message: '<html>504</html>' } }; };
    show(); await tap(CANCEL); await text(/cannot tell if it is saved/);
    await tap(CANCEL); await text(/already saved/); expect(db.writes).toHaveLength(1);
  });
  it('a date picked again is counted again', async () => {
    cancelled({ dates: [] }); show();
    await tap('Fri 8 Jan'); await btn(CANCEL); await tap('Fri 15 Jan'); await btn(/^Cancel Fri 15 Jan/);
    db.counts.cancel_emails = 5; await tap('Fri 8 Jan'); await btn('Cancel Fri 8 Jan and email 5 people');
  });
  it('no signal: said, nothing sent, and it works again after', async () => {
    show(); await btn(CANCEL); signal(false); await tap(CANCEL);
    await text(/No signal, so nothing was sent/); expect(applies()).toHaveLength(0);
    signal(true); await tap(CANCEL); await text(/3 people emailed/);
  });
  it('"It is not cancelled" bins the card and the calendar stays', async () => {
    show(); await tap('It is not cancelled');
    await text(/Left as it is\. The flyer is binned\./);
    expect(db.cards[0].status).toBe('binned'); expect(db.writes).toHaveLength(0);
  });
  it('another event picked by hand: its own date is counted and named', async () => {
    db.series = [FRIDAY, { ...OTHER, dates: [date('2027-01-08', { occurrence_id: 'x-2027-01-08' })] }];
    show(); await btn(CANCEL); await tap('Not this event?'); await tap(/^Sunday Social/);
    await tap(CANCEL); await text(/Cancelled: Sunday Social, Fri 8 Jan/);
    expect(counts()).toContain('x-2027-01-08'); expect(sent()[0][0][0]).toBe('x-2027-01-08');
  });
  it('no date on the flyer: nothing until one is picked, and a reload keeps the pick', async () => {
    cancelled({ dates: [] }); show();
    await text(/Pick the date first/); expect(red()).toBeNull(); expect(counts()).toEqual([]);
    await tap('Fri 15 Jan'); await btn('Cancel Fri 15 Jan and email 3 people'); cleanup();
    show(); await btn('Cancel Fri 15 Jan and email 3 people');
  });
  it('several cancelled dates: listed, with a link and no button', async () => {
    cancelled({ dates: ['2027-01-08', '2027-01-15'].map((x) => ({ date_start: x, year_printed: true })) }); show();
    await text(/names 2 cancelled dates/); expect(red()).toBeNull(); expect(screen.getAllByText('On the calendar')).toHaveLength(2);
  });
  it('words only: as drawn; tonight only when it is today', async () => {
    cancelled({}, { image_paths: [], words: 'Sorry all, heating is broken' }); show();
    await text(/heating is broken/); await text(/A message with no picture/); await text(/^Cancelled\?$/);
    await btn('It is not cancelled'); expect(screen.getAllByRole('button', { name: /^Cancel/ })).toHaveLength(1);
    await tap(CANCEL); await text(/3 people emailed/); cleanup();
    db.series = [{ ...FRIDAY, dates: [date('2026-12-31')] }];
    cancelled({ dates: [{ date_start: '2026-12-31', year_printed: true }] }, { image_paths: [], words: 'Off' }); show();
    await text(/^Cancelled tonight\?$/);
  });
  it('words only with no such event: asked which one', async () => {
    cancelled({ title: 'Zumba Aqua', venue_name: 'Pool' }, { image_paths: [], words: 'Off tonight' }); show();
    await text(/Which event is this flyer for/); expect(red()).toBeNull();
  });
});

describe('a flyer that says off until a day', () => {
  const PAUSE = 'Pause until Fri 15 Jan';
  const offCard = (e: object = {}, o: any = {}) => { db.cards = [mk(C1, o, { kind: 'weekly', dates: [], pause_until: '2027-01-15', ...e })]; };
  const red = () => screen.queryByRole('button', { name: /^Pause until/ });
  const link = async () => (await screen.findByRole('link', { name: 'Open the event' })).getAttribute('href');
  beforeEach(() => offCard());

  it('as drawn, from the row; two taps: one pause, nothing else sent', async () => {
    let free: () => void = () => undefined;
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' ? new Promise((done) => { free = () => done(null); }) : null);
    show('');
    await tap(/^(?!Bin).*Flyer says off until Fri 15 Jan/);
    await text(/^Off until January$/); await text(/^Friday Fusion, Sample Hall$/); await text(/^These nights would be off$/);
    await text(/^Fri 8 Jan\. Back on Fri 15 Jan\.$/); await btn('It is not off');
    const b = await btn(PAUSE);
    fireEvent.click(b); fireEvent.click(b);
    await waitFor(() => expect(applies()).toHaveLength(1));
    expect((await btn('Saving') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => free());
    await text(/Paused: Friday Fusion, back on Fri 15 Jan\./);
    expect(db.writes.flat().map((i: any) => [i.envelope.target_id, i.envelope.expected_version, i.envelope.command])).toEqual([['s1', 7, { kind: 'series.set_lifecycle', payload: { to: 'paused', back_on: '2027-01-15' } }]]);
    expect(applies()[0][1].p_programmes).toEqual([]); expect(h.upload).not.toHaveBeenCalled();
  });
  it('words only: the same card, and no picture', async () => {
    offCard({}, { image_paths: [], words: 'No Fridays until the 15th' }); show();
    await text(/No Fridays until the 15th/); await tap(PAUSE); await text(/Paused: Friday Fusion/);
  });
  it('no night before then: said, and it can still be paused', async () => {
    offCard({ pause_until: '2027-01-05' }); show();
    await text(/The calendar has no date before then\. Back on Tue 5 Jan\./); await tap('Pause until Tue 5 Jan'); await text(/Paused/);
  });
  it.each<[string, () => void, RegExp]>([
    ['already paused', () => { db.life = 'paused'; db.backOn = '2027-02-05'; }, /already paused until Fri 5 Feb/], ['ended', () => { db.life = 'ended'; }, /has ended/],
    ['one-off', () => { db.format = 'one_off'; }, /one date only/], ['festival', () => { db.format = 'festival'; }, /is a festival/], ['course', () => { db.format = 'course'; }, /is a course/],
    ['the day passed', () => offCard({ pause_until: '2026-12-30' }), /that day has passed/], ['over a year away', () => offCard({ pause_until: '2028-02-01' }), /more than a year away/],
  ])('%s: why, a link, and no red button', async (_n, set, why) => {
    set(); show(); await text(why);
    expect(await link()).toBe('/account/p3/events/s1'); expect(red()).toBeNull();
  });
  it('people have booked: the dates are named, the card stays, and it is not tried again', async () => {
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' ? { data: null, error: { code: 'P0001', message: 'invalid_transition: pause_blocked_by_bookings [{"date": "2027-01-01", "occurrence_id": "a"}, {"date": "2027-01-08", "occurrence_id": null}]' } } : null);
    show(); await tap(PAUSE);
    await text(/People have booked Fri 1 and 8 Jan, so it was not paused/);
    expect(await link()).toBe('/account/p3/events/s1'); expect(applies()).toHaveLength(1); expect(db.cards[0].status).toBe('ready');
  });
  it('paused by someone else meanwhile: nothing saved, then why', async () => {
    show(); await btn(PAUSE); db.life = 'paused'; db.seriesVersion = 8; await tap(PAUSE);
    await text(/The event changed since/); await text(/already paused\./); expect(red()).toBeNull(); expect(db.writes).toHaveLength(0);
  });
  it('the back-on day comes while the card is open: nothing sent', async () => {
    show(); await btn(PAUSE); vi.setSystemTime(new Date('2027-01-15T00:01:00Z')); await tap(PAUSE);
    await text(/so nothing was saved/); expect(applies()).toHaveLength(0); expect(red()).toBeNull();
  });
  it('saved on another phone, and a lost answer: a replay, one write', async () => {
    show(); await btn(PAUSE); Object.assign(db.cards[0], { status: 'done', version: 5 }); await tap(PAUSE);
    await text(/already saved/); expect(db.writes).toHaveLength(0); cleanup();
    offCard();
    hook = async (fn, a) => { if (fn !== 'flyer_inbox_apply_v1') return null; hook = null; await server(fn, a); return { data: null, error: { code: '', message: 'Failed to fetch' } }; };
    show(); await tap(PAUSE); await text(/cannot tell if it is saved/); await tap(PAUSE); await text(/already saved/); expect(db.writes).toHaveLength(1);
  });
  it('no signal: said, nothing sent, and it works after; done says so on a reload', async () => {
    show(); await btn(PAUSE); signal(false); await tap(PAUSE); await text(/No signal, so nothing was sent/); expect(applies()).toHaveLength(0);
    signal(true); await tap(PAUSE); await text(/Paused/); cleanup(); show(); await text(/This flyer is saved/);
  });
  it('the event does not load: an error with Try again, no button', async () => {
    hook = (fn) => (fn === 'admin_event_workspace_p5' ? { data: null, error: { code: '', message: 'Failed to fetch' } } : null);
    show(); await text(/Could not load the event/); expect(red()).toBeNull(); hook = null; await tap('Try again'); await btn(PAUSE);
  });
  it('"It is not off" bins it; another event lists its own nights', async () => {
    show(); await tap('Not this event?'); await tap(/^Sunday Social/); await text(/^Sun 10 Jan\. Back on Fri 15 Jan\.$/);
    await tap('It is not off'); await text(/Left as it is\. The flyer is binned\./); expect(db.cards[0].status).toBe('binned'); expect(db.writes).toHaveLength(0);
  });
});

describe('a flyer for a date the calendar does not have', () => {
  const ADD = 'Add Sat 20 Feb with this picture', DAY = '2027-02-20';
  const adds = () => h.rpc.mock.calls.filter(([fn]) => fn === 'owner_add_date_v1').map(([, a]) => a);
  const dates = () => db.series[0].dates.filter((d: any) => d.date === DAY);
  const lost = { data: null, error: { code: '', message: 'Failed to fetch' } };
  const addCard = (o: any = {}, e: object = {}) => mk(C1, o, { dates: [{ date_start: DAY, year_printed: true }], ...e });
  beforeEach(() => { db.cards = [addCard()]; });

  it('as drawn; two taps: one date, with the picture only, then the card is closed', async () => {
    let free: () => void = () => undefined;
    hook = (fn) => (fn === 'owner_add_date_v1' ? new Promise((done) => { free = () => done(null); }) : null);
    show(); await text(/^A date you do not have$/); await text(/^Sat 20 Feb is not on the calendar$/); await text(/^The calendar only has Fri 8 Jan and Fri 15 Jan\.$/);
    expect(screen.queryByText(/newer flyer/)).toBeNull();
    const b = await btn(ADD); fireEvent.click(b); fireEvent.click(b);
    await waitFor(() => expect(adds()).toHaveLength(1)); await act(async () => free());
    await text(/Added: Friday Fusion, Sat 20 Feb, with this picture\./);
    expect(adds()[0].p_date_commands).toEqual([{ kind: 'occurrence.set_override', payload: { cover_image_url: 'https://pub/new.webp' } }]);
    expect([adds().length, dates().length, db.writes, h.upload.mock.calls.length]).toEqual([1, 1, [[]], 1]);
    expect(h.upload.mock.calls[0][0]).toBe('s1');
    cleanup(); show(); await text(/This flyer is saved/);
  });
  it.each<[string, () => void]>([['one-off', () => { db.format = 'one_off'; }], ['course', () => { db.format = 'course'; }], ['festival', () => { db.format = 'festival'; }], ['ended', () => { db.life = 'ended'; }], ['paused', () => { db.life = 'paused'; }]])('%s: today\u2019s card', async (_n, set) => {
    set(); show(); await text(/Sat 20 Feb is not on the calendar\./); await text(/Which date is it for/); expect(screen.queryByRole('button', { name: /^Add/ })).toBeNull();
  });
  it('a newer open flyer for the event is said', async () => {
    db.cards.push(mk(C2, { created_at: '2026-12-31T10:00:00Z' })); show(); await text(/A newer flyer for this event arrived after this one\./);
  });
  it('closing the flyer fails: said, kept through a reload, and the next tap only closes it', async () => {
    hook = (fn) => (fn === 'flyer_inbox_apply_v1' ? lost : null);
    show(); await tap(ADD); await text(/is on the calendar with this picture, but the flyer is still open/); await text(/Sat 20 Feb is on the calendar now/);
    cleanup(); hook = null; show(); await tap('Close this flyer'); await text(/Added: Friday Fusion/);
    expect([adds().length, dates().length, h.upload.mock.calls.length, db.cards[0].status]).toEqual([1, 1, 1, 'done']);
  });
  it('the answer is lost after it was added: the same key again, also after a reload, and one date', async () => {
    hook = async (fn, a) => { if (fn !== 'owner_add_date_v1') return null; hook = null; await server(fn, a); return lost; };
    show(); await tap(ADD); await text(/cannot tell if it is saved/); cleanup();
    show(); await text(/The last answer was lost/); await tap(ADD); await text(/Added: Friday Fusion/);
    expect(adds()[0].p_envelope.idempotency_key).toBe(adds()[1].p_envelope.idempotency_key);
    expect([dates().length, h.upload.mock.calls.length]).toEqual([1, 1]);
  });
  it.each([[false, /already has a date on the calendar/], [true, /is cancelled on the calendar/]])('someone else added it meanwhile (cancelled: %s): said, a link, its picture stays', async (cancelled, why) => {
    show(); await btn(ADD); db.series = [{ ...FRIDAY, dates: [...FRIDAY.dates, date(DAY, { cancelled, own_cover_url: 'theirs' })] }]; await tap(ADD);
    await text(why); expect((await screen.findByRole('link', { name: 'Open the event' })).getAttribute('href')).toBe('/account/p3/events/s1');
    expect([dates()[0].own_cover_url, applies().length]).toEqual(['theirs', 0]);
    cleanup(); show(); await text(/Friday Fusion/); expect(screen.queryByRole('button', { name: /^Add|^Close this/ })).toBeNull();
  });
  it.each([['permission_denied: date_cap: this series already has 30 upcoming dates', /30 dates coming up/], ['permission_denied: date_cap_extra: x', /10 extra dates/], ['permission_denied: date_too_far: x', /within the next 12 months/]])('refused after the upload, %s: said, the card stays, and the picture is not uploaded twice', async (message, why) => {
    hook = (fn) => (fn === 'owner_add_date_v1' ? { data: null, error: { code: 'P0001', message } } : null);
    show(); await tap(ADD); expect((await text(why)).textContent).not.toMatch(/changes are kept/); expect(applies()).toHaveLength(0);
    hook = null; await tap(ADD); await text(/Added/); expect(h.upload).toHaveBeenCalledTimes(1);
  });
  it('the event changed meanwhile: nothing saved, read again, then it works', async () => {
    show(); await btn(ADD); db.seriesVersion = 9; await tap(ADD); await text(/The event changed since/); expect(dates()).toHaveLength(0);
    await tap(ADD); await text(/Added/); expect(dates()).toHaveLength(1);
  });
  it('saved, or changed, on another phone: no date is added', async () => {
    show(); await btn(ADD); Object.assign(db.cards[0], { status: 'done', version: 5 }); await tap(ADD); await text(/already saved/); cleanup();
    db.cards = [addCard()]; show(); await btn(ADD); db.cards[0].version = 6; await tap(ADD); await text(/changed on another phone/);
    expect([adds().length, h.upload.mock.calls.length]).toEqual([0, 0]);
  });
  it('the day passes while the card is open; no signal; the picture cannot be read: nothing is added', async () => {
    show(); await btn(ADD); signal(false); await tap(ADD); await text(/No signal, so nothing was sent/); signal(true);
    h.download.mockResolvedValueOnce({ data: null, error: { message: 'x' } }); await tap(ADD); await text(/could not be opened, so nothing was saved/);
    vi.setSystemTime(new Date('2027-02-21T00:01:00Z')); await tap(ADD); await text(/Sat 20 Feb has passed, so nothing was saved/); expect(adds()).toHaveLength(0);
  });
  it('another event picked by hand gets the date', async () => {
    show(); await btn(ADD); await tap('Not this event?'); await tap(/^Sunday Social/); await text(/The calendar only has Sun 10 Jan/); await tap(ADD); await text(/Added: Sunday Social/);
    expect(adds()[0].p_envelope.target_id).toBe('s2');
  });
});

describe('an event the calendar does not have', () => {
  const NEWS = { title: 'Zumba Aqua', organiser_text: 'Pool People', description: 'Splash.', dates: [{ date_start: '2027-01-22', year_printed: true }] };
  const PAGES = [['org1', 'Pool People', 'live'], ['org2', 'Dry Land', 'live'], ['org3', 'Old Page', 'draft']].map(([id, name, lifecycle_status]) => ({ id, name, lifecycle_status, is_active: true, avatar_url: null, city_id: null }));
  const sent = () => applies().map(([, a]) => a.p_items.map((x: any) => x.envelope));
  let pages: any;
  const orgs = (more?: typeof hook) => { hook = async (fn, a) => (fn === 'table:organiser_profiles' ? pages : more?.(fn, a)); };
  beforeEach(() => { pages = ok(PAGES); orgs(); db.cards = [mk(C1, {}, NEWS)]; });
  const box = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
  const type = (label: string, value: string) => fireEvent.change(box(label), { target: { value } });
  const live = async () => { await tap('One date only'); await tap('Go live'); };

  it('from the row, as drawn; two taps: one batch, all of it, then a link to the event, also after a reload', async () => {
    show(''); await tap(/^(?!Bin).*Zumba Aqua/);
    await text(/We found no event like this on the calendar/);
    await text(/Still needed: one date or every week\./);
    expect(document.body.textContent).not.toMatch(/price|\u00a3/i);
    await tap('One date only');
    const go1 = await btn('Go live'); await waitFor(() => expect((go1 as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(go1); fireEvent.click(go1);
    await text(/^Live: Zumba Aqua/);
    expect(sent()).toHaveLength(1);
    const [batch] = sent();
    expect(batch.map((e: any) => e.command.kind)).toEqual(['series.upsert', 'series.upsert', 'series.set_program', 'series.set_lifecycle']);
    expect(new Set(batch.map((e: any) => e.target_id)).size).toBe(1);
    expect(new Set(batch.map((e: any) => e.idempotency_key)).size).toBe(4);
    expect(batch.some((e: any) => 'expected_version' in e)).toBe(false);
    expect(batch[0].command.payload).toMatchObject({ name: 'Zumba Aqua', format: 'one_off', default_start_date: '2027-01-22', default_venue_id: 'v1', default_city_id: 'city1', payment_methods: 'door', default_description: 'Splash.' });
    expect(linkedOrganiserIds(batch[0].command.payload)).toEqual(['org1']);
    expect(batch[1].command.payload.default_cover_image_url).toBe('https://pub/new.webp');
    expect(JSON.stringify(batch[2])).toContain('"start_time":"20:00","end_time":"23:30"');
    expect(JSON.stringify(batch)).not.toMatch(/pass|price|ticket/i);
    expect(applies()[0][1].p_programmes).toEqual([]);
    expect(screen.getByRole('link', { name: 'See the event' }).getAttribute('href')).toContain(batch[0].target_id);
    cleanup(); show(); await text(/^Live: Zumba Aqua/);
    expect(applies()).toHaveLength(1);
  });
  it('every week: the weekly rule goes in the same batch', async () => {
    show(); await tap('Every Friday'); await tap('Go live'); await text(/every week/);
    expect(sent()[0].map((e: any) => e.command.kind)).toEqual(['series.upsert', 'series.upsert', 'series.set_recurrence', 'series.set_program', 'series.set_lifecycle']);
    expect(sent()[0][2].command.payload).toMatchObject({ mode: 'weekly', weekdays: [5], interval: 1 });
  });
  it('the answer is lost: the same event and keys again, also after a reload, and a landed save is a replay', async () => {
    orgs((fn) => (fn === 'flyer_inbox_apply_v1' ? { data: null, error: { message: 'Failed to fetch' } } : null));
    show(); await live(); await text(/The answer never came back/);
    cleanup(); show(); await tap('Go live'); await waitFor(() => expect(applies()).toHaveLength(2)); await text(/The answer never came back/);
    expect(sent()[1]).toEqual(sent()[0]);
    expect(h.upload).toHaveBeenCalledTimes(1);
    db.cards[0].status = 'done'; orgs(); await tap('Go live');
    await text(/already saved/); expect(where).toBe('');
    expect(applies()).toHaveLength(2);
  });
  it('refused half way: said, nothing made, everything typed stays, and the picture is not uploaded twice', async () => {
    orgs((fn) => (fn === 'flyer_inbox_apply_v1' ? { data: null, error: { code: 'P0001', message: 'invalid_payload: no', details: 'batch_item:3' } } : null));
    show(); await btn('Go live'); type('Name', 'Aqua Night'); await live(); await text(/Nothing was saved\./);
    expect([box('Name').value, db.cards[0].status]).toEqual(['Aqua Night', 'ready']);
    orgs(); await tap('Go live'); await text(/^Live: Aqua Night/);
    expect(h.upload).toHaveBeenCalledTimes(1);
  });
  it('saved or changed on another phone: no picture, no event', async () => {
    show(); await tap('One date only'); db.cards[0].version = 5; await tap('Go live'); await text(/changed on another phone/);
    db.cards[0].status = 'done'; await tap('Go live'); await text(/already saved/);
    expect([applies().length, h.upload.mock.calls.length]).toEqual([0, 0]);
  });
  it('no signal: nothing is sent, everything typed stays through a reload, and it works after', async () => {
    show(); await btn('Go live'); type('Name', 'Aqua Night'); type('Ends', '01:00'); await tap('One date only');
    signal(false); await tap('Go live'); await text(/No signal, so nothing was sent/);
    expect(applies()).toHaveLength(0);
    signal(true); cleanup(); show(); await btn('Go live');
    expect([box('Name').value, box('Ends').value]).toEqual(['Aqua Night', '01:00']);
    await tap('Go live'); await text(/^Live: Aqua Night/);
    expect(JSON.stringify(sent()[0])).toMatch(/"end_time":"01:00"/);
  });
  it('the date passes while the card is open: nothing sent', async () => {
    show(); await tap('One date only'); await btn('Go live');
    vi.setSystemTime(new Date('2027-01-23T12:00:00Z')); await tap('Go live');
    await text(/The date has passed, so nothing was saved/); await text(/That date has passed\. Pick a coming date/);
    expect(applies()).toHaveLength(0);
  });
  it('no organiser on the flyer: Go live waits for a pick, and a page that is not live cannot be picked', async () => {
    db.cards = [mk(C1, {}, { ...NEWS, organiser_text: null })];
    show(); await tap('One date only');
    expect(screen.queryByText('Who is the organiser?')).toBeNull();
    await tap('Go live');
    expect(((await btn('Pick the organiser to go live')) as HTMLButtonElement).disabled).toBe(true);
    await text(/^Zumba Aqua, Fri 22 Jan$/);
    expect(screen.queryByText('See the flyer bigger')).toBeNull();
    expect(screen.queryByLabelText('Name')).toBeNull();
    expect([applies().length, h.upload.mock.calls.length]).toEqual([0, 0]);
    await tap(/Search all organisers/);
    expect(((await btn(/Old Page/)) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'dry' } });
    expect(screen.queryByRole('button', { name: /Pool People/ })).toBeNull();
    await tap(/Dry Land/);
    const go1 = await btn('Go live'); fireEvent.click(go1); fireEvent.click(go1); await text(/^Live:/);
    expect(applies()).toHaveLength(1);
    expect(linkedOrganiserIds(sent()[0][0].command.payload)).toEqual(['org2']);
  });
  it('a matched organiser saves from the card, and Change opens the other screen', async () => {
    show(); await tap('One date only'); await text(/^Organiser: Pool People\.$/);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Change' })).at(-1)!);
    expect(screen.queryByLabelText('Name')).toBeNull();
    await tap(/Search all organisers/); await tap(/Dry Land/); await tap(/Inbox/); await tap(/^(?!Bin).*Zumba Aqua/);
    await text(/^Organiser: Dry Land\.$/); await tap('Go live'); await text(/^Live:/);
    expect(linkedOrganiserIds(sent()[0][0].command.payload)).toEqual(['org2']);
  });
  it('the line under the name is the date in the box, and the day it was shared when the box is empty', async () => {
    show(); await text(/^Fri 22 Jan$/); expect(screen.queryByText(/^Shared /)).toBeNull();
    type('Date', '2027-01-16'); await text(/^Sat 16 Jan$/);
    type('Date', ''); await text(/^Shared /);
  });
  it.each(['card', 'organiser screen'])('a refused save on the %s is said inside the bottom bar', async (where_) => {
    if (where_ !== 'card') db.cards = [mk(C1, {}, { ...NEWS, organiser_text: null })];
    orgs((fn) => (fn === 'flyer_inbox_apply_v1' ? { data: null, error: { code: 'P0001', message: 'invalid_payload: no' } } : null));
    show(); await live();
    if (where_ !== 'card') { await tap(/Search all organisers/); await tap(/Dry Land/); await tap('Go live'); }
    const said = await text(/Nothing was saved/);
    expect(said.closest('.p3-tray')).not.toBeNull();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });
  it('the organisers do not load: said, typed values stay, Try again works', async () => {
    pages = { data: null, error: { message: 'x' } };
    show(); await tap('One date only'); type('Name', 'Aqua Night'); await tap('Go live'); await text(/could not load the organisers/);
    expect(((await btn('Pick the organiser to go live')) as HTMLButtonElement).disabled).toBe(true);
    pages = ok(PAGES); await tap('Try again'); await text(/Picked: Pool People/);
    await text(/^Aqua Night, Fri 22 Jan$/);
    expect(applies()).toHaveLength(0);
  });
  it('a venue with no city stops it, and a city that cannot be found saves nothing', async () => {
    orgs((fn) => (fn === 'get_organiser_venue_options_v1' ? ok([{ id: 'v1', name: 'Sample Hall', city_name: null }]) : null));
    show(); await tap('One date only'); await text(/Still needed: a venue with a city\./); cleanup();
    orgs(); h.city.mockResolvedValue(null); show(); await tap('Go live'); await text(/could not find the city/);
    expect([applies().length, h.upload.mock.calls.length]).toEqual([0, 0]);
  });
  it('two people have the guest\u2019s name: none picked; the picked one goes in the programme', async () => {
    db.persons = [{ id: 'p1', display_name: 'Alex Example', roles: ['djing'] }, { id: 'p2', display_name: 'Alex Example', roles: ['djing'] }];
    db.cards = [mk(C1, {}, { ...NEWS, people: [{ name: 'Alex Example', role: 'DJ' }] })];
    show(); await tap('One date only'); await tap('Go live'); await text(/two people have this name/); await text(/Say who Alex Example is first/);
    fireEvent.click((await screen.findAllByRole('button', { name: /Alex Example.*No city/ }))[1]);
    await tap('Go live'); await text(/^Live:/);
    expect(JSON.stringify(sent()[0][2])).toMatch(/"profile_id":"p2"/);
    expect(JSON.stringify(sent()[0][2])).not.toMatch(/"p1"/);
  });
  it('a guest with no profile is added once, also when the first save fails', async () => {
    db.cards = [mk(C1, {}, { ...NEWS, people: [{ name: 'Nova', role: 'DJ' }] })];
    orgs((fn) => (fn === 'flyer_inbox_apply_v1' ? { data: null, error: { code: 'P0001', message: 'invalid_payload: no' } } : null));
    show(); await tap('One date only'); await tap('Go live'); await tap(/Add a new person/); await tap('Go live'); await text(/Nothing was saved/);
    orgs(); await tap('Go live'); await text(/^Live:/);
    expect(db.made).toHaveLength(1);
    expect(JSON.stringify(sent()[1])).toContain(db.made[0].id);
  });
  it('picked an existing event instead, then new again: what was typed is still there', async () => {
    show(); await btn('Go live'); type('Name', 'Aqua Night');
    await tap(/Not new\? Pick the event/); await tap(/Sunday Social/); await text(/Checked again against Sunday Social/);
    await tap(/Not this event/); await tap(/It is a new event/); await btn('Go live');
    expect(box('Name').value).toBe('Aqua Night');
  });
  it('a venue found in the list is kept through Back and a reload', async () => {
    show(); await tap('Change'); await tap(/Search all venues/);
    await tap(/Venue name/); fireEvent.change(await screen.findByRole('textbox', { name: /name/i }).catch(() => screen.getAllByRole('textbox').at(-1)!), { target: { value: 'Dance Loft' } });
    await tap('Find it'); await tap(/Dance Loft/);
    await waitFor(() => expect(document.body.textContent).toMatch(/Dance LoftLondon.*Change/));
    cleanup(); show(); await waitFor(() => expect(document.body.textContent).toMatch(/Dance LoftLondon.*Change/));
  });
  it.each([['monthly', 'A monthly event'], ['course', 'A course'], ['festival', 'A festival']])('%s: the create screens, and nothing is saved', async (kind, title) => {
    db.cards = [mk(C1, {}, { ...NEWS, kind })];
    show(); await text(new RegExp(title)); await tap('Open and check it');
    await waitFor(() => expect(h.download).toHaveBeenCalledWith(`u1/${C1}.webp`));
    expect(applies()).toHaveLength(0);
  });
});

describe('a flyer that could not be read', () => {
  const PAGE = ok([{ id: 'org1', name: 'Pool People', lifecycle_status: 'live', is_active: true, avatar_url: null, city_id: null }]);
  const statusCalls = () => h.rpc.mock.calls.filter(([fn, a]) => fn === 'flyer_inbox_save_v1' && a.p_expected_version !== -1);
  beforeEach(() => { hook = (fn) => (fn === 'table:organiser_profiles' ? PAGE : null); db.cards = [mk(C1, { status: 'failed', read: null })]; });

  it('a picked event stays on the phone, the status is never changed, and it saves from the failed card', async () => {
    show(); await text(/Nothing is lost: tell us which event/); await btn('Try reading it again');
    await tap(/Search your events/); await tap(/Friday Fusion/); await text(/Your pick is kept on this phone/);
    cleanup(); show(); await tap(/^Fri 8 Jan/); fireEvent.click((await screen.findAllByRole('button', { name: /^Use/ }))[0]);
    await waitFor(() => expect(applies()).toHaveLength(1));
    expect(statusCalls()).toEqual([]);
  });
  it.each(['not_read', 'not_ready'])('a new event starts blank; the server answers %s: said plainly, typed values stay, it can still be read again', async (reason) => {
    hook = (fn) => (fn === 'table:organiser_profiles' ? PAGE : fn === 'flyer_inbox_apply_v1' ? ok({ ok: false, reason, card: { ...db.cards[0] } }) : null);
    show(); await tap(/It is a new event/); await text(/the boxes are empty/);
    for (const [label, value] of [['Name', 'Aqua'], ['Date', '2027-01-08'], ['Starts', '20:00'], ['Ends', '23:00']]) fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await tap('One date only'); await text(/Still needed: venue\./);
    await tap(/Search all venues/); await tap(/Venue name/); fireEvent.change(screen.getAllByRole('textbox').at(-1)!, { target: { value: 'Dance Loft' } }); await tap('Find it'); await tap(/Dance Loft/);
    await tap('Go live'); await tap(/Search all organisers/); await tap(/Pool People/); await tap('Go live');
    await text(/This flyer could not be read, so it cannot be saved yet\. Try reading it again\./);
    await tap(/Inbox/); await tap(/^(?!Bin).*Shared picture/);
    await waitFor(() => expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Aqua'));
    expect([statusCalls(), db.cards[0].status]).toEqual([[], 'failed']);
  });
});
