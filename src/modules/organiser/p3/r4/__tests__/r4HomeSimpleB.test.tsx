// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { R4_NO_JOBS, type R4Jobs } from '../useR4Jobs';

const door = vi.hoisted(() => vi.fn());
const share = vi.hoisted(() => vi.fn());
const stripe = vi.hoisted(() => ({ row: null as unknown }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../dash/pastNights', () => ({ fetchDoorNight: door }));
vi.mock('../../dash/shareLinks', async (orig) => ({ ...(await orig<typeof import('../../dash/shareLinks')>()), shareText: share }));
vi.mock('@/modules/organiser/shared/profileProgress', () => ({ PROFILE_WIZARD_PATH: '/account/o/complete', useProfileProgress: () => ({ data: { publishReady: false, requiredLeft: 2 } }) }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null, useStripe: () => ({ query: { isSuccess: true, isPending: false, data: stripe.row } }) }));
const paid = vi.hoisted(() => ({ fetch: vi.fn(async (): Promise<boolean> => true) }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({ ...(await orig<typeof import('../../../tickets/ticketsApi')>()), fetchHasPaidTicket: paid.fetch }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on = new Set(['organiserTicketing', 'organiserHomeV2', 'organiserMatchHome', 'stripeNudgeV2']);
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (on.has(String(k)) ? true : k === 'organiserMatchStates' ? false : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4HomeMatch } from '../R4HomeMatch';
import { byDateThenName } from '../r4HomeV2Model';

const ON = { charges_enabled: true, details_submitted: true, payouts_enabled: true };
const row = (id: string, date: string | null, extra = {}) => ({
  id, name: `Ev ${id}`, lifecycle: 'live', status: { key: 'live', past: false, label: 'Live' }, next: date ? { date, status: 'scheduled' } : null,
  nextTime: '9pm', nextStart: '21:00', publicEventRef: id, cover: 'x', ...extra,
});
const choice = (rows: unknown[], opts: { role?: string; error?: boolean } = {}) => ({
  loading: false, error: !!opts.error, noPage: false, retry: vi.fn(), rows, today: '2026-12-11', eventId: null, event: null, choose: () => {},
  page: { id: 'o1', role: opts.role ?? 'owner', series: (rows as Array<{ id: string }>).map((r) => ({ id: r.id, name: `Ev ${r.id}` })) },
}) as never;
const job = (go: 'dates' | 'photo', title: string) => ({ key: `${go}:${title}`, title, detail: 'd', action: go === 'dates' ? 'Add dates' : 'Add photo', go, id: title });
const jobsOf = (n: number): R4Jobs => ({ ...R4_NO_JOBS, page: Array.from({ length: n }, (_, i) => job('dates', i ? `Other ${i}` : 'Bachata Lounge')), count: n, pathOf: () => '/account/p3/job' });
const last = { seriesId: 'z', name: 'Friday Social', cameIn: 31, sold: 40 };
function Where() { return <span data-testid="where">{useLocation().pathname}</span>; }
const home = (c: never, o: { clock?: 'before' | 'night' | 'after'; last?: typeof last | null; jobs?: R4Jobs } = {}) => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/home']}><Routes>
    <Route path="/home" element={<R4HomeMatch c={c} clock={o.clock ?? 'before'} last={o.last ?? null} jobs={o.jobs ?? R4_NO_JOBS} />} />
    <Route path="*" element={<Where />} />
  </Routes></MemoryRouter></QueryClientProvider>,
);
const t = (id: string) => screen.queryByTestId(id)?.textContent ?? null;
const go = () => { fireEvent.click(screen.getByTestId('r4-home-primary')); return t('where'); };
afterEach(() => { cleanup(); door.mockReset(); share.mockReset(); stripe.row = null; });

describe('home-simple B: one hero per face (specs 07-22, 27)', () => {
  it('07 no events: Welcome, Add your first event, no More row', () => {
    stripe.row = ON;
    home(choice([]));
    expect([t('r4-home-kicker'), t('r4-home-title'), t('r4-home-sub'), t('r4-home-primary')]).toEqual(['Welcome', 'Add your first event', 'It takes about two minutes.', 'Add an event']);
    expect(screen.queryByTestId('r4-home-more')).toBeNull();
    expect(go()).toMatch(/new|create/);
  });
  it('08 live no dates: the job hero, no "more jobs" link with one job', () => {
    stripe.row = ON;
    home(choice([row('a', null)]), { jobs: jobsOf(1) });
    expect([t('r4-home-kicker'), t('r4-home-title'), t('r4-home-primary')]).toEqual(['Next job', 'Bachata Lounge needs dates', 'Add dates']);
    expect(screen.queryByTestId('r4-home-more-jobs')).toBeNull();
    expect(go()).toBe('/account/p3/job');
  });
  it('09 four jobs: the first job, "3 more jobs under the bell", never a second list', () => {
    stripe.row = ON;
    home(choice([row('a', null)]), { jobs: jobsOf(4) });
    expect(t('r4-home-title')).toBe('Bachata Lounge needs dates');
    expect(t('r4-home-more-jobs')).toBe('3 more jobs');
    expect(screen.queryByText('Other 1 needs dates')).toBeNull();
  });
  it('10 events coming up: next event, sold line, Share, All events', async () => {
    stripe.row = ON;
    door.mockResolvedValue({ result: 'ok', totalCount: 12, inCount: 0 });
    home(choice([row('a', '2026-12-26')]));
    expect(t('r4-home-kicker')).toBe('Next event \u00b7 Ev a');
    expect(t('r4-home-title')).toBe('Sat 26 Dec');
    await waitFor(() => expect(t('r4-home-tiles')).toBe('12Sold'));
    expect(t('r4-home-primary')).toBe('Share this event');
    expect(t('r4-home-all-events')).toBe('All events');
    fireEvent.click(screen.getByTestId('r4-home-primary'));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  });
  it('21 sold unknown: no sold line, never "0 tickets sold"', async () => {
    stripe.row = ON;
    door.mockResolvedValue({ result: 'error' });
    home(choice([row('a', '2026-12-26')]));
    await waitFor(() => expect(door).toHaveBeenCalled());
    expect(t('r4-home-sub')).toBeNull();
    expect(t('r4-home-tiles')).toBeNull();
    expect(document.body.textContent).not.toMatch(/0 tickets sold/);
  });
  it('14 tonight: scan, N of M in, Open door mode, See who is in', async () => {
    stripe.row = ON;
    door.mockResolvedValue({ result: 'ok', totalCount: 40, inCount: 8 });
    home(choice([row('a', '2026-12-11')]), { clock: 'night' });
    expect(t('r4-home-kicker')).toBe('Tonight \u00b7 Ev a');
    await waitFor(() => expect(t('r4-home-tiles')).toBe('8In40Sold'));
    expect(t('r4-home-primary')).toBe('Open door mode');
    expect(t('r4-home-ghost')).toBe('See who is in');
    expect(go()).toMatch(/\/a\/door|door/);
  });
  it('15 after: muted kicker, came in, Share your next event', () => {
    stripe.row = ON;
    home(choice([row('a', '2026-12-18')]), { clock: 'after', last });
    expect(t('r4-home-kicker')).toBe('Friday Social \u00b7 last night');
    expect(screen.getByTestId('r4-home-kicker').className).toContain('wk-mute');
    expect([t('r4-home-title'), t('r4-home-tiles'), t('r4-home-primary')]).toEqual(['Send the next one to your group chats', '31Came in', 'Share your next event']);
  });
  it('16 draft: Put it live -> the event page; 17 no photo: Add a cover photo -> details', () => {
    stripe.row = ON;
    home(choice([row('d', '2026-12-26', { lifecycle: 'draft' })]));
    expect([t('r4-home-kicker'), t('r4-home-title'), t('r4-home-sub'), t('r4-home-primary')]).toEqual(['Sat 26 Dec \u00b7 Ev d', 'Put it live to sell tickets', 'Dancers can\u2019t see it yet.', 'Put it live']);
    expect(go()).toMatch(/\/d$/);
    cleanup();
    home(choice([row('d', '2026-12-26', { lifecycle: 'draft', cover: null })]));
    expect([t('r4-home-sub'), t('r4-home-primary')]).toEqual(['Add a cover photo first.', 'Add a cover photo']);
  });
  it.each([
    ['18 checking', { charges_enabled: false, details_submitted: true }, 'Stripe is checking your details', 'Check again'],
    ['19 more', { charges_enabled: true, details_submitted: false, payouts_enabled: false }, 'Stripe needs more from you', 'Open Stripe'],
    ['20 not paying', { charges_enabled: true, details_submitted: true, payouts_enabled: false }, 'Money is not reaching your bank', 'Open Stripe'],
  ])('%s: payouts hero, no kicker, button to Stripe', (_n, s, big, btn) => {
    stripe.row = s;
    home(choice([row('a', '2026-12-26')]));
    expect(t('r4-home-kicker')).toBeNull();
    expect([t('r4-home-title'), t('r4-home-primary')]).toEqual([big, btn]);
    expect(screen.getByTestId('r4-home-card').getAttribute('data-hero')).toBe('payouts');
  });
  it.each<[string, () => Promise<boolean>]>([
    ['no paid ticket', async () => false],
    ['still loading', () => new Promise<boolean>(() => {})],
    ['the read failed', async () => { throw new Error('x'); }],
  ])('22 sales off, %s: no set-up card, the next event, no sold number', async (_n, answer) => {
    stripe.row = null;
    paid.fetch.mockImplementationOnce(answer);
    home(choice([row('a', '2026-12-26')]));
    await waitFor(() => expect(paid.fetch).toHaveBeenCalledWith('o1', ['a']));
    await new Promise((r) => setTimeout(r, 0));
    expect(t('r4-home-primary')).toBe('Share this event');
    expect(t('r4-home-tiles')).toBeNull();
    expect(screen.queryByText('Turn on ticket sales')).toBeNull();
    expect(screen.queryByText('Set up payouts')).toBeNull();
  });
  it('22 half-finished set-up stays with no paid ticket', () => {
    stripe.row = { charges_enabled: false, details_submitted: false };
    paid.fetch.mockResolvedValueOnce(false);
    home(choice([row('a', '2026-12-26')]));
    expect(t('r4-home-primary')).toBe('Finish setting up');
    paid.fetch.mockReset();
    paid.fetch.mockResolvedValue(true);
  });
  it('22 sales off: Turn on ticket sales, Set up payouts', async () => {
    stripe.row = null;
    home(choice([row('a', '2026-12-26')]));
    await screen.findByText('Turn on ticket sales');
    expect([t('r4-home-kicker'), t('r4-home-title'), t('r4-home-sub'), t('r4-home-primary')]).toEqual([null, 'Turn on ticket sales', 'People can\u2019t buy tickets for your events yet.', 'Set up payouts']);
  });
  it('27 read error: Could not load + Try again, nothing blank, no false 0', () => {
    const c = choice([], { error: true });
    home(c);
    expect(t('r4-home-error')).toContain('We could not load your events');
    fireEvent.click(screen.getByTestId('r4-home-primary'));
    expect((c as unknown as { retry: () => void }).retry).toHaveBeenCalled();
    expect(document.body.textContent).not.toMatch(/\b0 /);
  });
  it('past only / cancelled only: the "next event" add face, not a blank page', () => {
    stripe.row = ON;
    home(choice([row('p', '2026-11-01')]));
    expect([t('r4-home-title'), t('r4-home-primary')]).toEqual(['Add your next event', 'Add an event']);
    cleanup();
    home(choice([row('x', '2026-12-26', { next: { date: '2026-12-26', status: 'cancelled' } })]));
    expect(t('r4-home-title')).toBe('Add your next event');
  });
});

describe('home-simple B: priority (SD3)', () => {
  it('tonight + payouts: payouts wins, the door is hidden', () => {
    stripe.row = { charges_enabled: true, details_submitted: true, payouts_enabled: false };
    door.mockResolvedValue({ result: 'ok', totalCount: 40, inCount: 8 });
    home(choice([row('a', '2026-12-11')]), { clock: 'night' });
    expect(t('r4-home-title')).toBe('Money is not reaching your bank');
    expect(screen.queryByText('Open door mode')).toBeNull();
  });
  it('draft + jobs: the draft (go-live) wins over the first job', () => {
    stripe.row = ON;
    home(choice([row('d', '2026-12-26', { lifecycle: 'draft' })]), { jobs: jobsOf(2) });
    expect(t('r4-home-title')).toBe('Put it live to sell tickets');
  });
  it('jobs win over the next-event share', () => {
    stripe.row = ON;
    home(choice([row('a', '2026-12-26')]), { jobs: jobsOf(1) });
    expect(t('r4-home-kicker')).toBe('Next job');
  });
  it('two events on the same date: date, then name (stable)', () => {
    const a = { date: '2026-12-26', name: 'Zouk', seriesId: '1' };
    const b = { date: '2026-12-26', name: 'Bachata', seriesId: '2' };
    expect([a, b].sort(byDateThenName).map((x) => x.name)).toEqual(['Bachata', 'Zouk']);
    expect([b, a].sort(byDateThenName).map((x) => x.name)).toEqual(['Bachata', 'Zouk']);
    stripe.row = ON;
    home(choice([row('z', '2026-12-26', { name: 'Zouk' }), row('b', '2026-12-26', { name: 'Bachata' })]));
    expect(t('r4-home-kicker')).toBe('Next event \u00b7 Bachata');
  });
});

describe('home-simple B: More row (specs 23-25) and viewer (SD6)', () => {
  it('23 closed by default; 24 open shows Drafts, Coming up + Share, Your profile + Finish, + New event', async () => {
    stripe.row = ON;
    door.mockResolvedValue({ result: 'ok', totalCount: 12, inCount: 0 });
    home(choice([row('a', '2026-12-26'), row('d', '2026-12-28', { lifecycle: 'draft' })]));
    const more = screen.getByTestId('r4-home-more');
    expect(more.textContent).toBe('More: drafts, events, your profile \u203a');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('r4-home-more-panel')).toBeNull();
    fireEvent.click(more);
    expect(more.textContent).toBe('More: drafts, events, your profile \u25b4');
    expect(t('r4-draft-row')).toBe('Ev dDraft \u00b7 Mon 28 DecDelete');
    expect(screen.getByTestId('r4-delete-draft')).toBeTruthy();
    await waitFor(() => expect(t('r4v2-row')).toBe('Ev aSat 26 Dec \u00b7 12 soldShare'));
    expect(t('r4mh-profile-tile')).toBe('2 answers leftFinish your profileFinish');
    expect(t('r4mh-new')).toBe('+ New event');
    fireEvent.click(screen.getByTestId('r4mh-profile-finish'));
    expect(t('where')).toBe('/account/o/complete');
  });
  it('25 open on a draft: the hero draft is also in Drafts; Coming up name taps to the event page', () => {
    stripe.row = ON;
    home(choice([row('d', '2026-12-26', { lifecycle: 'draft' }), row('a', '2026-12-27')]));
    fireEvent.click(screen.getByTestId('r4-home-more'));
    expect(t('r4-draft-row')).toContain('Ev d');
    fireEvent.click(screen.getByText('Ev a'));
    expect(t('where')).toMatch(/\/a$/);
  });
  it('Delete confirm cancelled keeps the draft', () => {
    stripe.row = ON;
    home(choice([row('a', '2026-12-26'), row('d', '2026-12-28', { lifecycle: 'draft' })]));
    fireEvent.click(screen.getByTestId('r4-home-more'));
    fireEvent.click(screen.getByTestId('r4-delete-draft'));
    fireEvent.click(screen.getByTestId('r4-delete-keep'));
    expect(screen.getAllByTestId('r4-draft-row').length).toBe(1);
  });
  it('viewer: next event only; no Add, no Delete, no jobs, no profile, no payouts', () => {
    stripe.row = { charges_enabled: true, details_submitted: true, payouts_enabled: false };
    home(choice([row('a', '2026-12-26'), row('d', '2026-12-28', { lifecycle: 'draft' })], { role: 'contributor' }), { jobs: jobsOf(2) });
    expect(t('r4-home-kicker')).toBe('Next event \u00b7 Ev a');
    fireEvent.click(screen.getByTestId('r4-home-more'));
    expect(screen.queryByTestId('r4-drafts')).toBeNull();
    expect(screen.queryByTestId('r4-delete-draft')).toBeNull();
    expect(screen.queryByTestId('r4mh-new')).toBeNull();
    expect(screen.queryByTestId('r4mh-profile-tile')).toBeNull();
    expect(screen.getByTestId('r4v2-row')).toBeTruthy();
  });
  it('viewer with no events: says who adds events, no Add button', () => {
    stripe.row = ON;
    home(choice([], { role: 'contributor' }));
    expect(t('r4-home-title')).toBe('No events coming up');
    expect(screen.queryByTestId('r4-home-primary')).toBeNull();
  });
});
