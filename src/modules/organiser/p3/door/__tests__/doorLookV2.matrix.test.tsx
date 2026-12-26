// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ScannerDeps } from '../camera';

/*
 * Door scanner, new look (flag organiserLookNight) x every state x flag on/off.
 * Prod door-list shapes (survey 2026-11-18, counts only): one series with 4 tickets (3 in, 1 void left out),
 * two with types and none sold, 107 with no ticket types.
 */
const fl = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'organiserLookNight' ? fl.on : (t as Record<string | symbol, unknown>)[k]) }) };
});
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
import { Door } from '../DoorScreen';
import { R4GuestListV2 } from '../../r4/R4GuestListV2';

const row = (id: string, name: string | null, inAt: string | null, q = 1) => ({ ticket_id: id, first_name: name, quantity_in_order: q, ticket_type_name: 'General entry', checked_in_at: inAt });
const MIXED = { result: 'ok', rows: [row('t1', 'Amira', '2026-11-14T20:12:00Z'), row('t2', 'Zoe', null), row('t3', 'Maya', null, 2)], truncated: false, in_count: 1, total_count: 3 };
const NONE = { result: 'ok', rows: [], truncated: false, in_count: 0, total_count: 0 };
const TRUNC = { ...MIXED, truncated: true };
const NOT_ALLOWED = { result: 'not_allowed', rows: [], truncated: false, in_count: null, total_count: null };
const NO_NIGHT = { result: 'wrong_night', rows: [], truncated: false, in_count: null, total_count: null };
const IN = { result: 'ok', first_name: 'Zoe', ticket_type_name: 'General entry', quantity: 1, checked_in_at: '2026-11-19T20:00:00Z', checked_in_by_first_name: null, in_count: 2, total_count: 3 };

const liveDeps: ScannerDeps = { getStream: async () => ({ getTracks: () => [{ stop: vi.fn() }] }) as unknown as MediaStream, makeDetector: async () => async () => null, every: 50 };
const camErr = (name: string): ScannerDeps => ({ ...liveDeps, getStream: async () => { throw Object.assign(new Error('x'), { name }); } });

function show(opts: { deps?: ScannerDeps; sc?: boolean; seat?: boolean } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><Door seriesId="ser-1" deps={opts.deps ?? liveDeps} shortCodes={opts.sc ?? true} nightName="Friday Social" seatOnly={opts.seat} /></MemoryRouter>
    </QueryClientProvider>,
  );
}
const answer = (list: unknown, checkIn: unknown = IN, undo?: unknown) => rpc.mockImplementation(async (fn: string) => {
  if (fn === 'ticket_door_list_v3') return { data: list, error: null };
  if (fn === 'ticket_undo_check_in_v1') return { data: undo ?? { result: 'ok', undone: true, in_count: 1, total_count: 3 }, error: null };
  return { data: checkIn, error: null };
});
const calls = (fn: string) => rpc.mock.calls.filter(([f]) => f === fn);
const v2 = () => screen.getByTestId('door-screen').dataset.look === 'v2';
const toList = () => fireEvent.click(screen.getByTestId('door-tab-list'));

beforeEach(() => { rpc.mockReset(); });
afterEach(() => { cleanup(); fl.on = false; });

describe.each([[false], [true]])('flag organiserLookNight=%s', (on) => {
  beforeEach(() => { fl.on = on; });
  it('header, tabs and look marker', async () => {
    answer(MIXED); show();
    expect(v2()).toBe(on);
    if (on) expect(screen.getByText('Friday Social').className).toBe('evs-l2');
    else expect(screen.getByTestId('door-title').textContent).toContain('Friday Social');
    expect(screen.getByTestId('door-back')).toBeTruthy();
    expect(screen.getByTestId('door-tab-scan')).toBeTruthy();
    expect(screen.getByTestId('door-tab-list')).toBeTruthy();
    await waitFor(() => expect(screen.getAllByTestId('door-count')[0].textContent).toContain('1 of 3 in'));
  });
  it('seat-only: back goes to site home', () => {
    answer(MIXED); show({ seat: true });
    expect(screen.getByTestId('door-back').getAttribute('href')).toBe('/');
  });
  it.each([
    ['mixed', MIXED, 3, 2], ['truncated', TRUNC, 3, 2],
  ])('list %s', async (_n, list, nRows, nTick) => {
    answer(list); show(); toList();
    expect((await screen.findAllByTestId('door-row')).length).toBe(nRows);
    expect(screen.getAllByTestId('door-row-checkin')).toHaveLength(nTick);
    expect(screen.getAllByTestId('door-row-status')).toHaveLength(1);
    expect(!!screen.queryByTestId('door-truncated')).toBe(list.truncated);
    if (list.truncated) expect(screen.getByTestId('door-truncated').textContent).toContain('first 500');
  });
  it('zero sold says what to do', async () => {
    answer(NONE); show();
    await screen.findByTestId('door-empty');
    expect(screen.getByText('No tickets sold yet')).toBeTruthy();
    expect(screen.getByText('Go to the event page')).toBeTruthy();
    expect(screen.getByTestId('door-count').textContent).toBe('0 of 0 in');
  });
  it('zero sold, door seat: no organiser link', async () => {
    answer(NONE); show({ seat: true });
    await screen.findByTestId('door-empty');
    expect(screen.queryByText('Go to the event page')).toBeNull();
  });
  it('not on the team: card with Check again and a way out', async () => {
    answer(NOT_ALLOWED); show();
    expect(await screen.findByText('CANNOT CHECK TICKETS')).toBeTruthy();
    expect(screen.getByTestId('door-act-recheck')).toBeTruthy();
    expect(screen.getByTestId('door-notallowed-back')).toBeTruthy();
  });
  it('every night ended', async () => {
    answer(NO_NIGHT); show(); toList();
    expect((await screen.findByTestId('door-list-no-night')).textContent).toContain('No night of this event is on now');
  });
  it('list read fails: Try again', async () => {
    rpc.mockImplementation(async () => ({ data: null, error: { message: 'x', code: 'XX' } }));
    show(); toList();
    expect((await screen.findByTestId('door-list-error', {}, { timeout: 5000 })).textContent).toContain('Check the signal, then try again');
  });
  it('signed out', async () => {
    rpc.mockImplementation(async () => ({ data: null, error: { code: '42501' } }));
    show();
    expect((await screen.findByTestId('door-signed-out', {}, { timeout: 5000 })).textContent).toContain('Sign in again');
  });
  it('camera denied still offers the steps, the code box and the list', async () => {
    answer(MIXED); show({ deps: camErr('NotAllowedError') });
    await screen.findByTestId('door-cam-help');
    expect(screen.getByTestId('door-cam-steps')).toBeTruthy();
    expect(screen.getByTestId('door-codebox')).toBeTruthy();
    expect(screen.getByTestId('door-cam-openlist')).toBeTruthy();
  });
  it('no camera: list opens with the dead-camera line and the code box', async () => {
    answer(MIXED); show({ deps: camErr('NotFoundError') });
    expect((await screen.findByTestId('door-cam-dead')).textContent).toContain('No camera found');
    expect(screen.getByTestId('door-codebox')).toBeTruthy();
  });
  it('typed short code: one command, and the let-in card says LET IN', async () => {
    answer(MIXED); show({ deps: camErr('NotAllowedError') });
    await screen.findByTestId('door-codebox');
    fireEvent.change(screen.getByTestId('door-code-input'), { target: { value: 'K7M2QX' } });
    await act(async () => { fireEvent.click(screen.getByTestId('door-code-check')); });
    expect((await screen.findByTestId('door-headline')).textContent).toBe('LET IN');
    expect(calls('ticket_check_in_by_code_v3')).toHaveLength(1);
    expect(screen.getByTestId('door-act-scan')).toBeTruthy();
  });
  it('bad typed code: reason shown, nothing sent, text kept', async () => {
    answer(MIXED); show({ deps: camErr('NotAllowedError') });
    await screen.findByTestId('door-codebox');
    fireEvent.change(screen.getByTestId('door-code-input'), { target: { value: 'K7' } });
    fireEvent.click(screen.getByTestId('door-code-check'));
    expect(screen.getByTestId('door-code-why')).toBeTruthy();
    expect((screen.getByTestId('door-code-input') as HTMLInputElement).value).toBe('K7');
    expect(calls('ticket_check_in_by_code_v3')).toHaveLength(0);
  });
  it('search finds a name; no match offers Clear search', async () => {
    answer(MIXED); show(); toList();
    await screen.findAllByTestId('door-row');
    fireEvent.change(screen.getByTestId('door-search'), { target: { value: 'zo' } });
    expect(screen.getAllByTestId('door-row')).toHaveLength(1);
    fireEvent.change(screen.getByTestId('door-search'), { target: { value: 'qq' } });
    expect(screen.getByTestId('door-no-match').textContent).toContain('Clear search');
  });
  it('a list check-in sends the command once; Undo sends one undo', async () => {
    answer(MIXED); show(); toList();
    const btns = await screen.findAllByTestId('door-row-checkin');
    await act(async () => { fireEvent.click(btns[0]); });
    expect((await screen.findByTestId('door-undo-text')).textContent).toContain('Zoe is in. 2 of 3 in.');
    expect(calls('ticket_check_in_by_id_v3')).toHaveLength(1);
    await act(async () => { fireEvent.click(screen.getByTestId('door-undo-btn')); });
    await waitFor(() => expect(calls('ticket_undo_check_in_v1')).toHaveLength(1));
    expect(screen.getByTestId('door-undo-close')).toBeTruthy();
  });
  it('offline check-in: banner says what to do', async () => {
    rpc.mockImplementation(async (fn: string) => {
      if (fn === 'ticket_door_list_v3') return { data: MIXED, error: null };
      throw new Error('network');
    });
    show({ deps: camErr('NotAllowedError') });
    await screen.findByTestId('door-codebox');
    fireEvent.change(screen.getByTestId('door-code-input'), { target: { value: 'K7M2QX' } });
    await act(async () => { fireEvent.click(screen.getByTestId('door-code-check')); });
    expect((await screen.findByTestId('door-offline-banner')).textContent).toContain('NO SIGNAL');
  });
  it('too many wrong codes: paused banner points to the list', async () => {
    answer(MIXED, { result: 'too_many_attempts' }); show({ deps: camErr('NotAllowedError') });
    await screen.findByTestId('door-codebox');
    fireEvent.change(screen.getByTestId('door-code-input'), { target: { value: 'K7M2QX' } });
    await act(async () => { fireEvent.click(screen.getByTestId('door-code-check')); });
    await screen.findByTestId('door-result');
    expect(screen.getByTestId('door-headline').textContent).toBe('TOO MANY WRONG CODES');
    expect(screen.getByTestId('door-act-list')).toBeTruthy();
  });
});

describe('new look only', () => {
  beforeEach(() => { fl.on = true; });
  it('scan face: the big number and Find by name', async () => {
    answer(MIXED); show();
    await waitFor(() => expect(screen.getByTestId('door-big').textContent).toBe('1'));
    expect(screen.getByText('Came in')).toBeTruthy();
    expect(screen.getByText('Still to come').parentElement!.textContent).toBe('2Still to come');
    fireEvent.click(screen.getByTestId('door-find-name'));
    expect((await screen.findAllByTestId('door-row')).length).toBe(3);
  });
});

describe('new look headings are dark ink (the global h2 rule is light)', () => {
  beforeEach(() => { fl.on = true; });
  const allDark = () => {
    const hs = Array.from(document.querySelectorAll('h2'));
    expect(hs.length).toBeGreaterThan(0);
    // .wk-door-h is the shared look's dark heading (theme/week.css).
    for (const h of hs) expect(h.classList.contains('wk-door-h') || h.style.color === 'rgb(29, 10, 3)').toBe(true);
  };
  it('empty face', async () => { answer(NONE); show(); await screen.findByTestId('door-empty'); allDark(); });
  it('result face', async () => {
    answer(MIXED); show({ deps: camErr('NotAllowedError') });
    await screen.findByTestId('door-codebox');
    fireEvent.change(screen.getByTestId('door-code-input'), { target: { value: 'K7M2QX' } });
    await act(async () => { fireEvent.click(screen.getByTestId('door-code-check')); });
    await screen.findByTestId('door-headline'); allDark();
  });
  it('signed-out face', async () => {
    rpc.mockImplementation(async () => ({ data: null, error: { code: '42501' } }));
    show(); await screen.findByTestId('door-signed-out', {}, { timeout: 5000 }); allDark();
  });
  it('guest list heading', () => {
    render(<MemoryRouter><R4GuestListV2 seriesId="ser-1" face="empty" onRetry={() => undefined} /></MemoryRouter>);
    allDark();
  });
});
