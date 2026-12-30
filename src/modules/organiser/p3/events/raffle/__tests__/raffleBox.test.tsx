// @vitest-environment jsdom
// Admin editor job 3: the one raffle box. Every control sends its one real command and shows the server's answer.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const idle = { data: undefined as unknown, isPending: true, isError: false, fetchStatus: 'idle', refetch: () => undefined as unknown };
  return { rpc: vi.fn(), idle, home: idle, ws: idle, types: idle, look: false };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserLookNight' ? h.look : Reflect.get(t, k)) }) };
});
// The Raffle screen's shell: the event is s1 and the next class is class 3.
vi.mock('../../../screens/EventPage', () => ({ WorkspaceGate: ({ children }: { children: (ws: unknown) => unknown }) => children({ series: { id: 's1', name: 'Course' }, dates: [] }) }));
vi.mock('../../../r4/EventChoice', () => ({ useEventChoice: () => ({ rows: [], page: null, today: '2026-12-28' }) }));
vi.mock('../../../r4/r4Nights', async (orig) => ({ ...((await orig()) as object), nightsOfChoice: () => [{ seriesId: 's1', date: '2027-01-19', dayLabel: 'x', moreDates: 7 }] }));
vi.mock('../../../data/useP3Data', async (orig) => ({ ...((await orig()) as object), useP3Home: () => h.home }));
vi.mock('../../../../shared/runCommands', async (orig) => ({ ...((await orig()) as object), fetchEventWorkspace: () => Promise.resolve(h.ws.data) }));
vi.mock('../../../../tickets/ticketsApi', async (orig) => ({ ...((await orig()) as object), fetchManagedTypes: () => Promise.resolve(h.types.data) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-28' }));
import { MemoryRouter } from 'react-router-dom';
import { RaffleBox } from '../RaffleBox';
import { RaffleSheet } from '../RaffleSheet';
import { R4Raffle } from '../../../r4/R4Raffle';
import { fetchRaffleNights, raffleNightsQueryKey } from '../raffleApi';
import { confirmOf, courseStop, parseRead, raffleNightsFor, story, type RaffleRead } from '../raffleModel';
import type { Night } from '../../eventsModel';

const READ = 'organiser_raffle_nights_v1';
const night = (id: string, date: string, over: Record<string, unknown> = {}) => ({ occurrence_id: id, date, chip: 'open', raffle_on: true, can_set: true, winner_role: null, winners_count: 2, entries_count: 0, ...over });
const read = (over: Record<string, unknown> = {}) => ({ ok: true, series_id: 's1', role: 'admin', can_edit: true, series_raffle_enabled: true, series_raffle_locked: false, series_raffle_audience: 'new_only', series_raffle_audience_admin_set: false, nights: [night('later', '2027-01-08'), night('n1', '2027-01-01'), night('old', '2026-12-18', { chip: 'past' })], ...over });
type Ans = { data?: unknown; error?: { message: string } | null } | Error | Promise<unknown>;
const serve = (data: unknown, ans: Ans = { data: { ok: true } }) => h.rpc.mockImplementation((fn: string) => {
  if (fn === READ) return Promise.resolve({ data, error: null });
  return ans instanceof Error ? Promise.reject(ans) : ans instanceof Promise ? ans : Promise.resolve({ data: null, error: null, ...ans });
});
const writes = () => h.rpc.mock.calls.filter((c) => c[0] !== READ);
let qc: QueryClient;
const wrap = (isAdmin = true) => { qc = new QueryClient({ defaultOptions: { queries: { retry: false } } }); return render(<QueryClientProvider client={qc}><RaffleBox seriesId="s1" isAdmin={isAdmin} /></QueryClientProvider>); };
const tap = (id: string) => fireEvent.click(screen.getByTestId(id));
const alertText = async () => (await screen.findByRole('alert')).textContent;

beforeEach(() => { h.rpc.mockReset(); h.home = h.idle; h.ws = h.idle; h.types = h.idle; h.look = false; });
afterEach(cleanup);

const OFF = () => { fireEvent.click(screen.getByText('Off')); fireEvent.click(screen.getByText('Turn off')); };
const WIN = () => { fireEvent.click(screen.getByLabelText('One more')); fireEvent.click(screen.getByLabelText('One more')); tap('raffle-winners-save'); };
const CONTROLS: [string, () => void, string, Record<string, unknown>][] = [
  ['switch', OFF, 'organiser_raffle_series_set_v1', { p_series_id: 's1', p_enabled: false }],
  ['who can win', () => tap('raffle-audience-anyone'), 'organiser_raffle_audience_set_v1', { p_series_id: 's1', p_audience: 'anyone' }],
  ['role', () => tap('raffle-role-leader'), 'organiser_raffle_night_role_set_v1', { p_occurrence_id: 'n1', p_role: 'leader' }],
  ['winners', WIN, 'organiser_raffle_night_winners_set_v1', { p_occurrence_id: 'n1', p_count: 4 }],
  ['lock', () => tap('raffle-lock-go'), 'admin_raffle_series_lock_set_v1', { p_series_id: 's1', p_locked: true }],
];

describe('raffle box: every control sends its one command', () => {
  it.each(CONTROLS)('%s: once, exact args, even on a second tap while saving', async (name, act, fn, args) => {
    let done: (v: unknown) => void = () => undefined;
    serve(read(), new Promise((r) => { done = r; }));
    wrap();
    await screen.findByTestId('raffle-box');
    act();
    // the second tap, while the first save runs
    if (name === 'winners') tap('raffle-winners-save'); else if (name === 'switch') fireEvent.click(screen.getByText('Off')); else act();
    await waitFor(() => expect(writes()).toEqual([[fn, args]]));
    done({ data: { ok: true }, error: null });
    await waitFor(() => expect(h.rpc.mock.calls.filter((c) => c[0] === READ)).toHaveLength(2));
    expect(writes()).toHaveLength(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it.each(CONTROLS)('%s: no signal says not saved', async (_n, act) => {
    serve(read(), new Error('Failed to fetch'));
    wrap();
    await screen.findByTestId('raffle-box');
    act();
    expect(await alertText()).toBe('Not saved. Your choices are still here.');
  });
  it('has no control outside the mapped ones', async () => {
    serve(read());
    wrap();
    const box = await screen.findByTestId('raffle-box');
    expect([...box.querySelectorAll('button')].map((b) => b.getAttribute('data-testid') ?? b.getAttribute('aria-label') ?? b.textContent)).toEqual(
      ['On', 'Off', 'raffle-audience-new_only', 'raffle-audience-anyone', 'raffle-role-anyone', 'raffle-role-leader', 'raffle-role-follower', 'One less', 'One more', 'raffle-lock-go']);
    expect(box.querySelector('input')).toBeNull();
  });
});

describe('raffle box: refusals', () => {
  it.each([
    ['holds_locked_win', 'A winner has a place on a coming event, so you cannot switch it off. Message us.'],
    ['raffle_locked', 'Bachata Calendar has locked this raffle. Message us to change it. Nothing was changed.'],
    ['view_only', 'Only an owner or manager can do this: ask an owner. Nothing was changed.'],
    ['not_authorised', 'You no longer have access to this event. Nothing was changed.'],
  ])('switch, %s', async (reason, words) => {
    serve(read(), { data: { ok: false, reason } });
    wrap();
    await screen.findByTestId('raffle-box');
    OFF();
    expect(await alertText()).toBe(words);
  });
  it.each([
    ['raffle_locked: the raffle for this event is locked', 'Bachata Calendar has locked this raffle. Message us to change it. Nothing was changed.'],
    ['night_past: this night has already finished', 'This event has passed. Nothing was changed.'],
    ['below_locked: this night already has 2 winners', 'This night already has 2 winners'],
    ['invalid_count: winners must be 1 to 10', 'Winners must be 1 to 10'],
    ['permission_denied: only an owner', 'Only an owner can change this. Ask an owner. Nothing was changed.'],
  ])('winners, %s: words shown, chosen count kept', async (message, words) => {
    serve(read(), { error: { message } });
    wrap();
    await screen.findByTestId('raffle-box');
    WIN();
    expect(await alertText()).toBe(words);
    expect(screen.getByTestId('raffle-winners-n').textContent).toBe('4');
    expect(screen.getByTestId('raffle-winners-save')).toBeTruthy();
  });
});

describe('raffle box: who sees what', () => {
  it('lock reads the raffle again through its query key', async () => {
    serve(read({ series_raffle_locked: true }), { data: { ok: true, raffle_locked: false } });
    wrap();
    await screen.findByTestId('raffle-box');
    const inv = vi.spyOn(qc, 'invalidateQueries');
    expect(screen.getByTestId('raffle-series-unlock-first').textContent).toBe('Unlock the raffle first');
    expect(screen.getByTestId('raffle-next-locked').textContent).toBe('Unlock the raffle first');
    expect((screen.getByTestId('raffle-role-leader') as HTMLButtonElement).disabled).toBe(true);
    tap('raffle-lock-go');
    await waitFor(() => expect(inv).toHaveBeenCalledWith({ queryKey: raffleNightsQueryKey('s1') }));
    expect(writes()).toEqual([['admin_raffle_series_lock_set_v1', { p_series_id: 's1', p_locked: false }]]);
  });
  it.each([['owner', true], ['manager', false], ['contributor', false]])('%s: no lock; role and winners only for an owner', async (role, night1) => {
    serve(read({ role, can_edit: role !== 'contributor' }));
    wrap(false);
    await screen.findByTestId('raffle-box');
    expect(screen.queryByTestId('raffle-lock')).toBeNull();
    expect(!!screen.queryByTestId('raffle-next')).toBe(night1);
    expect((screen.getByText('Off') as HTMLButtonElement).disabled).toBe(!night1);
  });
  it('an owner of a locked raffle is told to message us', async () => {
    serve(read({ role: 'owner', series_raffle_locked: true }));
    wrap(false);
    expect((await screen.findByTestId('raffle-series-locked-on')).textContent).toContain('Bachata Calendar has locked this raffle.');
    expect(screen.queryByText('Unlock the raffle first')).toBeNull();
  });
  it('who can win set by us: greyed words, no control', async () => {
    serve(read({ series_raffle_audience_admin_set: true }));
    wrap();
    expect((await screen.findByTestId('raffle-audience-set')).textContent).toBe('New people only. Set in the raffle list');
    expect(screen.queryByTestId('raffle-audience-anyone')).toBeNull();
  });
  it.each([['raffle off', { series_raffle_enabled: false, nights: [night('n1', '2027-01-01', { raffle_on: false, chip: 'closed' })] }], ['no dates', { nights: [] }], ['only past dates', { nights: [night('o', '2026-12-01', { chip: 'past' })] }]])('%s: no next-event part', async (_n, over) => {
    serve(read(over));
    wrap();
    await screen.findByTestId('raffle-box');
    expect(screen.queryByTestId('raffle-next')).toBeNull();
  });
  it('not a member: no box. Loading says so', async () => {
    serve({ ok: false, reason: 'not_authorised' });
    const { container } = wrap(false);
    expect(container.textContent).toBe('Loading the raffle...');
    await waitFor(() => expect(container.innerHTML).toBe(''));
  });
});

// ---- A course: the prize is class 1 only -------------------------------------------------------------------------
const answered = (data: unknown) => ({ ...h.idle, data, isPending: false });
const homeOf = (format: string, id = 's1') => answered({ today: '2026-12-28', organisers: [{ id: 'o', name: 'Page', role: 'owner', series: [{ id, name: 'Course', format, category: 'class', lifecycle_status: 'live', next_dates: [], upcoming_count: 8 }] }] });
const CLASS_DATES = ['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26', '2027-02-02', '2027-02-09', '2027-02-16', '2027-02-23'];
const classes = (first: Record<string, unknown> = {}, dates = CLASS_DATES) => dates.map((d, i) => night(`c${i + 1}`, d, { start_local: `${d}T19:30:00`, ...(i === 0 ? first : {}) }));
const WON = { chip: 'drawn', locked: true, entries_count: 1, can_set: false, winner: { first_name: 'Ana' }, winners: [{ first_name: 'Ana', win_id: 'w1' }] };
const okRead = (nights: unknown[]): RaffleRead => { const r = parseRead(read({ nights })); if (r.kind !== 'ok') throw new Error('refused'); return r.read; };
const ids = (nights: unknown[], isCourse = true) => raffleNightsFor(okRead(nights), isCourse).map((n) => n.occurrenceId);
const course = (nights: unknown[], over: Record<string, unknown> = {}, series: Record<string, unknown> = { passes: [{ kind: 'course', price: 80 }], payment_methods: 'cash' }) => {
  h.home = homeOf('course'); h.ws = answered({ series }); h.types = answered({ types: [] });
  serve(read({ role: 'owner', nights, ...over }));
};
const FREE = { passes: [], payment_methods: 'free' };
const nightRow = (date: string): Night => ({ key: 'k', seriesId: 's1', name: 'Course', date, dayLabel: date, sub: '', status: 'live', cancel: { ok: true, why: null }, canEdit: true, canDelete: false, moreDates: 7, openId: 's1' }) as unknown as Night;
const wrapUi = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('course: which dates have a raffle', () => {
  const past = ['2026-12-01', '2026-12-08', '2026-12-15', '2027-01-05'];
  it.each([
    ['8 classes: class 1 only', classes(), ['c1']],
    ['class 1 cancelled: none, never class 2', classes({ chip: 'cancelled' }), []],
    ['class 1 started, no winner: still class 1 only', classes({ chip: 'past' }, past), ['c1']],
    ['a past class with a winner stays', classes({ chip: 'past' }, past).map((n, i) => (i === 1 ? { ...n, ...WON } : n)), ['c1', 'c2']],
    ['a coming class 3 with an old winner is not a raffle', classes().map((n, i) => (i === 2 ? { ...n, ...WON } : n)), ['c1']],
    ['no dates', [], []],
  ])('%s', (_n, nights, want) => { expect(ids(nights)).toEqual(want); });
  it('a weekly event still has every date', () => { expect(ids(classes(), false)).toHaveLength(8); });
  it('the read, and its stored answer, keep all 8 classes for attendance', async () => {
    course(classes());
    const direct = await fetchRaffleNights('s1');
    expect(direct.kind === 'ok' && direct.read.nights).toHaveLength(8);
    wrap(false);
    await screen.findByTestId('raffle-next');
    expect((qc.getQueryData(raffleNightsQueryKey('s1')) as { read: RaffleRead }).read.nights).toHaveLength(8);
  });
  it('why a date has none', () => {
    const r = okRead(classes());
    expect(courseStop(r, r.nights[0], false)).toBeNull();
    expect(courseStop(r, r.nights[2], false)).toBe('The free class is class 1 only.');
    const gone = okRead(classes({ chip: 'cancelled' }));
    expect(courseStop(gone, null, false)).toBe('Class 1 is cancelled, so this course has no free class.');
    const started = okRead(classes({ chip: 'open' }, past));
    expect(courseStop(started, started.nights[0], false)).toBe('Class 1 has started, so nobody can win it now.');
  });
  it('words: the rule, the winner, the question; a weekly event keeps its own', () => {
    const n = okRead(classes()).nights[0];
    expect(story(n, true).body).toBe('Winners can pick class 1 only, until it starts. One free class per course.');
    expect(story(okRead(classes(WON)).nights[0], true).body).toBe('Ana has a free place at class 1, Tuesday 5 January.');
    expect(confirmOf('open', n, true).body.join(' ')).not.toMatch(/every event/);
    expect(story(n).body).toBe('Dancers enter once and are in for every event. We pick 2 winners for this event.');
  });
});

describe('course: the raffle box', () => {
  it('one raffle on class 1, one winner: no plus and minus', async () => {
    course(classes());
    wrap(false);
    expect((await screen.findByTestId('raffle-next')).textContent).toContain('Class 1: Tuesday 5 January');
    expect(screen.queryByLabelText('One more')).toBeNull();
    expect(screen.getByTestId('raffle-series-hint').textContent).toBe('Winners can pick class 1 only, until it starts. One free class per course.');
  });
  it('a weekly event is as before', async () => {
    h.home = homeOf('recurring');
    serve(read());
    wrap();
    expect((await screen.findByTestId('raffle-next')).textContent).toContain('Next event: Friday 1 January');
    expect(screen.getByLabelText('One more')).toBeTruthy();
    expect(screen.queryByTestId('raffle-course-line')).toBeNull();
  });
  it('not known yet: loading, never every class. No row on home: not a course', async () => {
    serve(read({ nights: classes() }));
    h.home = { ...h.idle, fetchStatus: 'fetching' };
    const { unmount } = wrap(false);
    await waitFor(() => expect(h.rpc).toHaveBeenCalled());
    expect(screen.getByTestId('raffle-box-loading')).toBeTruthy();
    unmount();
    h.home = homeOf('course', 'other');
    wrap();
    expect((await screen.findByTestId('raffle-next')).textContent).toContain('Next event');
  });
  it('home did not load: the error with Try again, which asks home again', async () => {
    serve(read({ nights: classes() }));
    const refetch = vi.fn();
    h.home = { ...h.idle, isPending: false, isError: true, refetch };
    wrap(false);
    await screen.findByTestId('raffle-box-error');
    fireEvent.click(screen.getByText('Try again'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
  it('dancers in the draw but no winner yet: Off stays open', async () => {
    course(classes({ entries: 3, locked: true, chip: 'locked' }));
    wrap(false);
    await screen.findByText('Off');
    expect(screen.queryByTestId('raffle-series-held')).toBeNull();
    expect((screen.getByText('Off') as HTMLButtonElement).disabled).toBe(false);
  });
  it('a winner: their line, and Off is greyed with the reason', async () => {
    course(classes(WON));
    wrap(false);
    expect((await screen.findByTestId('raffle-course-line')).textContent).toBe('Ana has a free place at class 1, Tuesday 5 January');
    expect(screen.getByTestId('raffle-series-held').textContent).toContain('A winner has a free class coming up, so you cannot switch it off yet.');
    expect((screen.getByText('Off') as HTMLButtonElement).disabled).toBe(true);
  });
  it.each([['holds_locked_win', 'A winner has a free class coming up, so you cannot switch it off yet.'], ['view_only', 'Only the page owner can do this.']])('Off refused, %s', async (reason, words) => {
    course(classes());
    h.rpc.mockImplementation((fn: string) => Promise.resolve({ data: fn === READ ? read({ role: 'owner', nights: classes() }) : { ok: false, reason }, error: null }));
    wrap(false);
    await screen.findByTestId('raffle-box');
    OFF();
    expect(await alertText()).toBe(words);
  });
  it('a manager (can_edit true) sees who can, and cannot switch', async () => {
    course(classes(), { role: 'manager', can_edit: true });
    wrap(false);
    expect((await screen.findByTestId('raffle-series-owner-only')).textContent).toBe('Only the page owner can do this.');
    expect((screen.getByText('Off') as HTMLButtonElement).disabled).toBe(true);
  });
  it.each([['class 1 cancelled', { chip: 'cancelled' }, 'Class 1 is cancelled, so this course has no free class.']])('%s: says so, no class 2', async (_n, first, words) => {
    course(classes(first));
    wrap(false);
    expect((await screen.findByTestId('raffle-course-line')).textContent).toBe(words);
    expect(screen.queryByTestId('raffle-next')).toBeNull();
  });
});

describe('course: free', () => {
  it.each([['the free way to pay', FREE], ['every price is 0', { passes: [{ kind: 'course', price: 0 }], payment_methods: null }]])('%s, raffle off: no switch', async (_n, series) => {
    course(classes(), { series_raffle_enabled: false }, series);
    wrap(false);
    expect((await screen.findByTestId('raffle-free-course')).textContent).toBe('A free course has no raffle.');
    expect(screen.queryByTestId('raffle-series-switch')).toBeNull();
    expect(screen.queryByTestId('raffle-next')).toBeNull();
  });
  it('raffle on: it can only be switched Off', async () => {
    course(classes(), {}, FREE);
    wrap(false);
    await screen.findByTestId('raffle-series-switch');
    expect(screen.queryByTestId('raffle-audience')).toBeNull();
    OFF();
    await waitFor(() => expect(writes()).toEqual([['organiser_raffle_series_set_v1', { p_series_id: 's1', p_enabled: false }]]));
  });
  it.each([['no price yet', { passes: null, payment_methods: null }, []], ['a paid ticket', FREE, [{ basePricePence: 1000 }]]])('%s is not free: the switch shows', async (_n, series, types) => {
    course(classes(), { series_raffle_enabled: false }, series);
    h.types = answered({ types });
    wrap(false);
    expect(await screen.findByTestId('raffle-series-switch')).toBeTruthy();
  });
});

describe.each([['old look', false], ['Timeline look', true]])('course: the Raffle screen, %s', (_look, on) => {
  const open = () => { h.look = on; wrapUi(<R4Raffle />); };
  it('shows class 1 although class 3 is next, and lists no other class', async () => {
    course(classes());
    open();
    expect((await screen.findByTestId('r4-raffle-story')).textContent).toContain('Winners can pick class 1 only, until it starts.');
    expect(screen.getByTestId('r4-raffle-when').textContent).toMatch(/5 Jan/);
    if (on) expect([...screen.getByTestId('r4-raffle-nights').querySelectorAll('li')].map((l) => l.getAttribute('data-date'))).toEqual(['2027-01-05']);
    fireEvent.click(screen.getByTestId('r4-raffle-action'));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(screen.queryByTestId('raffle-sheet-course')).toBeNull();
  });
  it('a winner on class 1 is named', async () => {
    course(classes(WON));
    open();
    expect((await screen.findByTestId('r4-raffle-story')).textContent).toContain('Ana has a free place at class 1, Tuesday 5 January.');
  });
  it('class 1 cancelled, or a free course: the reason and no button', async () => {
    course(classes({ chip: 'cancelled' }));
    open();
    expect((await screen.findByTestId('r4-raffle-course')).textContent).toBe('Class 1 is cancelled, so this course has no free class.');
    expect(screen.queryByTestId('r4-raffle-action')).toBeNull();
    cleanup();
    course(classes({ raffle_on: false, chip: 'closed' }), { series_raffle_enabled: false }, FREE);
    open();
    expect((await screen.findByTestId('r4-raffle-course')).textContent).toBe('A free course has no raffle.');
    expect(screen.queryByTestId('r4-raffle-action')).toBeNull();
  });
  it('a weekly event still lists its dates', async () => {
    h.home = homeOf('recurring');
    serve(read({ nights: classes() }));
    open();
    expect((await screen.findByTestId('r4-raffle-story')).textContent).toContain('Dancers enter once and are in for every event.');
    if (on) expect(screen.getByTestId('r4-raffle-nights').querySelectorAll('li')).toHaveLength(8);
  });
});

describe('course: the sheet of one class', () => {
  it('class 3: the free class is class 1 only, and no raffle button', async () => {
    course(classes());
    wrapUi(<RaffleSheet night={nightRow(CLASS_DATES[2])} onClose={() => {}} />);
    expect((await screen.findByTestId('raffle-sheet-course')).textContent).toBe('The free class is class 1 only.');
    expect(screen.queryByTestId('raffle-button')).toBeNull();
  });
  it('class 1: its raffle, without a number of winners', async () => {
    course(classes());
    wrapUi(<RaffleSheet night={nightRow(CLASS_DATES[0])} onClose={() => {}} />);
    expect((await screen.findByTestId('raffle-sheet')).textContent).toContain('One free class per course.');
    expect(screen.queryByLabelText('One more')).toBeNull();
  });
  it('a free course: no way to open one', async () => {
    course(classes({ raffle_on: false, chip: 'closed' }), { series_raffle_enabled: false }, FREE);
    wrapUi(<RaffleSheet night={nightRow(CLASS_DATES[0])} onClose={() => {}} />);
    expect((await screen.findByTestId('raffle-sheet-course')).textContent).toBe('A free course has no raffle.');
  });
});
