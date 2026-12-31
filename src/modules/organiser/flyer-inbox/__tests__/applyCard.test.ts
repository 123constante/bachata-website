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

const C1 = '11111111-1111-4111-8111-111111111111', C2 = '22222222-2222-4222-8222-222222222222';
const flyer = (e: object = {}) => ({ kind: 'one_off', title: 'Friday Fusion', venue_name: 'Sample Hall', start_time: '20:00', end_time: '23:30', dates: [{ date_start: '2027-01-08', year_printed: true }], ...e });
const mk = (id: string, o: any = {}, e: object = {}) => ({ id, status: 'ready', image_paths: [`u1/${id}.webp`], words: null, read: { events: [flyer(e)] }, picked: {}, version: 1, created_at: '2026-12-31T09:00:00Z', updated_at: '2026-12-31T09:00:00Z', ...o });
const date = (day: string, o: any = {}) => ({ occurrence_id: `o-${day}`, date: day, start: '19:00', end: '23:00', cancelled: false, venue_name: 'Sample Hall', city: 'London', own_cover_url: null, ...o });
const FRIDAY = { series_id: 's1', name: 'Friday Fusion', status: 'live', organisers: [], venue_name: 'Sample Hall', city: 'London', dates: [date('2027-01-08'), date('2027-01-15')] };
const OTHER = { ...FRIDAY, series_id: 's2', name: 'Sunday Social', dates: [date('2027-01-10')] };

/** A small copy of the server's rules: one card, one version, done answers a replay. */
let db: { program?: any[]; rule?: string; cards: any[]; series: any[]; dateVersion: number; holders: any; writes: any[]; people: number };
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
    if (first?.target_id.startsWith('o-') && first.expected_version !== db.dateVersion) return { data: null, error: { code: 'P0001', message: `version_conflict: expected ${first.expected_version}, got ${db.dateVersion}` } };
    db.writes.push(a.p_items);
    Object.assign(card, { status: 'done', version: card.version + 1 });
    return ok({ ok: true, replay: false, card: { ...card }, results: [] });
  }
  if (fn === 'admin_event_workspace_p5') {
    const s = db.series.find((x) => x.series_id === a.p_series_id);
    return ok({ series: { series: { id: a.p_series_id, name: s?.name, slug: 'x', format: 'recurring', version: 7, recurrence_rule: { mode: db.rule ?? 'weekly' }, default_venue_id: 'v1', default_description: 'Old words' },
      program: [{ day: { id: 'd' }, sections: [{ section: { id: 'x', kind: 'party' }, items: [{ item: { id: 'i', type: 'party', title: 'P', start_time: '19:00:00', end_time: '23:00:00' }, people: [] }] }] }] }, occurrences: [] });
  }
  if (fn === 'event_view_batch_p5' || fn === 'event_view_p5') {
    const view = (id: string) => ({ event: { venue_id: 'v1' }, occurrence: { id, date: id.slice(2), version: db.dateVersion }, schedule: { local_start_time: '19:00', local_end_time: '23:00' }, program: db.program });
    if (fn === 'event_view_p5') return ok(view(a.p_target.occurrence_id));
    return { data: null, error: { code: 'P0001', message: 'viewer_role_mismatch' } };
  }
  if (fn === 'get_organiser_venue_options_v1') return ok([{ id: 'v1', name: 'Sample Hall', city_name: 'London' }, { id: 'v2', name: 'Dance Loft', city_name: 'London' }]);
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
  db = { cards: [mk(C1), mk(C2, {}, { title: 'Sunday Social', dates: [{ date_start: '2027-01-10', year_printed: true }] })], series: [FRIDAY, OTHER], dateVersion: 3, holders: {}, writes: [], people: 0 };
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
    expect(JSON.stringify(db.writes)).not.toMatch(/47|pass|price/i);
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
  it.each<[string, object, boolean]>([
    ['nothing else on it', {}, true],
    ['a guest', { people: [{ name: 'Alex Example' }] }, false],
    ['a price', { price: { text: '12' } }, false],
    ['a date that is not on the calendar', { dates: [{ date_start: '2027-01-09', year_printed: true }] }, false],
    ['no date', { dates: [] }, false],
  ])('says everything matches only when it was all compared: %s', async (_n, e, all) => {
    db.cards = [mk(C1, {}, { start_time: '19:00', end_time: '23:00', ...e })];
    show(); await text(all ? /^Everything on the flyer matches the calendar/ : /^The time, venue and name we could read match/);
    expect(/Everything on the flyer matches/.test(document.body.textContent ?? '')).toBe(all);
  });
  it('another time on a date that is not on the calendar: it does not say the time matches, and the date picked then shows it', async () => {
    const other = { start_time: '21:00', end_time: null, dates: [{ date_start: '2027-01-09', year_printed: true }] };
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
    show(); await text(/^Not everything compared$/);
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
  it('pick by search: kept on the card, no "new event", then checked against it', async () => {
    show(); await tap(/Another event|Search your events/);
    expect(document.body.textContent).not.toMatch(/new event/i);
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

describe('every week', () => {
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
