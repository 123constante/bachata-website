// @vitest-environment jsdom
/** After-party box D2: every state x {PosterHome, PosterHomePlain}, both flags, join, unread badge, N2 order-poll occurrenceId. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { CardTicket, CardView } from '../../../tickets/model';

const h = vi.hoisted(() => ({ view: { kind: 'none' } as unknown, rpc: vi.fn(), user: { id: 'u1' } as { id: string } | null }));
const api = vi.hoisted(() => ({ fetchMyTickets: vi.fn(), fetchOrderQr: vi.fn(), readOrderStatus: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.rpc(...a) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('../../../tickets/useTicketCard', () => ({ useTicketCard: () => ({ view: h.view as CardView, retry: () => undefined }) }));
vi.mock('../../../nights/useMyNights', () => ({ useMyNights: () => ({ on: true, isLoading: false, isError: false, retry: () => undefined, todayKey: '2026-12-01', nights: { upcoming: [], past: [] }, goingCount: 0 }) }));
vi.mock('@/modules/tickets/TicketQrCode', () => ({ default: () => <svg data-testid="ticket-qr" role="img" /> }));
vi.mock('@/modules/organiser/p3/door/doorFlags', () => ({ ticketDoorCode: true }));
vi.mock('@/modules/tickets/myTicketsApi', () => ({ fetchMyTickets: api.fetchMyTickets, fetchOrderQr: api.fetchOrderQr }));
vi.mock('@/modules/tickets/ticketCheckoutApi', () => ({ readOrderStatus: api.readOrderStatus }));
vi.mock('../../../tickets/serverToday', () => ({ serverTodayKey: async () => '2026-12-01' }));

import PosterHome from '../PosterHome';
import PosterHomePlain from '../PosterHomePlain';
import { parsePartyBox } from '../AfterPartyBox';
import { CITY_LONDON, makeProfile } from '../../../../api/fixtures';

const PROFILE = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id });
const OCC = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b';
const CHAT = 'c0ffee00-1111-4222-8333-444455556666';
const ORDER = '123e4567-e89b-42d3-a456-426614174000';
const mk = (o: Partial<CardTicket> = {}): CardTicket => ({
  ticketId: 't1', typeName: 'Party', qrToken: 'tok1', shortCode: 'ABC1XYZ', checkedIn: false, occurrenceId: OCC,
  eventTitle: 'Bachata Lounge', eventDate: '2099-12-05', ...o,
} as CardTicket);
const box = (state: string, o: Record<string, unknown> = {}) => ({ ok: true, state, city_name: 'London', party_date: '2026-12-05', chat_id: state === 'open' ? CHAT : null, ...o });

const SCREENS: [string, () => ReactElement][] = [
  ['PosterHome', () => <PosterHome profile={PROFILE} went={3} rate={null} />],
  ['PosterHomePlain', () => <PosterHomePlain profile={PROFILE} went={3} night={null} goingCount={0} focusLoading={false} rate={null} />],
];

const mount = (el: ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/app" element={el} />
          <Route path="/app/party-chat/:id" element={<div data-testid="chat-route" />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

/** rpc router: get box / join / unread. */
const route = (get: unknown, opts: { join?: unknown; unread?: unknown } = {}) => {
  h.rpc.mockImplementation(async (fn: string) => {
    if (fn === 'get_party_box_v1') return get instanceof Error ? { data: null, error: { message: 'x' } } : { data: get, error: null };
    if (fn === 'join_party_from_ticket_v1') {
      const j = opts.join;
      if (j instanceof Error) throw j;
      return { data: j, error: null };
    }
    if (fn === 'get_party_chat_unread_v1') return { data: opts.unread ?? { ok: true, muted: false, unread: 0 }, error: null };
    return { data: null, error: { message: 'unknown' } };
  });
};
const rpcNames = () => h.rpc.mock.calls.map((c) => c[0]);
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

beforeEach(() => {
  vi.stubEnv('VITE_ENABLE_PARTY_BOX', 'true');
  vi.stubEnv('VITE_ENABLE_PARTY_CHAT', 'true');
  h.view = { kind: 'tickets', tickets: [mk()] };
  h.user = { id: 'u1' };
  h.rpc.mockReset();
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe.each(SCREENS)('%s', (_name, el) => {
  it.each([
    ['none', box('none'), ['Pre-party or after-party?', 'Find your crew for Saturday 5 December', 'Join the London group', 'The chat opens when 7 dancers join', 'Plan where to go, together']],
    ['in', box('in'), ['You\u2019re in', 'London group \u00b7 Saturday 5 December', 'The group chat opens when 7 dancers have joined. We\u2019ll email you when it does.']],
    ['in_other_city', box('in_other_city', { city_name: 'Leeds' }), ['You\u2019re in', 'Leeds group \u00b7 Saturday 5 December']],
    ['open', box('open'), ['After-party', 'London group is open']],
  ])('state %s renders its words', async (state, reply, lines) => {
    route(reply);
    mount(el());
    const b = await screen.findByTestId('after-party-box');
    expect(b.getAttribute('data-state')).toBe(state);
    for (const l of lines) expect(b.textContent).toContain(l);
    expect(b.textContent).not.toMatch(/\u00e2\u20ac|\u00c2/);
    expect(h.rpc).toHaveBeenCalledWith('get_party_box_v1', { p_occurrence_id: OCC });
  });

  it.each([
    ['closed', box('closed')], ['hidden', box('hidden', { city_name: null, party_date: null })],
    ['ok:false', { ok: false, reason: 'not_signed_in' }], ['rpc error', new Error('x')], ['open without chat_id', box('open', { chat_id: null })],
  ])('%s renders nothing, ticket stays', async (_s, reply) => {
    route(reply);
    mount(el());
    await waitFor(() => expect(rpcNames()).toContain('get_party_box_v1'));
    await settle();
    expect(screen.queryByTestId('after-party-box')).toBeNull();
    expect(screen.getByTestId('ticket-qr')).toBeTruthy();
  });

  it('loading renders nothing (no spinner)', async () => {
    h.rpc.mockImplementation(() => new Promise(() => undefined));
    mount(el());
    await settle();
    expect(screen.queryByTestId('after-party-box')).toBeNull();
    expect(document.querySelector('.ap')).toBeNull();
  });

  it.each([['VITE_ENABLE_PARTY_BOX'], ['VITE_ENABLE_PARTY_CHAT']])('flag %s off = no RPC, nothing rendered', async (flag) => {
    vi.stubEnv(flag, 'false');
    route(box('none'));
    mount(el());
    await settle();
    expect(screen.queryByTestId('after-party-box')).toBeNull();
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it.each([['null', null], ['undefined', undefined]])('occurrenceId %s = no RPC', async (_n, occ) => {
    h.view = { kind: 'tickets', tickets: [mk({ occurrenceId: occ as string | null })] };
    route(box('none'));
    mount(el());
    await settle();
    expect(h.rpc).not.toHaveBeenCalled();
    expect(screen.queryByTestId('after-party-box')).toBeNull();
  });

  it('a ticket with no QR (used) = no box, no RPC', async () => {
    h.view = { kind: 'tickets', tickets: [mk({ checkedIn: true })] };
    route(box('none'));
    mount(el());
    await settle();
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it('signed out = no RPC', async () => {
    h.user = null;
    route(box('none'));
    mount(el());
    await settle();
    expect(h.rpc).not.toHaveBeenCalled();
  });
});

describe('join', () => {
  const [, plain] = SCREENS[1];
  it('success shows the returned state; a double tap sends one join', async () => {
    let release: (v: unknown) => void = () => undefined;
    route(box('none'));
    h.rpc.mockImplementation(async (fn: string) => {
      if (fn === 'get_party_box_v1') return { data: box('none'), error: null };
      return new Promise((r) => { release = r; });
    });
    mount(plain());
    const btn = await screen.findByRole('button', { name: 'Join London group' });
    fireEvent.click(btn);
    fireEvent.click(btn);
    const busy = await screen.findByRole('button', { name: 'Joining\u2026' });
    expect((busy as HTMLButtonElement).disabled).toBe(true);
    expect(rpcNames().filter((n) => n === 'join_party_from_ticket_v1')).toHaveLength(1);
    expect(h.rpc).toHaveBeenCalledWith('join_party_from_ticket_v1', { p_occurrence_id: OCC });
    await act(async () => { release({ data: box('in'), error: null }); });
    expect((await screen.findByTestId('after-party-box')).getAttribute('data-state')).toBe('in');
  });
  it.each([['network', new Error('offline')], ['ok:false', { ok: false, reason: 'no_ticket' }], ['past', { ok: false, reason: 'past' }]])('%s failure keeps the box, red line, button re-enabled', async (_n, join) => {
    route(box('none'), { join });
    mount(plain());
    fireEvent.click(await screen.findByRole('button', { name: 'Join London group' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Could not join. Try again.');
    const btn = screen.getByRole('button', { name: 'Join London group' }) as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    expect(screen.getByTestId('after-party-box').getAttribute('data-state')).toBe('none');
  });
});

describe('open: unread badge and the chat button', () => {
  const [, home] = SCREENS[0];
  it.each([
    ['0', { ok: true, muted: false, unread: 0 }, null],
    ['4', { ok: true, muted: false, unread: 4 }, '4'],
    ['muted', { ok: true, muted: true, unread: 7 }, null],
    ['120 -> 99+', { ok: true, muted: false, unread: 120 }, '99+'],
  ])('unread %s', async (_n, unread, text) => {
    route(box('open'), { unread });
    mount(home());
    await screen.findByTestId('after-party-box');
    await waitFor(() => expect(rpcNames()).toContain('get_party_chat_unread_v1'));
    await settle();
    const b = screen.queryByTestId('after-party-unread');
    if (text === null) expect(b).toBeNull();
    else {
      expect(b?.textContent).toBe(text);
      expect(b?.getAttribute('aria-label')).toBe(`${text} new messages`);
    }
  });
  it('Open the chat navigates to the party chat', async () => {
    route(box('open'));
    mount(home());
    fireEvent.click(await screen.findByRole('button', { name: 'Open the chat' }));
    expect(await screen.findByTestId('chat-route')).toBeTruthy();
  });
});

describe('parsePartyBox', () => {
  it('trims to the date key and drops unknown states', () => {
    expect(parsePartyBox(box('in', { party_date: '2026-12-05T00:00:00' }))?.date).toBe('2026-12-05');
    expect(parsePartyBox(box('weird'))).toBeNull();
    expect(parsePartyBox(box('none', { city_name: '' }))).toBeNull();
    expect(parsePartyBox(null)).toBeNull();
  });
});

describe('review nit N2: the order-poll path keeps occurrenceId', () => {
  it('?o= tickets carry occurrenceId through the ...t spread', async () => {
    api.readOrderStatus.mockResolvedValue({ status: 'paid', ticketCount: 1, eventTitle: 'Party', eventDate: '2099-12-05', eventId: 'e1', retryLater: false });
    api.fetchOrderQr.mockResolvedValue({ kind: 'ok', tickets: [{ ticketId: 't1', typeName: 'Party', qrToken: 'tok', checkedIn: false, shortCode: null, occurrenceId: OCC }] });
    api.fetchMyTickets.mockResolvedValue({ kind: 'ok', reply: { tickets: [], truncated: false, totalCount: 0 } });
    const real = await vi.importActual<typeof import('../../../tickets/useTicketCard')>('../../../tickets/useTicketCard');
    const { result } = renderHook(() => real.useTicketCard(), { wrapper: ({ children }) => <MemoryRouter initialEntries={[`/app?o=${ORDER}`]}>{children}</MemoryRouter> });
    await waitFor(() => expect(result.current.view.kind).toBe('tickets'));
    const v = result.current.view as Extract<CardView, { kind: 'tickets' }>;
    expect(v.tickets[0].occurrenceId).toBe(OCC);
  });
});
