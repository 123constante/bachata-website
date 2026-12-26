// @vitest-environment jsdom
/** PosterHomePlain (Gig Poster S7): sections 02 / 03 / 03B plus the HomeScreen wiring. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { CardTicket, CardView } from '../../../tickets/model';
import type { HeroNight } from '../../homeParts';
import type { Night } from '../../../nights/nightsModel';

const h = vi.hoisted(() => ({ view: { kind: 'loading' } as unknown, retry: vi.fn(), past: [] as unknown[], upcoming: [] as unknown[], loading: false, on: true, poster: true, ticketing: true, week: false }));
vi.mock('../../../nights/partyWeekApi', () => ({ PARTY_WEEK_ENABLED: () => h.week }));
vi.mock('../../../nights/partyWeekPickerLazy', () => ({
  PartyWeekPicker: (p: { where: string; ticketDates?: string[]; startDate?: string | null }) => (
    <section aria-label="After-party: pick a night" data-testid="party-week-picker" data-where={p.where} data-dates={JSON.stringify(p.ticketDates ?? [])} data-start={String(p.startDate ?? null)} />
  ),
}));
vi.mock('../../../tickets/useTicketCard', () => ({ useTicketCard: () => ({ view: h.view as CardView, retry: h.retry }) }));
vi.mock('../../../nights/useMyNights', () => ({
  useMyNights: () => ({ on: h.on, isLoading: h.loading, isError: false, retry: () => undefined, todayKey: '2026-12-01', nights: { upcoming: h.upcoming, past: h.past }, goingCount: 0 }),
}));
vi.mock('@/modules/tickets/TicketQrCode', () => ({ default: () => <svg data-testid="ticket-qr" role="img" /> }));
vi.mock('@/modules/organiser/p3/door/doorFlags', () => ({ ticketDoorCode: true }));
vi.mock('../../../../shell/gigPosterFlag', () => ({ get GIG_POSTER_ENABLED() { return h.poster; } }));
vi.mock('../../layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));
vi.mock('../../dashBFlag', () => ({ DANCER_DASH_B_ENABLED: false }));
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: false }));
vi.mock('../../../teaser/teaserFlag', () => ({ TICKET_TEASER_ENABLED: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'publicTicketing' ? h.ticketing : t[k as string]) }) };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../../../api/useMyDancerEdit', () => ({ useMyDancerEdit: () => ({ isLoading: false, error: null, data: PROFILE, refetch: () => undefined }) }));
vi.mock('../../../../api/useMyNumbers', () => ({ useMyNumbers: () => ({ data: { went: 13 } }) }));
vi.mock('../../../../analytics/events', () => ({ trackDancerEvent: () => false }));
vi.mock('../../homeTicket', async (orig) => ({ ...((await orig()) as object), default: () => <section data-testid="home-c-ticket">Your ticket</section> }));
vi.mock('../../claimCard', () => ({ ClaimCard: () => <div /> }));
vi.mock('../../MatchAskCard', () => ({ MatchAskCard: () => null }));
vi.mock('../../homeRaffleWin', () => ({ default: () => null }));

import PosterHome from '../PosterHome';
import PosterHomePlain from '../PosterHomePlain';
import HomeScreen from '../../HomeScreen';
import { CITY_LONDON, makeProfile } from '../../../../api/fixtures';
import { nextStepLine } from '../../../../api/nextStep';
import { pageModel } from '../../../page/pageModel';

const PROFILE = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id });
const FULL = makeProfile({ first_name: 'Ana', dance_role: 'Follower', based_city_id: CITY_LONDON.id, avatar_url: 'https://img.example/a.jpg', dance_started_year: 2019, favorite_styles: ['Sensual'], looking_for_partner: false, bio: 'Hi', instagram: '@ana' });
const ORDER = '0b6f4d2e-1a3c-4c8e-9d7a-5e2f1b3a4c6d';
const RATE = <a data-testid="rate-node" href="/app/nights">Rate it</a>;

const mk = (n: number, o: Partial<CardTicket> = {}): CardTicket => ({
  ticketId: `t${n}`, typeName: 'All Activities + Party', qrToken: `tok${n}`, shortCode: `ABC${n}XYZ`, checkedIn: false,
  eventTitle: 'Bachata Lounge', eventDate: '2099-12-05', ...o,
} as CardTicket);
const many = (n: number, o: Partial<CardTicket> = {}) => Array.from({ length: n }, (_, i) => mk(i + 1, o));
const tickets = (ts: CardTicket[]): CardView => ({ kind: 'tickets', tickets: ts });
const NONE: CardView = { kind: 'none' };

const pastNight = (i: number): Night => ({
  occurrenceId: `p${i}`, seriesId: `s${i}`, name: i === 0 ? 'WALK Friday Social' : `Night ${i}`, date: `2026-11-${String(28 - i).padStart(2, '0')}`,
  venue: i === 0 ? 'Salsa Soho, London W1' : null, when: null, status: 'ended', href: null, past: true, listed: true,
});
const pasts = (n: number) => Array.from({ length: n }, (_, i) => pastNight(i));
const GOING: HeroNight = { name: 'WALK Friday Social', inDays: 'in 9 days', place: 'Thursday 10 Dec \u00B7 9 PM \u00B7 Camden', tag: 'Going', href: '/event/abc' };
const UPCOMING: Night = { occurrenceId: 'u1', seriesId: 'su1', name: 'WALK Friday Social', date: '2026-12-10', venue: 'Camden', when: 'Thursday 10 Dec \u00B7 9 PM', status: 'live', href: '/event/abc', past: false, listed: true };

type Props = { went: number | null; night: HeroNight | null; rate: ReactNode; focusLoading: boolean; profile: typeof PROFILE; goingCount: number | null; wentError: boolean; onRetryWent: () => void };
const show = (o: Partial<Props> = {}) => {
  const p: Props = { went: 13, night: null, rate: null, focusLoading: false, profile: PROFILE, goingCount: null, wentError: false, onRetryWent: () => undefined, ...o };
  return render(<MemoryRouter><PosterHomePlain profile={p.profile} went={p.went} night={p.night} goingCount={p.goingCount} focusLoading={p.focusLoading} rate={p.rate} wentError={p.wentError} onRetryWent={p.onRetryWent} /></MemoryRouter>);
};

type Row = {
  name: string; view: CardView; past: number; props: Partial<Props>;
  hero: boolean; qrs: number; hist: boolean; wall: boolean; spot: boolean; stamps: number; more: string | null;
  nudge: 'none' | 'slim' | 'full'; extra?: () => void;
};
const rows: Row[] = [
  { name: '02 ticket (1)', view: tickets(many(1)), past: 0, props: {}, hero: true, qrs: 1, hist: false, wall: false, spot: false, stamps: 0, more: null, nudge: 'slim' },
  { name: '02 tickets (3 folded)', view: tickets(many(3, { eventTitle: 'WALK Friday Social', typeName: 'WALK General entry' })), past: 0, props: {}, hero: true, qrs: 1, hist: false, wall: false, spot: false, stamps: 0, more: null, nudge: 'slim' },
  { name: '02 Going night, no ticket', view: NONE, past: 3, props: { night: GOING, goingCount: 3, profile: FULL }, hero: true, qrs: 0, hist: false, wall: false, spot: false, stamps: 0, more: null, nudge: 'none',
    extra: () => { expect(screen.getByText('Open the night').getAttribute('href')).toBe('/event/abc'); expect(screen.getByText('Thursday 10 December \u00B7 Camden')).toBeTruthy(); expect(screen.getByTestId('poster-plain-hero').textContent).not.toMatch(/[AP]M/); expect(screen.getByTestId('poster-plain-more-plans').textContent).toContain('2 more plans'); } },
  { name: '03 history (went 14, list 20: list wins)', view: NONE, past: 20, props: { went: 14 }, hero: false, qrs: 0, hist: true, wall: true, spot: true, stamps: 13, more: '+7', nudge: 'slim',
    extra: () => { expect(screen.getByText('See all 20')).toBeTruthy(); expect(screen.getByText('WALK Friday Social')).toBeTruthy(); expect(screen.getByText('Salsa Soho, London W1')).toBeTruthy(); expect(document.querySelector('.bn')?.textContent).toBe('20'); } },
  { name: '03 history with rate node', view: NONE, past: 5, props: { went: 5, rate: RATE }, hero: false, qrs: 0, hist: true, wall: true, spot: true, stamps: 5, more: null, nudge: 'slim',
    extra: () => expect(screen.getByTestId('rate-node').closest('.rt')).toBeTruthy() },
  { name: '03B brand new', view: NONE, past: 0, props: { went: 0 }, hero: false, qrs: 0, hist: true, wall: true, spot: true, stamps: 0, more: null, nudge: 'full',
    extra: () => { expect(screen.getAllByTestId('poster-plain-void')).toHaveLength(7); expect(screen.getByText('Your first night out will show here.')).toBeTruthy(); } },
  { name: '03 went null + past nights: history, not 03B', view: NONE, past: 4, props: { went: null }, hero: false, qrs: 0, hist: true, wall: true, spot: true, stamps: 4, more: null, nudge: 'slim',
    extra: () => { expect(document.querySelector('.bn')?.textContent).toBe('4'); expect(screen.queryByText('Your first night out will show here.')).toBeNull(); expect(screen.getByText('See all 4')).toBeTruthy(); } },
  { name: '03B went 0 + rate node: rate shows', view: NONE, past: 0, props: { went: 0, rate: RATE }, hero: false, qrs: 0, hist: true, wall: true, spot: true, stamps: 0, more: null, nudge: 'full',
    extra: () => expect(screen.getByTestId('rate-node').closest('.ratebox')).toBeTruthy() },
  { name: 'went 5 but no past rows + rate: ratebox, no stamps', view: NONE, past: 0, props: { went: 5, rate: RATE }, hero: false, qrs: 0, hist: true, wall: false, spot: true, stamps: 0, more: null, nudge: 'slim',
    extra: () => { expect(document.querySelector('.bn')?.textContent).toBe('5'); expect(screen.getByTestId('rate-node').closest('.ratebox')).toBeTruthy(); } },
  { name: '100 past rows: no this year, went is the count', view: NONE, past: 100, props: { went: 140 }, hero: false, qrs: 0, hist: true, wall: true, spot: true, stamps: 13, more: null, nudge: 'slim',
    extra: () => { expect(screen.queryByText('this year')).toBeNull(); expect(document.querySelector('.bn')?.textContent).toBe('140'); expect(screen.getByText('See all 140')).toBeTruthy(); } },
  { name: 'ticket loading', view: { kind: 'loading' }, past: 0, props: {}, hero: false, qrs: 0, hist: false, wall: false, spot: false, stamps: 0, more: null, nudge: 'none',
    extra: () => expect(screen.getByRole('status').textContent).toBe('Loading\u2026') },
  { name: 'profile 100%: no nudge', view: tickets(many(1)), past: 0, props: { profile: FULL }, hero: true, qrs: 1, hist: false, wall: false, spot: false, stamps: 0, more: null, nudge: 'none' },
  { name: 'profile 20% on a ticket night: slim', view: tickets(many(1)), past: 0, props: {}, hero: true, qrs: 1, hist: false, wall: false, spot: false, stamps: 0, more: null, nudge: 'slim' },
];

describe('PosterHomePlain matrix', () => {
  beforeEach(() => { h.poster = true; h.ticketing = true; });
  afterEach(cleanup);
  it.each(rows)('$name', (r) => {
    h.view = r.view;
    h.past = pasts(r.past);
    h.upcoming = r.view === NONE && r.props.night ? [UPCOMING] : [];
    h.loading = false;
    show(r.props);
    expect(Boolean(screen.queryByTestId('poster-plain-hero'))).toBe(r.hero);
    expect(screen.queryAllByTestId('ticket-qr')).toHaveLength(r.qrs);
    expect(Boolean(screen.queryByTestId('poster-plain-hist'))).toBe(r.hist);
    expect(Boolean(screen.queryByTestId('poster-plain-wall'))).toBe(r.wall);
    expect(Boolean(screen.queryByTestId('poster-plain-spot'))).toBe(r.spot);
    expect(screen.queryAllByTestId('poster-plain-stamp')).toHaveLength(r.stamps);
    expect(screen.queryByTestId('poster-plain-more')?.textContent?.startsWith('+7') ? '+7' : null).toBe(r.more);
    expect(Boolean(screen.queryByTestId('poster-plain-nudge-slim'))).toBe(r.nudge === 'slim');
    expect(Boolean(screen.queryByTestId('poster-plain-nudge-full'))).toBe(r.nudge === 'full');
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(document.querySelector('input')).toBeNull();
    expect(screen.queryByText(/Your organisers/)).toBeNull();
    r.extra?.();
  });

  it('went null while the list loads: no history, no "0 nights out"', () => {
    h.view = NONE; h.past = []; h.upcoming = []; h.loading = true;
    show({ went: null });
    expect(screen.queryByTestId('poster-plain-hist')).toBeNull();
    expect(screen.queryByText('Your first night out will show here.')).toBeNull();
    expect(document.querySelector('.bn')).toBeNull();
    expect(screen.getByTestId('poster-plain-hist-loading')).toBeTruthy();
    h.loading = false;
  });

  // Brief dancer-fix-progress-count F8: a dancer with 0 nights sees ONE zero line, not "0 nights out" beside "0 this year".
  it.each([['off', 1], ['on', 0]] as const)('0 nights, switch %s: %i "this year" line', (sw, yearLines) => {
    vi.stubEnv('VITE_ENABLE_DANCER_PROGRESS_COUNT', sw === 'on' ? 'true' : 'false');
    h.view = NONE; h.past = []; h.upcoming = []; h.loading = false;
    show({ went: 0 });
    expect(document.querySelector('.bn')?.textContent).toBe('0');
    expect(screen.queryAllByText('this year')).toHaveLength(yearLines);
    vi.unstubAllEnvs();
  });

  describe('going switch OFF (production): history comes from the stats number only', () => {
    beforeEach(() => { h.on = false; h.view = NONE; h.past = []; h.upcoming = []; h.loading = false; });
    afterEach(() => { h.on = true; });
    it('on:false, went null: history loading line, not 03B', () => {
      show({ went: null });
      expect(screen.getByTestId('poster-plain-hist-loading')).toBeTruthy();
      expect(screen.queryByText('Your first night out will show here.')).toBeNull();
      expect(document.querySelector('.bn')).toBeNull();
    });
    it('on:false, went null, wentError: error line + Try again, not Loading, not 03B', () => {
      const retry = vi.fn();
      show({ went: null, wentError: true, onRetryWent: retry });
      expect(screen.getByTestId('poster-plain-hist-error').textContent).toBe('Could not load your history.');
      expect(screen.getByTestId('poster-plain-hist-error').getAttribute('role')).toBe('alert');
      expect(screen.queryByTestId('poster-plain-hist-loading')).toBeNull();
      expect(screen.queryByText('Your first night out will show here.')).toBeNull();
      expect(screen.queryByTestId('poster-plain-nudge-full')).toBeNull();
      const btn = screen.getByTestId('poster-plain-hist-retry');
      expect(btn.getAttribute('type')).toBe('button');
      fireEvent.click(btn);
      expect(retry).toHaveBeenCalledTimes(1);
    });
    it('on:false, went null, wentError false: still Loading', () => {
      show({ went: null, wentError: false });
      expect(screen.getByTestId('poster-plain-hist-loading')).toBeTruthy();
      expect(screen.queryByTestId('poster-plain-hist-error')).toBeNull();
    });
    it('on:false, went 0: 03B brand-new screen', () => {
      show({ went: 0 });
      expect(screen.getByText('Your first night out will show here.')).toBeTruthy();
      expect(document.querySelector('.bn')?.textContent).toBe('0');
    });
    it('on:false, went 5: "5 nights out"', () => {
      show({ went: 5 });
      expect(document.querySelector('.bn')?.textContent).toBe('5');
      expect(screen.queryByText('Your first night out will show here.')).toBeNull();
    });
    it('on:false, went null, 20% profile: no full nudge', () => {
      show({ went: null });
      expect(screen.queryByTestId('poster-plain-nudge-full')).toBeNull();
      expect(screen.queryByText(/This is your Home/)).toBeNull();
    });
  });

  it('count agrees: big number and See all (stats says 14, list says 20)', () => {
    h.view = NONE; h.past = pasts(20); h.upcoming = [];
    show({ went: 14 });
    expect(document.querySelector('.bn')?.textContent).toBe('20');
    expect(screen.getByText('See all 20')).toBeTruthy();
  });

  it('a rate node that renders null leaves no empty box', () => {
    const Empty = () => null;
    h.view = tickets(many(1)); h.past = [];
    show({ rate: <Empty /> });
    const box = screen.queryByTestId('poster-plain-rate');
    expect(!box || box.children.length === 0).toBe(true);
  });

  it('focusLoading with a ticket view shows loading, no hero', () => {
    h.view = tickets(many(1)); h.past = [];
    show({ focusLoading: true });
    expect(screen.getByTestId('poster-plain-loading')).toBeTruthy();
    expect(screen.queryByTestId('poster-plain-hero')).toBeNull();
    expect(screen.queryAllByTestId('ticket-qr')).toHaveLength(0);
  });

  it('Open the night is a router link (no full reload)', () => {
    h.view = NONE; h.past = []; h.upcoming = [UPCOMING];
    const click = vi.fn((e: Event) => e.defaultPrevented);
    show({ night: GOING, profile: FULL });
    const a = screen.getByText('Open the night');
    a.addEventListener('click', (e) => { click(e); });
    expect(a.getAttribute('href')).toBe('/event/abc');
    expect(fireEvent.click(a)).toBe(false); // react-router prevents the default navigation
  });

  describe('B61: a failed ticket read is not "no ticket"', () => {
    beforeEach(() => { h.view = { kind: 'qr_error' }; h.past = pasts(3); h.upcoming = []; h.loading = false; h.retry.mockReset(); });
    it('no going night: failed box, no buy words, Try again retries once', () => {
      show();
      expect(screen.getByRole('alert').textContent).toBe('We couldn\u2019t load your tickets just now. If you have one, its code is in your email too.');
      expect(screen.queryByText(/buy one/i)).toBeNull();
      const btn = screen.getByRole('button', { name: 'Try again' });
      expect(btn.style.minHeight).toBe('44px');
      fireEvent.click(btn);
      expect(h.retry).toHaveBeenCalledTimes(1);
      // The rest of Home stays.
      expect(screen.getByTestId('poster-plain-hist')).toBeTruthy();
    });
    it('going night: the night and the ticket failure both show, failure first', () => {
      h.upcoming = [UPCOMING];
      show({ night: GOING, goingCount: 1 });
      const hero = screen.getByTestId('poster-plain-hero');
      expect(hero.textContent).toContain('WALK Friday Social');
      expect(screen.getByRole('alert').compareDocumentPosition(hero) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    it('the going list still loading: the failure already shows', () => {
      show({ focusLoading: true });
      expect(screen.getByRole('alert')).toBeTruthy();
      expect(screen.getByTestId('poster-plain-loading')).toBeTruthy();
    });
  });

  // Every CardView kind on every Home that reads the ticket card. Record<kind> = a new kind is a type error here.
  const KINDS: Record<CardView['kind'], CardView> = {
    loading: { kind: 'loading' }, pending: { kind: 'pending', free: false }, processing: { kind: 'processing' }, paid_email: { kind: 'paid_email' },
    failed: { kind: 'failed', eventId: null, free: false }, qr_error: { kind: 'qr_error' }, none: NONE, tickets: tickets(many(1)),
  };
  const HOMES: Record<string, () => Promise<void>> = {
    PosterHomePlain: async () => { show(); },
    PosterHome: async () => { render(<MemoryRouter><PosterHome profile={PROFILE} went={3} rate={null} alerts={null} /></MemoryRouter>); },
    HomeTicket: async () => {
      const { default: HomeTicket } = await vi.importActual<typeof import('../../homeTicket')>('../../homeTicket');
      render(<MemoryRouter><HomeTicket /></MemoryRouter>);
      await waitFor(() => expect(screen.getByTestId('home-c-ticket')).toBeTruthy());
    },
  };
  it.each(Object.keys(HOMES).flatMap((home) => Object.values(KINDS).map((view) => [home, view.kind, view] as const)))('%s / %s: buy words only for none, retry for a failed read', async (home, kind, view) => {
    h.view = view; h.past = pasts(3); h.upcoming = []; h.loading = false; h.retry.mockReset();
    await HOMES[home]();
    expect(screen.queryAllByText(/buy one/i)).toHaveLength(home === 'PosterHomePlain' && kind === 'none' ? 1 : 0);
    if (kind !== 'qr_error') return;
    fireEvent.click(await screen.findByText('Try again'));
    expect(h.retry).toHaveBeenCalledTimes(1);
  });
  it.each([
    [KINDS.pending, /Confirming your payment/], [KINDS.processing, /./], [KINDS.paid_email, /./], [KINDS.failed, /no tickets were issued/],
  ] as const)('an order that is not a ticket yet says so: %o', (view, words) => {
    h.view = view; h.past = pasts(3); h.upcoming = []; h.loading = false;
    show();
    expect(screen.getByTestId('poster-plain-order').textContent).toMatch(words);
  });

  it('ticket hero: weekday words, days away, full date, no Booked stamp', () => {
    h.view = tickets(many(1));
    show();
    expect(screen.getByText(/Saturday \u00B7 in \d+ days/)).toBeTruthy();
    expect(screen.getByText('Saturday 5 December')).toBeTruthy();
    expect(screen.queryByText(/booked/i)).toBeNull();
  });
});

describe('PosterHomePlain after-party picker (flag VITE_ENABLE_PARTY_WEEK)', () => {
  beforeEach(() => { h.poster = true; h.ticketing = true; h.loading = false; h.on = true; });
  afterEach(() => { cleanup(); h.week = false; h.on = true; h.loading = false; });
  type R = { name: string; view: CardView; past: number; props: Partial<Props>; on?: boolean; loading?: boolean; dates: string[]; start: string | null };
  const rows3: R[] = [
    { name: 'loading', view: { kind: 'loading' }, past: 0, props: {}, loading: true, dates: [], start: null },
    { name: 'ticket night with QR', view: tickets(many(1)), past: 0, props: {}, dates: ['2099-12-05'], start: '2099-12-05' },
    { name: 'ticket night, all refunded', view: tickets([mk(1, { refunded: true, qrToken: null }), mk(2, { refunded: true, qrToken: null })]), past: 0, props: {}, dates: [], start: '2099-12-05' },
    { name: 'ticket night, all event-cancelled', view: tickets(many(2, { eventCancelled: true })), past: 0, props: {}, dates: [], start: '2099-12-05' },
    { name: 'malformed eventDate', view: tickets(many(1, { eventDate: 'soon' })), past: 0, props: {}, dates: [], start: null },
    { name: 'planned night', view: NONE, past: 3, props: { night: GOING, goingCount: 3 }, dates: [], start: null },
    { name: 'history', view: NONE, past: 5, props: { went: 5 }, dates: [], start: null },
    { name: 'brand new', view: NONE, past: 0, props: { went: 0 }, dates: [], start: null },
    { name: 'history error', view: NONE, past: 0, props: { went: null, wentError: true }, on: false, dates: [], start: null },
  ];
  it.each(rows3)('$name: flag on', async (r) => {
    h.week = true; h.view = r.view; h.past = pasts(r.past); h.upcoming = r.props.night ? [UPCOMING] : []; h.loading = r.loading ?? false; h.on = r.on ?? true;
    show(r.props);
    if (r.loading) { expect(screen.queryByTestId('party-week-picker')).toBeNull(); return; }
    const all = await screen.findAllByTestId('party-week-picker');
    expect(all).toHaveLength(1);
    expect(all[0].getAttribute('data-where')).toBe('home');
    expect(all[0].getAttribute('data-dates')).toBe(JSON.stringify(r.dates));
    expect(all[0].getAttribute('data-start')).toBe(String(r.start));
  });
  it.each(rows3)('$name: flag off', (r) => {
    h.week = false; h.view = r.view; h.past = pasts(r.past); h.upcoming = r.props.night ? [UPCOMING] : []; h.loading = r.loading ?? false; h.on = r.on ?? true;
    show(r.props);
    expect(screen.queryByTestId('party-week-picker')).toBeNull();
  });
});

describe('HomeScreen wiring', () => {
  beforeEach(() => { h.view = tickets(many(1)); h.past = []; h.poster = true; h.ticketing = true; });
  afterEach(cleanup);
  const home = (url: string) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[url]}><HomeScreen /></MemoryRouter></QueryClientProvider>);
  it('flag on + no ?o= renders PosterHomePlain', async () => {
    home('/app/home');
    expect(await screen.findByTestId('poster-home-plain')).toBeTruthy();
    expect(screen.queryByTestId('poster-home')).toBeNull();
    expect(screen.queryByTestId('home-c-ticket')).toBeNull();
  });
  it('flag on + valid ?o= renders PosterHome', async () => {
    home(`/app/home?o=${ORDER}`);
    expect(await screen.findByTestId('poster-home')).toBeTruthy();
    expect(screen.queryByTestId('poster-home-plain')).toBeNull();
  });
  it('flag off renders the old Home', async () => {
    h.poster = false;
    home('/app/home');
    expect(await screen.findByTestId('home-c-ticket')).toBeTruthy();
    expect(screen.queryByTestId('poster-home-plain')).toBeNull();
  });
  it('ticketing off renders the old Home', async () => {
    h.ticketing = false;
    home('/app/home');
    expect(await screen.findByTestId('dancer-screen-home')).toBeTruthy();
    expect(screen.queryByTestId('poster-home-plain')).toBeNull();
  });
});

describe('PosterHomePlain profile % and next-step words are the server strength, same as Me (P274)', () => {
  afterEach(cleanup);
  it('server 90 + bio_social: slim nudge shows 90% and the shared next-step line', () => {
    h.view = tickets(many(1)); h.past = []; h.upcoming = []; h.loading = false;
    const profile = { ...PROFILE, strength: { pct: 90, next_step: 'bio_social' as const, missing: ['bio_social' as const] } };
    show({ profile });
    const slim = screen.getByTestId('poster-plain-nudge-slim');
    expect(slim.querySelector('.pct')?.textContent).toBe('90%');
    expect(slim.querySelector('p')?.textContent).toBe(nextStepLine(profile));
  });
});

describe('PosterHomePlain Share row: phone share sheet straight from Home (live fix)', () => {
  const nav = navigator as unknown as Record<string, unknown>;
  const saved = { share: nav.share, clipboard: nav.clipboard };
  const setNav = (share: unknown, clipboard: unknown) => {
    Object.defineProperty(navigator, 'share', { value: share, configurable: true, writable: true });
    Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true, writable: true });
  };
  beforeEach(() => { h.view = NONE; h.past = []; h.upcoming = []; h.loading = false; h.poster = true; });
  afterEach(() => { cleanup(); setNav(saved.share, saved.clipboard); });
  const COMPLETE = makeProfile({ ...{ first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower' as const, avatar_url: 'https://img.example/ana.jpg' } });
  const urlOf = () => pageModel(COMPLETE).url as string;

  it('complete + active: a button (not a link to /app/page)', () => {
    show({ profile: COMPLETE });
    const el = screen.getByTestId('poster-plain-share');
    expect(el.tagName).toBe('BUTTON');
    expect(el.getAttribute('href')).toBeNull();
    expect(urlOf()).toBeTruthy();
  });
  it('share resolves: share called with the page url + title, nothing shown', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setNav(share, undefined);
    show({ profile: COMPLETE });
    fireEvent.click(screen.getByTestId('poster-plain-share'));
    await vi.waitFor(() => expect(share).toHaveBeenCalledWith({ url: urlOf(), title: 'My dancer page' }));
    expect(screen.queryByTestId('poster-plain-share-copied')).toBeNull();
    expect(screen.queryByTestId('poster-plain-share-field')).toBeNull();
  });
  it('second tap while the sheet is open does not call share again', async () => {
    const share = vi.fn().mockReturnValue(new Promise(() => {}));
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNav(share, { writeText });
    show({ profile: COMPLETE });
    const btn = screen.getByTestId('poster-plain-share');
    fireEvent.click(btn);
    fireEvent.click(btn);
    await act(async () => {});
    expect(share).toHaveBeenCalledTimes(1);
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.queryByTestId('poster-plain-share-copied')).toBeNull();
  });
  it('share rejects AbortError: nothing shown', async () => {
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));
    setNav(share, undefined);
    show({ profile: COMPLETE });
    fireEvent.click(screen.getByTestId('poster-plain-share'));
    await vi.waitFor(() => expect(share).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByTestId('poster-plain-share-copied')).toBeNull();
    expect(screen.queryByTestId('poster-plain-share-field')).toBeNull();
  });
  it('no share + clipboard ok: "Link copied" status', async () => {
    setNav(undefined, { writeText: vi.fn().mockResolvedValue(undefined) });
    show({ profile: COMPLETE });
    fireEvent.click(screen.getByTestId('poster-plain-share'));
    const note = await screen.findByTestId('poster-plain-share-copied');
    expect(note.getAttribute('role')).toBe('status');
    expect(note.textContent).toBe('Link copied');
  });
  it('no share + clipboard fails: readOnly field with the url', async () => {
    setNav(undefined, { writeText: vi.fn().mockRejectedValue(new Error('no')) });
    show({ profile: COMPLETE });
    fireEvent.click(screen.getByTestId('poster-plain-share'));
    const field = (await screen.findByTestId('poster-plain-share-field')) as HTMLInputElement;
    expect(field.readOnly).toBe(true);
    expect(field.value).toBe(urlOf());
    expect(field.getAttribute('aria-label')).toBe('Link to my page');
  });
  it.each([
    ['incomplete', PROFILE_INCOMPLETE()],
    ['paused', makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower' as const, avatar_url: 'https://img.example/ana.jpg', is_active: false })],
  ])('%s: disabled row, no button', (_n, profile) => {
    show({ profile });
    expect(screen.getByTestId('poster-plain-share-off')).toBeTruthy();
    expect(screen.queryByTestId('poster-plain-share')).toBeNull();
  });
});
function PROFILE_INCOMPLETE() { return makeProfile({ first_name: 'Ana' }); }
