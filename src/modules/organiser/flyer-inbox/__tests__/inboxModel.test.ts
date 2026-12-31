// @vitest-environment jsdom
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  rpc: vi.fn(), invoke: vi.fn(), sign: vi.fn(),
  admin: { isAdmin: true, isPending: false, isError: false, refetch: vi.fn(), signedIn: true },
  user: { id: 'u1' } as { id: string } | null,
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: h.rpc, functions: { invoke: h.invoke }, storage: { from: () => ({ createSignedUrls: h.sign }) } },
}));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => h.admin }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready' }) }));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: unknown }) => (h.user ? children : 'SIGN IN') }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: unknown }) => children }));

import { meta } from '../../../../../app/routes/account.flyer-inbox';
import InboxPage from '../InboxPage';
import { parseRead, toRow, type InboxCard } from '../inboxApi';
import { flyerChanges, matchFlyer, sameVenue, settleDates, type FlyerFacts, type MatchDate, type MatchSeries } from '../match';

vi.mock('../../../../../app/routes/catchall', () => ({ default: () => null }));
vi.mock('@/integrations/supabase/eagerAuthClient', () => ({}));

const NOW = new Date('2026-12-31T12:00:00Z');
const TODAY = '2026-12-31';
const on = (date: string, o: Partial<MatchDate> = {}): MatchDate =>
  ({ occurrence_id: `o-${date}`, date, start: '19:00', end: '23:00', cancelled: false, venue_name: 'Sample Hall', city: 'London', own_cover_url: null, ...o });
const S = (name: string, dates: MatchDate[], o: Partial<MatchSeries> = {}): MatchSeries =>
  ({ series_id: name, name, status: 'live', organisers: ['Example Dance Co'], venue_name: 'Sample Hall', city: 'London', dates, ...o });
const ALL = [
  S('Sunday Social', [on('2027-01-10'), on('2027-01-17', { cancelled: true })]),
  S('Friday Fusion', [on('2027-01-08'), on('2027-01-15')], { venue_name: 'Other Studio Rooms', organisers: ['Sample Socials'] }),
  S('Bachata Night North', [on('2027-01-07')]),
  S('Bachata Night South', [on('2027-01-07', { venue_name: 'Dance Loft Rooms' })], { venue_name: 'Dance Loft Rooms' }),
  S('No Dates Yet', []),
];
const F = (o: Partial<FlyerFacts> = {}): FlyerFacts => ({ title: null, organiser: null, venue: null, start: null, end: null, dates: [], yearGuessed: false, ...o });
const named = (f: Partial<FlyerFacts>) => { const m = matchFlyer(F(f), ALL, TODAY); return m.kind === 'sure' ? m.series.name : m.kind; };

describe('matchFlyer: an unsure match picks nothing', () => {
  it.each<[string, Partial<FlyerFacts>, string]>([
    ['same name', { title: 'SUNDAY SOCIAL!' }, 'Sunday Social'],
    ['longer name, right day and venue', { title: 'Sunday Social: Winter Edition', venue: 'The Sample Hall', dates: ['2027-01-10'] }, 'Sunday Social'],
    ['close name, nothing behind it', { title: 'Sunday Social Winter' }, 'unsure'],
    ['same name at another venue, on no known day', { title: 'Sunday Social', venue: 'Harbour Club', dates: ['2027-02-02'] }, 'unsure'],
    ['same name at another venue, on its own day', { title: 'Sunday Social', venue: 'Harbour Club', dates: ['2027-01-10'] }, 'Sunday Social'],
    ['same name, another organiser, nothing else', { title: 'Sunday Social', organiser: 'Someone Else' }, 'unsure'],
    ['two events fit', { title: 'Bachata Night', dates: ['2027-01-07'] }, 'unsure'],
    ['two events share a name, the full name says which', { title: 'Bachata Night South' }, 'Bachata Night South'],
    ['no name at all', { venue: 'Sample Hall' }, 'unsure'],
    ['an event with no dates', { title: 'No Dates Yet' }, 'No Dates Yet'],
    ['nothing like it', { title: 'Moonlight Kizomba' }, 'none'],
  ])('%s', (_n, facts, want) => expect(named(facts)).toBe(want));
  it.each<[string, string, string]>([
    ['Bachata Influence Edition 4', 'Bachata Influence Edition 3', 'unsure'],
    ['Tunisia Bachata Festival 2027', 'Tunisia Bachata Festival 2026', 'unsure'],
    ['Tunisia Bachata Festival 9 January 2027', 'Tunisia Bachata Festival 2026', 'unsure'],
    ['3rd Friday Social', '1st Friday Social', 'unsure'],
    ['Second Friday Social', 'First Friday Social', 'unsure'],
    ['Sample Fest Edition 4 May 2027', 'Sample Fest Edition 3 May 2027', 'unsure'],
    ['Sol y Mar 3', 'Sol y Mar 2', 'unsure'],
    ['Bachata Influence Edition 4', 'Bachata Influence Edition 4', 'sure'],
    ['Bachata Influence Edition 4 Party', 'Bachata Influence Edition 4', 'sure'],
    ['3rd Friday Social Party', '3rd Friday Social', 'sure'],
    ['Sunday Social Sat 19 Dec', 'Sunday Social', 'sure'],
    ['3rd Friday Social 19th December 8pm', '3rd Friday Social', 'sure'],
    ['Edition 3 Social, Dec 19th 2026, 8.30pm-2am', 'Edition 3 Social', 'sure'],
    ['Edition 3 Social 19-21 December', 'Edition 3 Social 19/12/2026 20:00', 'sure'],
  ])('numbers in names, all else the same: %s / %s', (title, name, want) => {
    const facts = F({ title, venue: 'Sample Hall', organiser: 'Example Dance Co', dates: ['2027-01-10'] });
    expect(matchFlyer(facts, [S(name, [on('2027-01-10')])], TODAY).kind).toBe(want);
    if (want === 'unsure') expect(matchFlyer(F({ title }), [S(name, [])], TODAY).kind).not.toBe('sure');
  });
  it('an empty calendar gives a new event', () => expect(matchFlyer(F({ title: 'Any' }), [], TODAY).kind).toBe('none'));
});

describe('days and differences', () => {
  it('puts a guessed year right, and leaves a printed one alone', () => {
    expect(settleDates(F({ dates: ['2026-01-10'], yearGuessed: true }), ALL[0], TODAY)).toEqual(['2027-01-10']);
    expect(settleDates(F({ dates: ['2026-01-03'], yearGuessed: true }), null, TODAY)).toEqual(['2027-01-03']);
    expect(settleDates(F({ dates: ['2026-12-20'], yearGuessed: true }), null, TODAY)).toEqual(['2026-12-20']);
    expect(settleDates(F({ dates: ['2026-01-10'] }), ALL[0], TODAY)).toEqual(['2026-01-10']);
  });
  it('knows one place by two spellings', () => {
    expect(sameVenue('The Sample Hall', 'Sample Hall, London')).toBe(true);
    expect(sameVenue('Hall', 'Sample Hall')).toBe(false);
    expect(sameVenue(null, 'Sample Hall')).toBeNull();
  });
  it('counts only what both sides know', () => {
    const day = on('2027-01-10');
    expect(flyerChanges(F(), ALL[0], day)).toEqual([]);
    expect(flyerChanges(F({ start: '19:00' }), ALL[0], { ...day, start: null })).toEqual([]);
    expect(flyerChanges(F({ title: 'Sunday Social', start: '20:00', end: '01:00', venue: 'Harbour Club' }), ALL[0], day)).toEqual(['time', 'venue']);
  });
});

const ev = (o: Record<string, unknown> = {}) => ({
  kind: 'one_off', title: 'Sunday Social', start_time: '19:00', end_time: '23:00', venue_name: 'Sample Hall',
  dates: [{ date_start: '2027-01-10', date_end: null, year_printed: true, weekday_printed: 'Sunday', recurrence_text: null }], ...o,
});
const read = (o: Record<string, unknown> = {}) => ({ kind: o.kind ?? 'one_off', events: [ev(o)] });
const card = (o: Partial<InboxCard> = {}): InboxCard => ({
  id: 'c1', status: 'ready', image_paths: ['u1/a.jpg'], words: null, read: read(), picked: {}, version: 1,
  created_at: '2026-12-31T09:00:00Z', updated_at: '2026-12-31T11:59:00Z', ...o,
});
const dates = (...d: string[]) => d.map((x) => ({ date_start: x, year_printed: true }));
const row = (o: Partial<InboxCard>) => toRow(card(o), ALL, NOW);

describe('toRow: every card shape gives one drawn row', () => {
  it.each<[string, Partial<InboxCard>, string, string, string, string]>([
    ['same as the calendar', {}, 'Sunday Social', 'Sun 10 Jan', 'New picture, nothing else differs', 'grn'],
    ['no picture', { image_paths: [] }, 'Sunday Social', 'Sun 10 Jan', 'Nothing differs', 'grn'],
    ['a price is never called the same', { read: read({ price: { amount_pence: 1200, currency: 'GBP' } }) }, 'Sunday Social', 'Sun 10 Jan', 'New picture, not everything compared', ''],
    ['class times are never called the same', { read: read({ sessions: [{ type: 'class' }] }) }, 'Sunday Social', 'Sun 10 Jan', 'New picture, not everything compared', ''],
    ['on the flyer, cancelled on the calendar', { read: read({ dates: dates('2027-01-17') }) }, 'Sunday Social', 'Sun 17 Jan', 'Flyer says it is on', 'amb'],
    ['weekly since September', { read: read({ kind: 'weekly', dates: dates('2026-09-06') }) }, 'Sunday Social', 'Sundays', 'New picture, nothing else differs', 'grn'],
    ['a festival that has started', { read: read({ kind: 'festival', dates: [{ date_start: '2026-12-30', date_end: '2027-01-10', year_printed: true }] }) }, 'Sunday Social', 'Wed 30 Dec', 'New picture, nothing else differs', 'grn'],
    ['one difference', { read: read({ start_time: '20:00' }) }, 'Sunday Social', 'Sun 10 Jan', '1 thing differs', 'amb'],
    ['three differences', { read: read({ title: 'Sunday Social Party', start_time: '20:00', venue_name: 'Harbour Club', organiser_text: 'Example Dance Co' }) }, 'Sunday Social', 'Sun 10 Jan', '3 things differ', 'amb'],
    ['cancelled', { read: read({ kind: 'cancelled' }) }, 'Sunday Social', 'Sun 10 Jan', 'Flyer says cancelled', 'red'],
    ['moved', { read: read({ kind: 'moved', moved_from: '2027-01-10', moved_to: '2027-01-30' }) }, 'Sunday Social', 'Sun 10 Jan', 'Flyer says moved to Sat 30 Jan', 'red'],
    ['moved, day not read', { read: read({ kind: 'moved' }) }, 'Sunday Social', 'Sun 10 Jan', 'Flyer says moved', 'red'],
    ['day not on the calendar', { read: read({ dates: dates('2027-01-11') }) }, 'Sunday Social', 'Mon 11 Jan', 'Not on the calendar', 'amb'],
    ['weekly, no day printed', { read: read({ kind: 'weekly', dates: [{ weekday_printed: 'Sundays' }] }) }, 'Sunday Social', 'Sundays', 'New picture, nothing else differs', 'grn'],
    ['known event, no day at all', { read: read({ dates: [] }) }, 'Sunday Social', 'Shared today', 'Which date is it?', 'amb'],
    ['guests for many dates', { read: read({ dates: [], date_guests: [{ date: '2027-01-10', names: ['A'] }, { date: '2027-01-17', names: ['B'] }] }) }, 'Sunday Social', '2 dates on one poster', 'Guests for 2 dates', ''],
    ['many events', { read: { kind: 'one_off', events: [ev(), ev({ title: 'Other' })] } }, 'Sunday Social', '2 events on one poster', 'Do them one at a time', ''],
    ['a later event is cancelled', { read: { kind: 'cancelled', events: [ev({ title: 'Other' }), ev({ kind: 'cancelled' })] } }, 'Sunday Social', '2 events on one poster', 'Flyer says cancelled', 'red'],
    ['new event', { read: read({ title: 'Moonlight Kizomba', venue_name: null, dates: dates('2027-01-16') }) }, 'Moonlight Kizomba', 'Sat 16 Jan', 'New event', ''],
    ['unsure', { read: read({ title: 'Bachata Night', venue_name: null, dates: dates('2027-01-07') }) }, 'Bachata Night', 'Thu 7 Jan', 'Which event is it?', 'amb'],
    ['read is null', { read: null }, 'Shared picture', 'Shared today', 'Could not read it: you choose', 'amb'],
    ['read has no events', { read: { kind: 'not_enough' } }, 'Shared picture', 'Shared today', 'Could not read it: you choose', 'amb'],
    ['read failed, words only', { status: 'failed', image_paths: [], created_at: '2026-12-29T09:00:00Z' }, 'Shared message', 'Shared Tue 29 Dec', 'Could not read it: you choose', 'amb'],
    ['reading', { status: 'reading', read: null, created_at: '2026-12-31T11:59:30Z' }, 'New flyer', 'Shared just now', 'Reading, about a minute', ''],
  ])('%s', (_n, c, name, date, what, tone) => expect(row(c)).toMatchObject({ name, date, what, tone }));

  it('badges: date passed, and cancelled on the calendar', () => {
    expect(row({ read: read({ dates: dates('2026-12-20') }) })).toMatchObject({ passed: true, what: '' });
    expect(row({ read: read({ dates: [{ date_start: '2026-12-30', date_end: '2027-01-02', year_printed: true }] }) }).passed).toBe(false);
    expect(row({ read: read({ dates: dates('2027-01-17') }) })).toMatchObject({ cancelled: true, passed: false });
    expect(row({}).cancelled).toBe(false);
  });
  it('reading for over 3 minutes is stuck', () => {
    expect(row({ status: 'reading', updated_at: '2026-12-31T11:57:30Z' }).kind).toBe('reading');
    expect(row({ status: 'reading', updated_at: '2026-12-31T11:56:59Z' }).kind).toBe('stuck');
  });
  it('without the calendar no event is picked', () => expect(toRow(card(), null, NOW).what).toBe('Which event is it?'));
  it.each([null, 3, 'x', [], {}, { events: null }, { events: [null, 4] }, { events: [{}] }, { events: [{ dates: 'x', date_guests: [null], start_time: 7, title: {}, price: 'x', people: null }] }])(
    'never throws on %j', (raw) => { expect(() => parseRead(raw)).not.toThrow(); expect(row({ read: raw }).what).toBeTruthy(); });
});

// ---- the page ------------------------------------------------------------------------

const fresh = (o: Partial<InboxCard> = {}) => card({ created_at: new Date().toISOString(), updated_at: new Date().toISOString(), read: null, ...o });
let cards: InboxCard[];
let save: (a: { p_id: string; p_expected_version: number; p_status: string }) => unknown;
let listError: unknown;
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);
const show = (entry = '/account/flyer-inbox') => render(createElement(QueryClientProvider, { client: new QueryClient() },
  createElement(MemoryRouter, { initialEntries: [entry] }, createElement(InboxPage))));

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  window.scrollTo = vi.fn() as never;
  Object.assign(h.admin, { isAdmin: true, isPending: false, isError: false });
  h.user = { id: 'u1' };
  cards = [fresh()];
  listError = null;
  save = (a) => ({ ok: true, card: fresh({ id: a.p_id, status: a.p_status as InboxCard['status'], version: a.p_expected_version + 1 }) });
  h.sign.mockImplementation(async (p: string[]) => ({ data: p.map((path) => ({ path, signedUrl: `https://signed/${path}`, error: null })), error: null }));
  h.rpc.mockImplementation(async (fn: string, a: never) => {
    if (fn === 'flyer_inbox_list_v1') return listError ? { data: null, error: listError } : { data: { ok: true, to_check: cards.length, cards }, error: null };
    if (fn === 'flyer_inbox_match_v1') return { data: { ok: true, series: ALL }, error: null };
    return { data: save(a), error: null };
  });
});
afterEach(cleanup);

describe('the page', () => {
  it('has its own noindex route', () => {
    expect(JSON.stringify((meta as unknown as () => unknown)())).toContain('noindex');
  });
  it('signed out and not admin: no inbox call is made', async () => {
    h.user = null;
    show();
    expect(screen.queryByTestId('inbox-no-access')).toBeNull();
    cleanup();
    h.user = { id: 'u1' };
    h.admin.isAdmin = false;
    show();
    expect(screen.getByTestId('inbox-no-access')).toBeTruthy();
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('a refusal from the server is no access, not an error', async () => {
    listError = { code: '42501', message: 'permission_denied' };
    show();
    expect(await screen.findByTestId('inbox-no-access')).toBeTruthy();
  });
  it('keeps the server order, counts without the card being read, and signs the picture', async () => {
    cards = [fresh({ id: 'a', read: read({ kind: 'cancelled' }) }), fresh({ id: 'b' }), fresh({ id: 'c', status: 'reading', image_paths: [] })];
    show();
    const rows = await screen.findAllByTestId('inbox-row');
    expect(rows.map((r) => r.dataset.kind)).toEqual(['event', 'unread', 'reading']);
    expect(screen.getByText('2 to check.')).toBeTruthy();
    expect(within(rows[2]).queryByRole('button')).toBeNull();
    await waitFor(() => expect(rows[0].querySelector('img')?.getAttribute('src')).toBe('https://signed/u1/a.jpg'));
  });
  it('empty inbox', async () => {
    cards = [];
    show();
    expect((await screen.findByTestId('inbox-empty')).textContent).toContain('All checked');
  });
  it('no signal: an error with a retry that works', async () => {
    listError = { message: 'Failed to fetch' };
    show();
    await screen.findByTestId('inbox-error', {}, { timeout: 4000 });
    listError = null;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('inbox-row')).toBeTruthy();
  });
  it('bin, still there after a reload, then undo with the new version', async () => {
    save = (a) => { cards = a.p_status === 'binned' ? [] : [fresh({ version: 3 })]; return { ok: true, card: fresh({ status: a.p_status as never, version: a.p_expected_version + 1 }) }; };
    show();
    const bin = await screen.findByRole('button', { name: /^Bin / });
    fireEvent.click(bin);
    fireEvent.click(bin);
    await screen.findByTestId('inbox-binned');
    expect(calls('flyer_inbox_save_v1')).toHaveLength(1);
    expect(await screen.findByTestId('inbox-empty')).toBeTruthy();
    cleanup();
    show();
    fireEvent.click(await screen.findByRole('button', { name: /^Undo/ }));
    expect(await screen.findByTestId('inbox-row')).toBeTruthy();
    expect(screen.queryByTestId('inbox-binned')).toBeNull();
    expect(calls('flyer_inbox_save_v1')[1][1]).toMatchObject({ p_expected_version: 2, p_status: 'ready' });
  });
  it('bin with an old version: refused, the row reloads and says so', async () => {
    const latest = fresh({ version: 5, read: read({ kind: 'cancelled' }) });
    save = () => { cards = [latest]; return { ok: false, reason: 'stale_version', card: latest }; };
    show();
    fireEvent.click(await screen.findByRole('button', { name: /^Bin / }));
    expect((await screen.findByRole('alert')).textContent).toContain('it was not binned');
    expect(screen.getByText('Flyer says cancelled')).toBeTruthy();
    expect(screen.queryByTestId('inbox-binned')).toBeNull();
  });
  it('a card that is gone leaves the list', async () => {
    save = () => { cards = []; return { ok: false, reason: 'not_found' }; };
    show();
    fireEvent.click(await screen.findByRole('button', { name: /^Bin / }));
    expect(await screen.findByText(/no longer waiting/)).toBeTruthy();
    expect(screen.queryByTestId('inbox-row')).toBeNull();
  });
  it('a stuck card: Try again calls the reader, and a failure is said on the row', async () => {
    cards = [fresh({ status: 'reading', updated_at: new Date(Date.now() - 200_000).toISOString() })];
    h.invoke.mockResolvedValue({ data: null, error: new Error('404') });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect((await screen.findByRole('alert')).textContent).toContain('it could not be read');
    expect(h.invoke).toHaveBeenCalledWith('flyer-inbox-read', { body: { card_id: 'c1', today: expect.stringMatching(/^\d{4}-\d\d-\d\d$/) } });
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
  it('Show more with no signal keeps the rows and the Undo list, then works', async () => {
    cards = Array.from({ length: 50 }, (_, i) => fresh({ id: `p${i}` }));
    let down = true;
    h.rpc.mockImplementation(async (fn: string, a: { p_offset: number }) => {
      if (fn !== 'flyer_inbox_list_v1') return { data: { ok: true, series: ALL }, error: null };
      if (a.p_offset === 0) return { data: { ok: true, to_check: 51, cards }, error: null };
      return down ? { data: null, error: { message: 'Failed to fetch' } } : { data: { ok: true, to_check: 51, cards: [fresh({ id: 'last' })] }, error: null };
    });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    const note = await screen.findByTestId('inbox-refresh-error', {}, { timeout: 4000 });
    expect(screen.getAllByTestId('inbox-row')).toHaveLength(50);
    down = false;
    fireEvent.click(within(note).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getAllByTestId('inbox-row')).toHaveLength(51));
  });
  it('comes back at the same place', async () => {
    sessionStorage.setItem('flyer-inbox:u1', JSON.stringify({ pages: 1, y: 640, binned: [{ id: 'old', day: '2000-01-01', version: 2, picked: {}, name: 'Old', title: '', picture: null }] }));
    show();
    await screen.findByTestId('inbox-row');
    expect(window.scrollTo).toHaveBeenCalledWith(0, 640);
    expect(screen.queryByTestId('inbox-binned')).toBeNull(); // binned on another day
  });
});
