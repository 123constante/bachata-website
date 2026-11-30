// @vitest-environment jsdom
/** PosterHome (Gig Poster S3): coverage matrix for cases A-H plus the HomeScreen wiring. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { CardTicket, CardView } from '../../../tickets/model';

const h = vi.hoisted(() => ({ view: { kind: 'loading' } as unknown, retry: vi.fn(), poster: true, ticketing: true }));
vi.mock('../../../tickets/useTicketCard', () => ({ useTicketCard: () => ({ view: h.view as CardView, retry: h.retry }) }));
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

const show = (profile = PROFILE, went: number | null = 13) =>
  render(<MemoryRouter><PosterHome profile={profile} went={went} rate={RATE} /></MemoryRouter>);

const FULL = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, avatar_url: 'https://img.example/a.jpg', dance_started_year: 2019, favorite_styles: ['Sensual'], looking_for_partner: false, bio: 'Hi', instagram: '@ana' });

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

describe('HomeScreen wiring', () => {
  beforeEach(() => { h.view = tickets(many(1)); h.poster = true; h.ticketing = true; });
  afterEach(cleanup);
  const home = async (url: string) => {
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[url]}><HomeScreen /></MemoryRouter></QueryClientProvider>);
  };
  it('flag on + valid ?o= renders PosterHome', async () => {
    await home(`/app/home?o=${ORDER}`);
    expect(await screen.findByTestId('poster-home')).toBeTruthy();
    expect(screen.queryByTestId('home-c-ticket')).toBeNull();
  });
  it('flag on + no ?o= renders the old Home', async () => {
    await home('/app/home');
    expect(await screen.findByTestId('home-c-ticket')).toBeTruthy();
    expect(screen.queryByTestId('poster-home')).toBeNull();
  });
  it('flag on + invalid ?o= renders the old Home', async () => {
    await home('/app/home?o=nope');
    expect(await screen.findByTestId('home-c-ticket')).toBeTruthy();
    expect(screen.queryByTestId('poster-home')).toBeNull();
  });
  it('flag off + ?o= renders the old Home', async () => {
    h.poster = false;
    await home(`/app/home?o=${ORDER}`);
    expect(await screen.findByTestId('home-c-ticket')).toBeTruthy();
    expect(screen.queryByTestId('poster-home')).toBeNull();
  });
});
