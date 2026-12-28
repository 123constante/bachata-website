// @vitest-environment jsdom
/**
 * Night facts on the holder screens: Nights list, public "Going next", My tickets, the thanks page and
 * the dancer-app ticket card show THAT date's page, venue, address and usual event name. Every screen x
 * every reply shape: full, no address, own title, old reply without the keys, unsafe links.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  user: null as { id: string } | null,
  replies: {} as Record<string, unknown>,
}));
const rpc = async (fn: string) => (fn in h.replies ? { data: h.replies[fn], error: null } : { data: null, error: { message: `unexpected rpc ${fn}` } });
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: (f: string) => rpc(f) } }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/lib/seo', () => ({ useSeo: () => undefined }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready', retryAuth: () => {} }) }));

import MyTicketsPage from '@/modules/tickets/MyTicketsPage';
import TicketThanksPage from '@/modules/tickets/TicketThanksPage';
import { parseMyTickets } from '@/modules/tickets/myTicketsModel';
import { parseOrderStatus } from '@/modules/tickets/ticketCheckoutModel';
import { fetchMyGoing, parseGoingNext } from '@/modules/going/goingRpc';
import { mapDancerPublicProfile } from '@/modules/profile/dancerPublicProfile';
import { NO_EXTRAS, buildPublicDancerPage } from '../../../public-page/model';
import { PublicDancerPageV2 } from '../../../public-page/PublicDancerPageV2';
import { mapMyGoing } from '../../nights/nightsModel';
import TicketCard from '../TicketCard';
import { CARD_COPY, orderCardView } from '../model';
import { installJsdomPolyfills } from '../../../../../../tests/client/jsdomPolyfills';

const OCC = '3f2a9c10-1111-4222-8333-444455556666';
const DATED = `/event/friday-social?occurrenceId=${OCC}`;
const MAP = 'https://maps.example.test/new-hall';
const FULL = {
  venue_name: 'New Hall', venue_address: '14 Example Road, London', venue_postcode: 'E1 1AA', venue_map_url: MAP,
  event_path: DATED, flyer_url: null, series_title: 'Friday Social',
};
type Facts = Record<string, unknown>;
type Want = { link: string; venue: string | null; address: string | null; series: string | null; map: string | null };
const search = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const PLAIN = '/event/ev1';
const SHAPES: [string, Facts, Want][] = [
  ['full: own title and another venue', FULL, { link: DATED, venue: 'New Hall', address: '14 Example Road, London E1 1AA', series: 'Friday Social', map: MAP }],
  ['no address, postcode only', { ...FULL, venue_address: null }, { link: DATED, venue: 'New Hall', address: 'E1 1AA', series: 'Friday Social', map: MAP }],
  ['no address, postcode or map', { ...FULL, venue_address: null, venue_postcode: ' ', venue_map_url: null, series_title: null }, { link: DATED, venue: 'New Hall', address: null, series: null, map: search('New Hall') }],
  ['series title the same as the title', { ...FULL, series_title: 'Christmas Special' }, { link: DATED, venue: 'New Hall', address: '14 Example Road, London E1 1AA', series: null, map: MAP }],
  ['old reply without the keys', {}, { link: PLAIN, venue: null, address: null, series: null, map: null }],
  ['unsafe map link and full address as path', { ...FULL, venue_map_url: 'javascript:alert(1)', event_path: 'https://evil.test/event/x' }, { link: PLAIN, venue: 'New Hall', address: '14 Example Road, London E1 1AA', series: 'Friday Social', map: search('New Hall E1 1AA') }],
  ...['//evil.test', '/\\evil.test', '/\t/evil.test', 'javascript:alert(1)', 'event/x', 42, {}].map((p): [string, Facts, Want] =>
    [`refused path ${JSON.stringify(p)}`, { ...FULL, event_path: p }, { link: PLAIN, venue: 'New Hall', address: '14 Example Road, London E1 1AA', series: 'Friday Social', map: MAP }]),
  ['odd values', { venue_name: 7, venue_address: [], venue_postcode: {}, venue_map_url: 1, event_path: null, series_title: false }, { link: PLAIN, venue: null, address: null, series: null, map: null }],
];

const goingRow = (facts: Facts) => ({
  occurrence_id: OCC, public_event_id: 'ev1', event_title: 'Christmas Special', occurrence_date: '2099-01-02', starts_at_local: '2099-01-02T21:00:00',
  venue_id: 'v1', event_lifecycle: 'live', night_lifecycle: 'scheduled', is_cancelled: false, ...facts,
});
const ticketRow = (facts: Facts) => ({
  order_id: 'o1', ticket_id: 't1', event_series_id: 'ev1', event_id: 'ev1', occurrence_id: OCC, event_title: 'Christmas Special',
  occurrence_date: '2099-01-02', start_time: '21:00', ticket_type_name: 'Entry', qr_token: 'a'.repeat(64), short_code: null, checked_in: false, ...facts,
});
const noJunk = (root: HTMLElement) => expect(root.textContent).not.toMatch(/null|undefined|\[object/);
const href = (el: Element | null) => el?.getAttribute('href') ?? null;

beforeEach(() => { installJsdomPolyfills(); h.user = { id: 'u1' }; h.replies = {}; localStorage.clear(); sessionStorage.clear(); });
afterEach(cleanup);

describe.each(SHAPES)('%s', (_name, facts, want) => {
  it('Nights and Home: one mapped night', async () => {
    h.replies.get_my_going_v1 = { upcoming: [goingRow(facts)], past: [goingRow(facts)] };
    const mapped = mapMyGoing(await fetchMyGoing());
    for (const n of [...mapped.upcoming, ...mapped.past]) {
      expect([n.href, n.venue, n.address ?? null, n.seriesName ?? null]).toEqual([want.link, want.venue, want.address, want.series]);
    }
  });

  it('public dancer page: Going next', () => {
    const goingNext = parseGoingNext({ going_next: [goingRow(facts)] });
    const profile = { id: 'id-x', first_name: 'Ricky', surname: null, display_name: 'Ricky Q', nationality: null, dance_role: null, instagram: null, facebook: null, avatar_url: null, website_url: null, cities: null, dancing_role_details: null };
    const model = buildPublicDancerPage(mapDancerPublicProfile(profile as never), { ...NO_EXTRAS, goingNext });
    render(<MemoryRouter><PublicDancerPageV2 model={model} pathname="/dancers/x" /></MemoryRouter>);
    const card = screen.getByTestId('dancer-going-card');
    expect(href(card)).toBe(want.link);
    expect(within(card).queryByTestId('dancer-going-series')?.textContent ?? null).toBe(want.series);
    noJunk(card);
  });

  it('My tickets', async () => {
    h.replies.my_tickets_v1 = { tickets: [ticketRow(facts)], truncated: false, total_count: 1 };
    render(<MemoryRouter><MyTicketsPage /></MemoryRouter>);
    const card = await screen.findByTestId('my-ticket');
    expect(within(card).getAllByRole('link', { name: 'Event page' }).map(href)).toEqual([want.link]);
    expect(within(card).queryByTestId('nf-venue')?.textContent ?? null).toBe(want.venue);
    expect(within(card).queryByTestId('nf-address')?.textContent ?? null).toBe(want.address);
    expect(href(within(card).queryByTestId('nf-map'))).toBe(want.map);
    expect(within(card).queryByTestId('night-facts') === null).toBe(want.venue === null);
    noJunk(card);
  });

  it.each(['paid', 'failed'])('thanks page, order %s', async (status) => {
    h.user = null;
    h.replies.ticket_order_public_status_v1 = { status, event_id: 'ev1', event_title: 'Christmas Special', event_date: '2099-01-02', ticket_count: 1, ...facts };
    render(<MemoryRouter initialEntries={[`/tickets/thanks?o=${OCC}`]}><TicketThanksPage /></MemoryRouter>);
    await waitFor(() => expect(href(screen.queryByTestId('thanks-back-to-event'))).toBe(want.link));
    const venue = status === 'paid' ? want.venue : null;
    expect(screen.queryByTestId('thanks-venue')?.firstElementChild?.textContent ?? null).toBe(venue);
    expect(screen.queryByTestId('thanks-address')?.textContent ?? null).toBe(venue && want.address);
    noJunk(screen.getByTestId('tickets-thanks'));
  });

  it('ticket card: a failed order goes back to its own date', () => {
    const r = parseOrderStatus({ status: 'failed', event_id: 'ev1', ...facts });
    const view = orderCardView('failed', r.eventId, false, r.eventPath);
    if (view === 'read_qr') throw new Error('a failed order reads no QR');
    render(<MemoryRouter><TicketCard view={view} retry={() => {}} copy={CARD_COPY} /></MemoryRouter>);
    expect(href(screen.getByTestId('tickets-card-back-to-event'))).toBe(want.link);
  });
});

it('an order not settled yet carries no link and no venue', () => {
  for (const status of ['pending', 'unknown']) {
    const r = parseOrderStatus({ status, event_id: 'ev1', ...FULL });
    expect([r.eventId, r.eventPath, r.venue]).toEqual([null, undefined, undefined]);
  }
});

it('a ticket with no date of its own keeps the plain event link and shows no venue', () => {
  const nulls = Object.fromEntries(Object.keys(FULL).map((k) => [k, null]));
  const t = parseMyTickets({ tickets: [ticketRow({ ...nulls, occurrence_id: null, occurrence_date: null })] })!.tickets[0];
  expect([t.eventPath, t.venue, t.seriesId]).toEqual([undefined, undefined, 'ev1']);
});
