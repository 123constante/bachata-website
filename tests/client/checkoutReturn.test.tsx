// @vitest-environment jsdom
/**
 * hunt wave 3, B33: back from Stripe without paying, on the REAL event page and the REAL festival page: the sheet
 * opens again with the basket, it says nobody was charged, the hold is given back once, and the marker leaves the address.
 */
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { installJsdomPolyfills } from './jsdomPolyfills';

const UUID = '00000000-0000-4000-8000-0000000000a1';
const NIGHT = '00000000-0000-4000-8000-0000000000b1';
const ORDER = '3f2a9c10-1b2c-4d5e-8f90-0a1b2c3d4e5f';

const h = vi.hoisted(() => {
  const state = { cancelledNight: false, past: false };
  const chain = (): unknown => new Proxy(function () {}, {
    get: (_t, prop) => (prop === 'then' ? (resolve: (v: unknown) => void) => resolve({ data: null, error: null }) : chain()),
    apply: () => chain(),
  });
  const night = () => {
    const y = state.past ? '2020' : '2099';
    return {
      occurrence_id: '00000000-0000-4000-8000-0000000000b1', starts_at: `${y}-01-01T20:00:00+00:00`, ends_at: `${y}-01-01T23:00:00+00:00`, local_date: `${y}-01-01`,
      timezone: 'Europe/London', is_cancelled: state.cancelledNight, is_past: state.past, is_upcoming: !state.past, is_live: false,
      lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
    };
  };
  const rpc = vi.fn(async (name: string) => {
    if (name === 'event_view_p5') {
      return { error: null, data: {
        event_id: '00000000-0000-4000-8000-0000000000a1', occurrence_id: night().occurrence_id,
        event: { name: 'Test Night', description: '', format: 'party', type: 'party', lifecycle_status: 'live', is_published: true, date: night().starts_at, actions: { ticket_url: null }, meta_data_public: {}, photo_urls: [], video_urls: [], music_styles: [] },
        location_default: {}, attendance: { going_count: 0, interested_count: 0, preview: [] }, organisers: [], occurrences: [night()], occurrence_effective: night(),
      } };
    }
    if (name === 'ticket_types_public_v2') {
      return { error: null, data: [{ id: 't1', occurrence_id: null, name: 'Entry', price_pence: 1000, status: 'on_sale', remaining: 50, sales_open_at: null, sales_close_at: null, sold_out: false, effective_close_at: null, currency: 'GBP', kind: null, series_wide: true, needs_night: false }] };
    }
    return { data: null, error: null };
  });
  const auth = {
    getSession: async () => ({ data: { session: null }, error: null }), getUser: async () => ({ data: { user: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  };
  const client = new Proxy({ rpc, auth } as Record<string | symbol, unknown>, { get: (t, prop) => (prop === 'then' ? undefined : prop in t ? t[prop] : chain()) });
  return { state, client };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: h.client }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => h.client }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: { ...m.flags, publicTicketing: true, ticketPickerB1: true } };
});
vi.mock('@/hooks/useAuth', async (orig) => ({ ...(await orig<typeof import('@/hooks/useAuth')>()), useAuth: () => ({ user: null, session: null, loading: false, authStatus: 'signed_out' }) }));

import { CityProvider } from '@/contexts/CityContext';
import { BentoPage } from '@/modules/event-page/bento/BentoPage';
import { attemptAtStripe, attemptId, saveOrderId } from '@/modules/tickets/orderStorage';

const at = { where: '' };
const Spy = () => { const l = useLocation(); useEffect(() => { at.where = `${l.pathname}${l.search}`; }); return null; };
const released: unknown[] = [];
let load = 1;

async function mountEvent(search: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/page/x${search}`]}><Spy /><CityProvider><BentoPage eventId={UUID} occurrenceId={NIGHT} eventSlug="x" /></CityProvider></MemoryRouter>
    </QueryClientProvider>,
  );
}
async function mountFestival(search: string) {
  const { AppProviders, createQueryClient } = await import('@/App');
  const { default: FestivalDetail } = await import('@/pages/FestivalDetail');
  const { parseFestivalDetail, festivalDetailQueryKey } = await import('@/modules/event-page/useFestivalDetailQuery');
  const { festivalEventQueryKey } = await import('@/modules/event-page/festivalEventQuery');
  const qc = createQueryClient();
  qc.setQueryData(['entity-resolve', 'events', 'id', UUID], { id: UUID, slug: 'fest' });
  qc.setQueryData(festivalEventQueryKey(UUID), { id: UUID, name: 'Fest', city: 'London', date: null, start_time: null, poster_url: null, description: null, ticket_url: null, faq: null, meta_data: null });
  qc.setQueryData(festivalDetailQueryKey(UUID), parseFestivalDetail({ event_id: UUID, identity: { name: 'Fest' }, dates: { local_start: '2099-03-01', local_end: '2099-03-03', timezone: 'Europe/London' }, links: {}, schedule: [], passes: [] }));
  render(<AppProviders client={qc}><MemoryRouter initialEntries={[`/page/${UUID}${search}`]}><Spy /><Routes><Route path="/page/:id" element={<FestivalDetail />} /></Routes></MemoryRouter></AppProviders>);
}

beforeEach(() => {
  installJsdomPolyfills();
  sessionStorage.clear();
  released.length = 0;
  Object.assign(h.state, { cancelledNight: false, past: false });
  vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'anon');
  vi.stubGlobal('fetch', vi.fn(async (_u: string, init?: { body?: string }) => {
    const b = JSON.parse(init?.body ?? '{}') as { action?: string };
    if (b.action === 'release_own_hold') released.push(b);
    return { status: 200, json: async () => ({ ok: true, released: true }) };
  }));
  Object.defineProperty(performance, 'timeOrigin', { configurable: true, get: () => load });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

/** This tab went to Stripe with two tickets, then loaded the page again. */
function wentToStripe() {
  const id = attemptId({ buyer_email: 'a@b.co' });
  saveOrderId(ORDER);
  attemptAtStripe(id, ORDER);
  sessionStorage.setItem(`bc.pickerBasket.${UUID}.${NIGHT}`, JSON.stringify({ t1: 2 }));
  load += 1;
}

describe.each([['event page', mountEvent], ['festival page', mountFestival]] as const)('%s', (_n, mount) => {
  it('opens the sheet with the basket and the note, releases once, and cleans the address', async () => {
    wentToStripe();
    await mount(`?occurrenceId=${NIGHT}&tickets=cancelled&code=SUMMER10`);
    expect((await screen.findByTestId('picker-cancelled', {}, { timeout: 8000 })).textContent).toBe('Payment cancelled. You weren\u2019t charged.');
    await waitFor(() => expect(screen.getByTestId('picker-count').textContent).toBe('2 tickets'));
    await waitFor(() => expect(released).toHaveLength(1));
    expect(at.where).toMatch(new RegExp(`\\?occurrenceId=${NIGHT}&code=SUMMER10$`));
    expect(sessionStorage.getItem('bc.ticketOrderId')).toBeNull();
    // A reload of the cleaned address: the plain page.
    const search = at.where.slice(at.where.indexOf('?'));
    cleanup();
    load += 1;
    await mount(search);
    await waitFor(() => expect(document.querySelector('[data-testid="buy-in-site"]')).not.toBeNull(), { timeout: 8000 });
    expect(screen.queryByTestId('ticket-picker-b1')).toBeNull();
    fireEvent.click(document.querySelector('[data-testid="buy-in-site"]')!);
    await screen.findByTestId('ticket-picker-b1');
    expect(screen.queryByTestId('picker-cancelled')).toBeNull();
    expect(released).toHaveLength(1);
  }, 20_000);

  it.each(['?tickets=open', ''])('%s opens nothing', async (search) => {
    await mount(search);
    await waitFor(() => expect(document.querySelector('[data-testid="buy-in-site"]')).not.toBeNull(), { timeout: 8000 });
    expect(screen.queryByTestId('ticket-picker-b1')).toBeNull();
  }, 20_000);
});

it.each(['past', 'cancelledNight'] as const)('event page, a night that cannot be sold (%s): no sheet, the address is still cleaned', async (key) => {
  h.state[key] = true;
  await mountEvent('?tickets=cancelled');
  await waitFor(() => expect(at.where).toBe('/page/x'));
  await screen.findAllByText('Test Night');
  expect(screen.queryByTestId('ticket-picker-b1')).toBeNull();
});
