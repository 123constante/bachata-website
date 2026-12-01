// @vitest-environment jsdom
/** PosterHome (Gig Poster S3): coverage matrix for cases A-H plus the HomeScreen wiring. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CARD_COPY, type CardTicket, type CardView } from '../../../tickets/model';
import { HELP_MESSAGE, messageUsUrl } from '../../../options/optionsModel';

const h = vi.hoisted(() => ({ view: { kind: 'loading' } as unknown, retry: vi.fn(), poster: true, ticketing: true, week: false }));
const teaser = vi.hoisted(() => ({ on: false }));
vi.mock('../../../nights/partyWeekApi', () => ({ PARTY_WEEK_ENABLED: () => h.week }));
vi.mock('../../../nights/partyWeekPickerLazy', () => ({
  PartyWeekPicker: (p: { where: string; ticketDates?: string[]; startDate?: string | null }) => (
    <section aria-label="After-party: pick a night" data-testid="party-week-picker" data-where={p.where} data-dates={JSON.stringify(p.ticketDates ?? [])} data-start={String(p.startDate ?? null)} />
  ),
}));
vi.mock('../AfterPartyBox', () => ({ default: () => <section data-testid="after-party-box" /> }));
vi.mock('../../../tickets/useTicketCard', () => ({ useTicketCard: () => ({ view: h.view as CardView, retry: h.retry }) }));
vi.mock('../../../nights/useMyNights', () => ({ useMyNights: () => ({ on: false, isLoading: false, isError: false, retry: () => undefined, todayKey: '2026-12-01', nights: { upcoming: [], past: [] }, goingCount: null }) }));
vi.mock('@/modules/tickets/TicketQrCode', () => ({ default: () => <svg data-testid="ticket-qr" role="img" /> }));
vi.mock('@/modules/organiser/p3/door/doorFlags', () => ({ ticketDoorCode: true }));
vi.mock('../../../../shell/gigPosterFlag', () => ({ get GIG_POSTER_ENABLED() { return h.poster; } }));
vi.mock('../../layoutCFlag', () => ({ DANCER_LAYOUT_C_ENABLED: true }));
vi.mock('../../dashBFlag', () => ({ DANCER_DASH_B_ENABLED: false }));
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: false }));
vi.mock('../../../teaser/teaserFlag', () => ({ get TICKET_TEASER_ENABLED() { return teaser.on; } }));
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
import HomeScreen from '../../HomeScreen';
import { CITY_LONDON, makeProfile } from '../../../../api/fixtures';

const PROFILE = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id });
const ORDER = '0b6f4d2e-1a3c-4c8e-9d7a-5e2f1b3a4c6d';
const RATE = <a data-testid="rate-node" href="/app/nights">Rate it</a>;

const mk = (n: number, o: Partial<CardTicket> = {}): CardTicket => ({
  ticketId: `t${n}`, typeName: 'WALK General entry', qrToken: `tok${n}`, shortCode: `ABC${n}XYZ`, checkedIn: false,
  eventTitle: 'Bachata Lounge', eventDate: '2099-12-05', ...o,
} as CardTicket);
const many = (n: number, o: Partial<CardTicket> = {}) => Array.from({ length: n }, (_, i) => mk(i + 1, o));
const tickets = (ts: CardTicket[]): CardView => ({ kind: 'tickets', tickets: ts });

const show = (profile = PROFILE, went: number | null = 13, rate: ReactNode = RATE, alerts: ReactNode = null) =>
  render(<MemoryRouter><PosterHome profile={profile} went={went} rate={rate} alerts={alerts} /></MemoryRouter>);

const FULL = makeProfile({ first_name: 'Ana', dance_role: 'Follower', based_city_id: CITY_LONDON.id, avatar_url: 'https://img.example/a.jpg', dance_started_year: 2019, favorite_styles: ['Sensual'], looking_for_partner: false, bio: 'Hi', instagram: '@ana' });

type Row = {
  name: string; view: CardView; stamp: boolean; qrs: number; profile: boolean; role: 'status' | 'alert' | null;
  profileData?: typeof PROFILE; act?: () => void; extra?: () => void;
};
const rows: Row[] = [
  { name: 'A: 1 ticket', view: tickets(many(1, { typeName: 'All Activities + Party' })), stamp: true, qrs: 1, profile: true, role: null },
  { name: 'B1: 3 folded', view: tickets(many(3)), stamp: true, qrs: 1, profile: true, role: null, extra: () => expect(screen.getByRole('button', { name: 'Show all 3 tickets' })).toBeTruthy() },
  { name: 'B2: 3 fanned by click', view: tickets(many(3)), stamp: true, qrs: 3, profile: true, role: null, act: () => fireEvent.click(screen.getByRole('button', { name: 'Show all 3 tickets' })) },
  { name: 'C: 53-char name', view: tickets(many(2, { eventTitle: 'Bachata Sensual Social & Workshop Weekend - Day 2 Party' })), stamp: true, qrs: 1, profile: true, role: null, extra: () => expect(document.querySelector('.ename.long')).toBeTruthy() },
  { name: 'D: loading', view: { kind: 'loading' }, stamp: false, qrs: 0, profile: false, role: 'status', extra: () => expect(screen.getByText(/Do not pay again/)).toBeTruthy() },
  { name: 'D: pending', view: { kind: 'pending', free: false }, stamp: false, qrs: 0, profile: false, role: 'status' },
  { name: 'D: processing', view: { kind: 'processing' }, stamp: false, qrs: 0, profile: false, role: 'status', extra: () => expect(screen.getByTestId('poster-stubs-ghost')).toBeTruthy() },
  { name: 'E: failed with eventId', view: { kind: 'failed', eventId: 'ev1', free: false }, stamp: false, qrs: 0, profile: false, role: 'alert', extra: () => {
    expect(screen.getByRole('link', { name: 'Try again' }).getAttribute('href')).toBe('/event/ev1');
    expect(screen.getByRole('link', { name: 'Get help' })).toBeTruthy();
  } },
  { name: 'E: failed without eventId', view: { kind: 'failed', eventId: null, free: false }, stamp: false, qrs: 0, profile: false, role: 'alert', extra: () => {
    expect(screen.queryByRole('link', { name: 'Try again' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Get help' })).toBeTruthy();
  } },
  { name: 'F: 1 of 2 refunded', view: tickets([mk(1), mk(2, { refunded: true, qrToken: null })]), stamp: true, qrs: 1, profile: true, role: null, extra: () => {
    expect(screen.getByText('Ticket 2 was refunded to your card. Ticket 1 still gets you in.')).toBeTruthy();
  } },
  { name: 'G: used + rate + went', view: tickets(many(1, { checkedIn: true })), stamp: false, qrs: 0, profile: false, role: null, extra: () => {
    expect(screen.getByText('Last night out')).toBeTruthy();
    expect(screen.getByTestId('rate-node')).toBeTruthy();
    expect(screen.getByText('13')).toBeTruthy();
  } },
  { name: 'H: profile 100%', view: tickets(many(1)), stamp: true, qrs: 1, profile: false, role: null, profileData: FULL },
  { name: 'cancelled night', view: tickets(many(1, { eventCancelled: true })), stamp: false, qrs: 0, profile: false, role: null, extra: () => {
    expect(screen.getByText('Cancelled')).toBeTruthy();
    expect(screen.getByText('The organiser will be in touch about refunds')).toBeTruthy();
  } },
  { name: 'paid_email', view: { kind: 'paid_email' }, stamp: false, qrs: 0, profile: false, role: null, extra: () => expect(screen.getByText('Your tickets are in your email')).toBeTruthy() },
  { name: 'none', view: { kind: 'none' }, stamp: false, qrs: 0, profile: false, role: null, extra: () => expect(screen.getByText('No order found yet')).toBeTruthy() },
  { name: 'qr_error: retry', view: { kind: 'qr_error' }, stamp: false, qrs: 0, profile: false, role: null, act: () => fireEvent.click(screen.getByRole('button', { name: 'Try again' })), extra: () => expect(h.retry).toHaveBeenCalledTimes(1) },
];

describe('PosterHome coverage matrix', () => {
  beforeEach(() => { h.retry.mockReset(); h.poster = true; h.ticketing = true; });
  afterEach(cleanup);
  it.each(rows)('$name', (r) => {
    h.view = r.view;
    show(r.profileData ?? PROFILE);
    r.act?.();
    expect(Boolean(screen.queryByText(/You.re booked/))).toBe(r.stamp);
    expect(screen.queryAllByTestId('ticket-qr')).toHaveLength(r.qrs);
    expect(Boolean(screen.queryByTestId('poster-home-profile'))).toBe(r.profile);
    if (r.role) expect(screen.getByRole(r.role)).toBeTruthy();
    else { expect(screen.queryByRole('status')).toBeNull(); expect(screen.queryByRole('alert')).toBeNull(); }
    r.extra?.();
  });
});

describe('PosterHome N2 fixes', () => {
  beforeEach(() => { h.retry.mockReset(); h.poster = true; h.ticketing = true; });
  afterEach(cleanup);

  it('passed night without check-in is a finished night: no stamp, no QR, rate + went shown', () => {
    h.view = tickets(many(1, { eventDate: '2000-01-01' }));
    show();
    expect(screen.queryByText(/You.re booked/)).toBeNull();
    expect(screen.queryAllByTestId('ticket-qr')).toHaveLength(0);
    expect(screen.getByText('Last night out')).toBeTruthy();
    expect(screen.getByTestId('rate-node')).toBeTruthy();
  });
  it('went null and no rate node: neither the nights row nor the rate block renders', () => {
    h.view = tickets(many(1, { checkedIn: true }));
    show(PROFILE, null, null);
    expect(screen.queryByText('nights attended')).toBeNull();
    expect(screen.queryByTestId('poster-home-rate')).toBeNull();
  });
  it('mix of used + valid keeps the booked stamp and is not "Last night out"', () => {
    h.view = tickets([mk(1, { checkedIn: true }), mk(2)]);
    show();
    expect(screen.getByText(/You.re booked/)).toBeTruthy();
    expect(screen.queryByText('Last night out')).toBeNull();
  });
  it('two nights: hero and stubs are the first night only, no "for a friend" from another night', () => {
    h.view = tickets([mk(1), mk(2, { eventTitle: 'Other Night', eventDate: '2099-12-12' })]);
    show();
    expect(screen.getByText('Bachata Lounge')).toBeTruthy();
    expect(screen.queryByText('Other Night')).toBeNull();
    expect(screen.queryByText('for a friend')).toBeNull();
    expect(screen.queryAllByTestId('ticket-qr')).toHaveLength(1);
  });
  it('date has no year', () => {
    h.view = tickets(many(1));
    show();
    expect(screen.getByText('Saturday 5 December')).toBeTruthy();
  });
  it('free pending: free words, no payment words', () => {
    h.view = { kind: 'pending', free: true };
    show();
    expect(screen.getByText(CARD_COPY.pendingFree)).toBeTruthy();
    expect(screen.queryByText(/payment|pay again/i)).toBeNull();
  });
  it('free failed: free words, no payment or charged words', () => {
    h.view = { kind: 'failed', eventId: 'ev1', free: true };
    show();
    expect(screen.getByText(CARD_COPY.failedFree)).toBeTruthy();
    expect(screen.queryByText(/payment|charged/i)).toBeNull();
  });
  it('Get help uses the dancer app message-us link', () => {
    h.view = { kind: 'failed', eventId: null, free: false };
    show();
    expect(screen.getByRole('link', { name: 'Get help' }).getAttribute('href')).toBe(messageUsUrl(HELP_MESSAGE));
  });
  it.each([['A', many(1)], ['B1', many(3)], ['C', many(2)], ['F', [mk(1), mk(2, { refunded: true, qrToken: null })]]])('case %s shows the full nudge with a Finish profile button', (_n, ts) => {
    h.view = tickets(ts as CardTicket[]);
    show();
    const nudge = screen.getByTestId('poster-home-profile');
    expect(nudge.classList.contains('slim')).toBe(false);
    expect(nudge.querySelector('.pct')).toBeTruthy();
    const btn = screen.getByRole('link', { name: 'Finish profile' });
    expect(btn.classList.contains('btn')).toBe(true);
    expect(btn.getAttribute('href')).toBe('/app/me');
  });
  it('case H (100%) has no nudge', () => {
    h.view = tickets(many(1));
    show(FULL);
    expect(screen.queryByTestId('poster-home-profile')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Finish profile' })).toBeNull();
  });
  it('renders the alerts above the poster body', () => {
    h.view = tickets(many(1));
    show(PROFILE, 13, RATE, <div data-testid="alerts-node">alert</div>);
    const a = screen.getByTestId('alerts-node');
    expect(a.compareDocumentPosition(screen.getByText(/You.re booked/)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('PosterHome after-party picker (flag VITE_ENABLE_PARTY_WEEK)', () => {
  beforeEach(() => { h.retry.mockReset(); h.poster = true; h.ticketing = true; });
  afterEach(() => { cleanup(); h.week = false; });
  const rows2: { name: string; week: boolean; view: CardView; picker: boolean; box: boolean; dates?: string[]; start?: string | null }[] = [
    { name: 'on + valid ticket: picker, no box', week: true, view: tickets(many(2)), picker: true, box: false, dates: ['2099-12-05'], start: '2099-12-05' },
    { name: 'on + one refunded + one valid: only the valid night date', week: true, view: tickets([mk(1, { refunded: true, qrToken: null }), mk(2)]), picker: true, box: false, dates: ['2099-12-05'], start: '2099-12-05' },
    { name: 'on + bad date: empty dates, null start', week: true, view: tickets(many(1, { eventDate: 'soon' })), picker: true, box: false, dates: [], start: null },
    { name: 'on + all refunded: neither', week: true, view: tickets([mk(1, { refunded: true, qrToken: null })]), picker: false, box: false },
    { name: 'on + cancelled night: neither', week: true, view: tickets(many(1, { eventCancelled: true })), picker: false, box: false },
    { name: 'off + valid ticket: box, no picker', week: false, view: tickets(many(1)), picker: false, box: true },
    { name: 'off + all refunded: neither', week: false, view: tickets([mk(1, { refunded: true, qrToken: null })]), picker: false, box: false },
  ];
  it.each(rows2)('$name', async (r) => {
    h.week = r.week; h.view = r.view;
    show();
    if (r.picker) {
      const el = await screen.findByTestId('party-week-picker');
      expect(screen.getByLabelText('After-party: pick a night')).toBe(el);
      expect(el.getAttribute('data-where')).toBe('home');
      expect(el.getAttribute('data-dates')).toBe(JSON.stringify(r.dates));
      expect(el.getAttribute('data-start')).toBe(String(r.start));
    } else expect(screen.queryByTestId('party-week-picker')).toBeNull();
    expect(Boolean(screen.queryByTestId('after-party-box'))).toBe(r.box);
  });
});

describe('HomeScreen wiring', () => {
  beforeEach(() => { h.view = tickets(many(1)); h.poster = true; h.ticketing = true; teaser.on = false; });
  afterEach(cleanup);
  const home = async (url: string) => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[url]}><HomeScreen /></MemoryRouter></QueryClientProvider>);
  };
  it('flag on + valid ?o= renders PosterHome', async () => {
    await home(`/app/home?o=${ORDER}`);
    expect(await screen.findByTestId('poster-home')).toBeTruthy();
    expect(screen.queryByTestId('home-c-ticket')).toBeNull();
  });
  it('flag on + no ?o= renders the plain poster Home (S7)', async () => {
    await home('/app/home');
    expect(await screen.findByTestId('poster-home-plain')).toBeTruthy();
    expect(screen.queryByTestId('poster-home')).toBeNull();
  });
  it('flag on + invalid ?o= renders the plain poster Home (S7)', async () => {
    await home('/app/home?o=nope');
    expect(await screen.findByTestId('poster-home-plain')).toBeTruthy();
    expect(screen.queryByTestId('poster-home')).toBeNull();
  });
  it('ticketing off + ?o= renders the old Home', async () => {
    h.ticketing = false;
    await home(`/app/home?o=${ORDER}`);
    expect((await screen.findAllByRole('link')).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('poster-home')).toBeNull();
  });
  it('teaser on + ?o= renders the old Home', async () => {
    teaser.on = true;
    await home(`/app/home?o=${ORDER}`);
    expect((await screen.findAllByRole('link')).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('poster-home')).toBeNull();
  });
  it('flag off + ?o= renders the old Home', async () => {
    h.poster = false;
    await home(`/app/home?o=${ORDER}`);
    expect(await screen.findByTestId('home-c-ticket')).toBeTruthy();
    expect(screen.queryByTestId('poster-home')).toBeNull();
  });
});

describe('PosterHome profile % is the server strength, same as Me (P274)', () => {
  afterEach(cleanup);
  it.each([
    { name: 'server 90, client formula would say less', pct: 90, next: 'bio_social' as const, missing: ['bio_social' as const] },
    { name: 'server 40', pct: 40, next: 'photo' as const, missing: ['photo' as const] },
  ])('$name', ({ pct, next, missing }) => {
    h.view = tickets(many(1));
    show({ ...PROFILE, strength: { pct, next_step: next, missing } });
    expect(screen.getByTestId('poster-home-profile').querySelector('.pct')?.textContent).toBe(`${pct}%Profile`);
  });
});
