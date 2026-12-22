// @vitest-environment jsdom
/**
 * How-to-pay bar on /event/:id (owner pick 2026-12-22): payBarWords table, then the real
 * BentoPage mount over link / no link x probe answer (none, failed, late) x night state.
 * The mid-page "How to pay" line is gone.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../../../../../tests/client/jsdomPolyfills';
import { payBarWords } from '@/lib/paymentMethods';

const DOOR = 'Tickets available at the door';
const BOTH = 'Tickets at the door, or pay by bank transfer';
const BOOK = 'Book with the organiser first.';
const WORDS: Array<[string, string | null, boolean, string | null, string | null]> = [
  // name, stored, noDoor, signupRule, want
  ['sign up first, free', 'free', false, 'sign_up_first', BOOK],
  ['sign up first, nothing, door off', null, true, 'sign_up_first', BOOK],
  ['sign up first, bank', 'bank_transfer', false, 'sign_up_first', BOOK],
  ['drop_in is no rule', 'cash', false, 'drop_in', 'Pay in cash'],
  ['free', 'free', false, null, 'Free entry'],
  ['free wins over door and bank', 'free,door,bank_transfer', false, null, 'Free entry'],
  ['free with door off', 'free', true, null, 'Free entry'],
  ['bank and door', 'door,bank_transfer', false, null, BOTH],
  ['bank, door and cash', 'door,bank_transfer,cash', false, null, BOTH],
  ['door', 'door', false, null, DOOR],
  ['door and cash', 'door,cash', false, null, DOOR],
  ['door and ticket link (link ignored)', 'door,ticket_link', false, null, DOOR],
  ['bank only', 'bank_transfer', false, null, 'Pay by bank transfer'],
  ['cash only', 'cash', false, null, 'Pay in cash'],
  ['bank and cash', 'bank_transfer,cash', false, null, 'Pay by bank transfer or cash'],
  ['door off drops door: bank and door', 'door,bank_transfer', true, null, 'Pay by bank transfer'],
  ['door off drops door: door and cash', 'door,cash', true, null, 'Pay in cash'],
  ['door off, door only = nothing', 'door', true, null, null],
  ['nothing picked, door off', null, true, null, null],
  ['nothing picked', null, false, null, DOOR],
  ['empty', '', false, null, DOOR],
  ['ticket link only = nothing picked', 'ticket_link', false, null, DOOR],
  ['unknown only = nothing picked', 'bogus', false, null, DOOR],
];

describe('payBarWords', () => {
  it.each(WORDS)('%s', (_n, stored, noDoor, signupRule, want) => {
    expect(payBarWords({ stored, noDoor, signupRule })).toBe(want);
  });
});

const OCC1 = '11111111-1111-4111-8111-111111111111';
const OCC2 = '22222222-2222-4222-8222-222222222222';
const h = vi.hoisted(() => {
  const ID = '4ec7a3d5-02bb-4e80-9439-9db4766b00b2';
  const state = {
    pay: null as string | null,
    link: null as string | null,
    lifecycle: 'live',
    occ: null as Record<string, unknown> | null,
    noDoorFor: {} as Record<string, boolean>,
  };
  const chain = (): unknown =>
    new Proxy(function () {}, {
      get: (_t, p) => (p === 'then' ? (r: (v: unknown) => void) => r({ data: null, error: null }) : chain()),
      apply: () => chain(),
    });
  const snap = (occId: string | null) => ({
    event_id: ID,
    occurrence_id: occId,
    no_door: occId ? state.noDoorFor[occId] === true : false,
    event: {
      name: 'Pay Test Night', description: 'x', format: 'party', type: 'party',
      lifecycle_status: state.lifecycle, is_published: true, actions: { ticket_url: state.link }, photo_urls: [], video_urls: [],
      music_styles: [], payment_methods: state.pay,
    },
    location_default: {}, attendance: { going_count: 0, interested_count: 0, preview: [] },
    organisers: [], occurrences: [], occurrence_effective: state.occ ? { occurrence_id: occId ?? 'occ-1', lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] }, is_live: false, is_upcoming: true, ...state.occ } : null,
  });
  const rpc = vi.fn(async (name: string, args?: { p_target?: { occurrence_id?: string } }) => {
    if (name === 'resolve_public_event_ref_v1') return { data: { id: ID, slug: 'pay-test' }, error: null };
    if (name === 'event_view_p5') return { data: snap(args?.p_target?.occurrence_id ?? null), error: null };
    return { data: null, error: null };
  });
  const client = new Proxy({ rpc } as Record<string | symbol, unknown>, {
    get: (t, p) => (p === 'then' ? undefined : p in t ? t[p] : chain()),
  });
  const flagState = { publicTicketing: false };
  const fetchTypes = vi.fn(async (): Promise<unknown[]> => []);
  return { client, state, flagState, fetchTypes };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: h.client }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => h.client }));
vi.mock('@/hooks/useAuth', async (orig) => ({
  ...(await orig<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: null, session: null, loading: false }),
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, p) => (p === 'publicTicketing' ? h.flagState.publicTicketing : t[p as keyof typeof t]) }) };
});
vi.mock('@/modules/tickets/ticketCheckoutApi', async (orig) => ({
  ...(await orig<typeof import('@/modules/tickets/ticketCheckoutApi')>()),
  fetchPublicTicketTypes: h.fetchTypes,
}));

import EventPage from '@/pages/EventPage';
import { CityProvider } from '@/contexts/CityContext';

const tree = (qc: QueryClient, occurrenceId: string) => (
  <QueryClientProvider client={qc}>
    <MemoryRouter initialEntries={['/event/pay-test']}>
      <CityProvider>
        <Routes><Route path="/event/:id" element={<EventPage occurrenceId={occurrenceId} />} /></Routes>
      </CityProvider>
    </MemoryRouter>
  </QueryClientProvider>
);
const mount = (occurrenceId = OCC1) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const r = render(tree(qc, occurrenceId));
  return { switchTo: (occ: string) => r.rerender(tree(qc, occ)) };
};
const ready = async () => {
  expect((await screen.findAllByText('Pay Test Night', {}, { timeout: 3000 })).length).toBeGreaterThan(0);
};
const settle = () => new Promise((r) => setTimeout(r, 80));
const payBar = () => screen.queryByTestId('pay-bar');

const UPCOMING = { is_past: false, is_cancelled: false, starts_at: '2099-01-01T20:00:00', ends_at: '2099-01-02T02:00:00' };
const LINK = 'https://tickets.example.test/e';

function setup(p: Partial<typeof h.state> & { inSite?: boolean } = {}) {
  h.state.pay = p.pay ?? 'door';
  h.state.link = p.link ?? null;
  h.state.lifecycle = p.lifecycle ?? 'live';
  h.state.occ = p.occ ?? UPCOMING;
  h.state.noDoorFor = p.noDoorFor ?? {};
  h.flagState.publicTicketing = p.inSite ?? false;
  h.fetchTypes.mockReset();
  h.fetchTypes.mockResolvedValue([]);
}

describe('BentoPage how-to-pay bar', () => {
  afterEach(cleanup);

  it('no link, in-site ticketing off: the orange bar shows the words', async () => {
    setup({ pay: 'door,bank_transfer' });
    mount();
    await ready();
    await waitFor(() => expect(payBar()?.textContent).toBe(BOTH));
    expect(screen.queryByText('TICKETS')).toBeNull();
  });

  it('no link, probe answers none: the orange bar shows', async () => {
    setup({ pay: 'cash', inSite: true });
    mount();
    await ready();
    await waitFor(() => expect(payBar()?.textContent).toBe('Pay in cash'));
    expect(h.fetchTypes).toHaveBeenCalled();
  });

  it('a ticket link: TICKETS, never the pay bar', async () => {
    setup({ pay: 'door,ticket_link', link: LINK, inSite: true });
    mount();
    await ready();
    expect(await screen.findByText('TICKETS', {}, { timeout: 3000 })).toBeTruthy();
    await settle();
    expect(payBar()).toBeNull();
  });

  it('a ticket link, probe fails: the link shows as today, no pay bar', async () => {
    setup({ pay: 'door', link: LINK, inSite: true });
    h.fetchTypes.mockRejectedValue(new Error('boom'));
    mount();
    await ready();
    expect(await screen.findByText('TICKETS', {}, { timeout: 3000 })).toBeTruthy();
    expect(payBar()).toBeNull();
  });

  it('probe fails with no link: no bar', async () => {
    setup({ pay: 'door', inSite: true });
    h.fetchTypes.mockRejectedValue(new Error('boom'));
    mount();
    await ready();
    await waitFor(() => expect(h.fetchTypes).toHaveBeenCalled());
    await settle();
    expect(payBar()).toBeNull();
    expect(screen.queryByText('TICKETS')).toBeNull();
  });

  it('no link, "none" arrives after the 4s timeout: the bar appears', async () => {
    setup({ pay: 'door', inSite: true });
    let answer: (v: unknown[]) => void = () => {};
    h.fetchTypes.mockImplementation(() => new Promise((r) => { answer = r; }));
    mount();
    await ready();
    await waitFor(() => expect(h.fetchTypes).toHaveBeenCalled());
    await act(() => new Promise((r) => setTimeout(r, 4300)));
    // Timed out, no answer yet: we do not know the night has no tickets, so no bar.
    expect(payBar()).toBeNull();
    await act(async () => { answer([]); });
    await waitFor(() => expect(payBar()?.textContent).toBe(DOOR));
  }, 12_000);

  const GONE: Array<[string, Partial<typeof h.state>]> = [
    ['past', { occ: { is_past: true, is_cancelled: false, starts_at: '2020-01-01T20:00:00', ends_at: '2020-01-02T02:00:00' } }],
    ['cancelled night', { occ: { ...UPCOMING, is_cancelled: true } }],
    ['paused series', { lifecycle: 'paused' }],
  ];
  it.each(GONE)('%s: no bar', async (_n, p) => {
    setup({ pay: 'door', ...p });
    mount();
    await ready();
    await settle();
    expect(payBar()).toBeNull();
  });

  it('a night switch updates the words (this night has no door)', async () => {
    setup({ pay: 'door,cash', noDoorFor: { [OCC2]: true } });
    const m = mount(OCC1);
    await ready();
    await waitFor(() => expect(payBar()?.textContent).toBe(DOOR));
    m.switchTo(OCC2);
    await waitFor(() => expect(payBar()?.textContent).toBe('Pay in cash'));
  });

  it('no "How to pay" text anywhere', async () => {
    setup({ pay: 'door,bank_transfer,cash' });
    mount();
    await ready();
    await waitFor(() => expect(payBar()).not.toBeNull());
    expect(document.body.textContent).not.toMatch(/how to pay/i);
    expect(screen.queryByTestId('how-to-pay')).toBeNull();
  });
});
