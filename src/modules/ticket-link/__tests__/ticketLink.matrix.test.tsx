// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

/*
 * /t/<code>: every view state, chosen by the real page from faked read results. Shapes from the prod survey
 * 2026-12-27 (counts only): night tickets with a night (55) and without (4), used / valid / void, recurring and one-off, no door seats.
 */
const h = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), doors: false, auth: { user: { id: 'u1' } as { id: string; is_anonymous?: boolean } | null, authStatus: 'ready', retryAuth: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a), from: (t: string) => h.from(t) } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => h.auth }));
vi.mock('@/lib/featureFlags', async (orig) => { const m = await orig<typeof import('@/lib/featureFlags')>(); return { ...m, flags: { ...m.flags, get signinDoors() { return h.doors; } } }; });
vi.mock('@/components/auth/CardSignInDoor', () => ({ CardSignInDoor: (p: { returnTo: string; onChecking: (b: boolean) => void }) => <button data-testid="box" data-return={p.returnTo} onClick={() => p.onChecking(true)}>box</button> }));
import TicketLinkPage from '../TicketLinkPage';

const CODE = 'ab'.repeat(32);
const SER = '11111111-1111-4111-8111-111111111111';
const NOW = new Date('2026-12-29T21:30:00Z'); // a Tuesday night
type Any = Record<string, unknown>;
const date = (id: string, day: string, start = `${day}T19:30:00+00:00`): Any => ({ id, occurrence_date: day, lifecycle_status: 'scheduled', version: 1, materialised_start_utc: start });
const DATES = [date('n3', '2027-01-05'), date('n2', '2026-12-29'), date('n1', '2026-12-22')];
const row = (o: Any = {}): Any => ({ ticket_id: 't1', first_name: 'Alex', quantity_in_order: 1, ticket_type_name: 'Door and class', checked_in_at: null, ...o });
const FAIL = { data: null, error: { message: 'Failed to fetch' } };

interface World { ticket?: Any | null | 'fail' | 'out'; type?: Any | null | 'fail'; list?: Any | 'fail'; dates?: Any[]; format?: string; program?: Any[]; hasMore?: boolean; zone?: string; ws?: 'fail'; seats?: Any[] | 'fail'; check?: Any | 'fail' | Promise<unknown>; undo?: Any | 'fail' }
let w: World;
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);
const answer = (r: string): Any => ({ result: r, ticket_type_name: 'Door and class', first_name: 'Alex', quantity: 1, checked_in_at: '2026-12-29T21:14:00Z', checked_in_by_first_name: 'Sam', in_count: 1, total_count: 2 });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  h.auth = { user: { id: 'u1' }, authStatus: 'ready', retryAuth: vi.fn() };
  h.doors = false;
  w = {
    ticket: { id: 't1', ticket_type_id: 'y1', occurrence_id: 'n2', checked_in_at: null },
    type: { name: 'Door and class', event_series_id: SER, occurrence_id: null, kind: 'night', admission_class: null },
    list: { result: 'ok', rows: [row()], truncated: false, in_count: 0, total_count: 1 }, dates: DATES, format: 'recurring', seats: [],
  };
  h.from.mockReset().mockImplementation((t: string) => {
    if (t !== 'ticket_types') throw new Error(`unexpected table ${t}`);
    const v = w.type;
    const OUT = { data: null, error: { code: '42501', message: 'permission denied' } };
    const q = { select: () => q, eq: () => q, maybeSingle: async () => (v === 'out' ? OUT : v === 'fail' ? FAIL : { data: v ?? null, error: null }) };
    return q;
  });
  h.rpc.mockReset().mockImplementation(async (fn: string) => {
    const give = (v: unknown) => (v === 'fail' ? FAIL : { data: v, error: null });
    if (fn === 'ticket_by_link_v1') return (w.ticket as unknown) === 'out' ? { data: null, error: { code: '42501', message: 'permission denied' } } : give(w.ticket ?? null);
    if (fn === 'ticket_door_list_v3') return give(w.list);
    if (fn === 'my_door_seats_v1') return give(w.seats === 'fail' ? 'fail' : { result: 'ok', rows: w.seats });
    if (fn === 'admin_event_workspace_p5') return w.ws === 'fail' ? FAIL : give({ series: { series: { id: SER, name: 'Tuesday Bachata Social', format: w.format, timezone: w.zone ?? null, lifecycle_status: 'active', version: 1 }, program: w.program ?? [], organisers: [] }, occurrences: w.dates, meta: { version: 1, has_more: !!w.hasMore } });
    if (fn === 'ticket_check_in_v3') return give(await w.check);
    if (fn === 'ticket_undo_check_in_v1') return give(w.undo);
    throw new Error(`unexpected rpc ${fn}`);
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const open = (code = CODE) => {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  return render(
    <QueryClientProvider client={client}><MemoryRouter initialEntries={[`/t/${code}`]}><Routes><Route path="/t/:code" element={<TicketLinkPage />} /></Routes></MemoryRouter></QueryClientProvider>,
  );
};
const settle = async (kind: string) => { await waitFor(() => expect(screen.getByTestId('ticket-link').getAttribute('data-state')).toBe(kind)); return screen.getByTestId('ticket-link').textContent ?? ''; };
const btn = (name: string | RegExp) => screen.queryByRole('button', { name });
const doorLink = () => screen.getByRole('link', { name: 'Open door screen' }).getAttribute('href');

describe('staff view x ticket shape', () => {
  const type = (o: Any) => ({ ...(w.type as Any), ...o });
  const ticket = (o: Any) => ({ ...(w.ticket as Any), ...o });
  const none = { result: 'ok', rows: [], truncated: false };
  const CASES: Array<[string, () => World, string[], boolean]> = [
    ['on tonight\u2019s list', () => ({}), ['Tuesday Bachata Social', 'Tue 29 December', 'Door and class', 'Alex'], true],
    ['no buyer name', () => ({ list: { ...none, rows: [row({ first_name: null })] } }), ['Door and class'], true],
    ['tonight, not on the list (void): the tap answers', () => ({ list: none }), ['Door and class'], true],
    ['list cut at 500', () => ({ list: { ...none, truncated: true } }), ['Door and class'], true],
    ['checked in tonight', () => ({ list: { ...none, rows: [row({ checked_in_at: '2026-12-29T21:14:00Z' })] } }), ['ALREADY IN', 'Checked in at 21:14'], false],
    ['checked in on an earlier night', () => ({ ticket: ticket({ occurrence_id: 'n1', checked_in_at: '2026-12-22T20:00:00Z' }), list: none }), ['ALREADY IN', 'Checked in at 20:00 on 22 December'], false],
    ['old ticket with no night, used', () => ({ ticket: ticket({ occurrence_id: null, checked_in_at: '2026-12-22T20:00:00Z' }), list: none }), ['ALREADY IN'], false],
    ['an earlier night, never used', () => ({ ticket: ticket({ occurrence_id: 'n1' }), list: none }), ['WRONG NIGHT', 'This ticket is for Tue 22 December, not tonight.'], false],
    ['a later night while one is on tonight', () => ({ ticket: ticket({ occurrence_id: 'n3' }), list: none }), ['WRONG NIGHT', 'This ticket is for Tue 5 January, not tonight.'], false],
    ['days before the night', () => ({ ticket: ticket({ occurrence_id: 'n3' }), dates: [DATES[0], DATES[2]] }), ['NOT OPEN YET', 'Check in opens on Tue 5 January.', 'Alex'], false],
    ['no night, one on tonight', () => ({ ticket: ticket({ occurrence_id: null }) }), ['Tue 29 December'], true],
    ['no night, next one days away', () => ({ ticket: ticket({ occurrence_id: null }), dates: [DATES[0], DATES[2]] }), ['NOT OPEN YET', 'Tue 5 January'], false],
    ['the night is on the ticket type', () => ({ ticket: ticket({ occurrence_id: null }), type: type({ occurrence_id: 'n3' }), list: none }), ['WRONG NIGHT'], false],
    ['every night over', () => ({ ticket: ticket({ occurrence_id: 'n1' }), dates: [DATES[2]], list: { result: 'wrong_night', rows: [] } }), ['WRONG NIGHT'], false],
    ['course ticket used on another night', () => ({ type: type({ kind: 'course' }), ticket: ticket({ occurrence_id: null, checked_in_at: '2026-12-22T20:00:00Z' }) }), ['Alex'], true],
    ['course ticket in tonight', () => ({ type: type({ kind: 'course' }), ticket: ticket({ occurrence_id: null }), list: { ...none, rows: [row({ checked_in_at: '2026-12-29T21:14:00Z' })] } }), ['ALREADY IN'], false],
    ['festival, third day, day ticket not on today\u2019s list', () => ({ format: 'festival', dates: [date('n2', '2026-12-27')], list: none }), ['Sun 27 December'], true],
    ['no start time, 21:30 on the night, no night on the ticket', () => ({ ticket: ticket({ occurrence_id: null }), dates: [DATES[0], { ...DATES[1], materialised_start_utc: null }] }), ['Tue 29 December'], true],
    ['newest 100 dates do not reach tonight', () => ({ ticket: ticket({ occurrence_id: null }), dates: [DATES[0]], hasMore: true }), ['Alex'], true],
  ];
  it.each(CASES)('%s', async (_n, world, words, canCheckIn) => {
    w = { ...w, ...world() };
    open();
    const text = await settle('staff');
    for (const x of words) expect(text).toContain(x);
    expect(!!btn('Check in')).toBe(canCheckIn);
    expect(doorLink()).toBe(`/door/${SER}`);
    expect(calls('ticket_check_in_v3')).toHaveLength(0);
  });
  it.each([
    ['untimed festival, third day, no night on the ticket: the night is still named', true],
    ['untimed festival with no programme days: no guess', false],
  ])('%s', async (_n, hasDays) => {
    const day = { ...DATES[1], occurrence_date: '2026-12-27', materialised_start_utc: null };
    const program = hasDays ? [0, 1, 2].map((o) => ({ day: { date_offset_days: o }, sections: [] })) : [];
    w = { ...w, format: 'festival', dates: [day], program, ticket: ticket({ occurrence_id: null }) };
    open();
    const text = await settle('staff');
    expect(text.includes('Sun 27 December')).toBe(hasDays);
  });
  // NOW = 29 December 21:30Z: 30 December 03:00 in Mumbai, 29 December 16:30 in New York.
  const next = [date('n2', '2026-12-30'), DATES[2]];
  const used = { ...none, rows: [row({ checked_in_at: '2026-12-29T21:14:00Z' })] };
  it.each([
    ['London, tomorrow night: not open yet', () => ({ dates: next }), 'NOT OPEN YET'],
    ['Mumbai, the same night is today there: open', () => ({ zone: 'Asia/Kolkata', dates: next }), 'Wed 30 December'],
    ['New York, tomorrow night: not open yet', () => ({ zone: 'America/New_York', dates: next }), 'NOT OPEN YET'],
    ['Mumbai, a 14:00 start on the 29th is over', () => ({ zone: 'Asia/Kolkata', dates: [date('n2', '2026-12-29', '2026-12-29T14:00:00+00:00')], list: { result: 'ok', rows: [], truncated: false } }), 'WRONG NIGHT'],
    ['Mumbai scan time', () => ({ zone: 'Asia/Kolkata', list: used }), 'Checked in at 02:44'],
    ['New York scan time', () => ({ zone: 'America/New_York', list: used }), 'Checked in at 16:14'],
  ] as Array<[string, () => World, string]>)('event clock: %s', async (_n, world, words) => {
    w = { ...w, ...world() };
    open();
    expect(await settle('staff')).toContain(words);
  });
  it('event clock: the tap\u2019s answer reads the scan time in New York', async () => {
    w = { ...w, zone: 'America/New_York', check: answer('already_in') };
    open();
    await settle('staff');
    fireEvent.click(btn('Check in')!);
    expect(await settle('result')).toContain('Scanned at 16:14 by Sam');
  });
  it('00:30, the night still on: Check in stays', async () => {
    vi.setSystemTime(new Date('2026-12-30T00:30:00Z'));
    open();
    await settle('staff');
    expect(btn('Check in')).not.toBeNull();
  });
});

describe('who sees what', () => {
  const seat = (id: string, name: string, day = '2026-12-29') => ({ event_series_id: id, series_name: name, occurrence_date: day });
  const PRIVATE = /Alex|Tuesday Bachata|December|Door and class/;
  it('signed out: public, nothing read, sign-in returns to this ticket', async () => {
    h.auth = { ...h.auth, user: null, authStatus: 'ready' };
    open();
    expect(await settle('public')).toContain('This is a ticket');
    fireEvent.click(btn('I am door staff')!);
    expect(decodeURIComponent(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')!)).toContain(`/t/${CODE}`);
    expect(h.from).not.toHaveBeenCalled(); expect(h.rpc).not.toHaveBeenCalled();
  });
  it('sign-in box (switch on): stays up while its own code signs the person in', async () => {
    h.doors = true; h.auth = { ...h.auth, user: null, authStatus: 'ready' };
    const v = open();
    await settle('public');
    fireEvent.click(btn('I am door staff')!);
    expect(screen.getByTestId('box').getAttribute('data-return')).toBe(`/t/${CODE}`);
    fireEvent.click(screen.getByTestId('box'));
    h.auth = { ...h.auth, user: { id: 'u1' }, authStatus: 'resolving' };
    v.rerender(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/t/${CODE}`]}><Routes><Route path="/t/:code" element={<TicketLinkPage />} /></Routes></MemoryRouter></QueryClientProvider>);
    expect(screen.getByTestId('box')).toBeTruthy();
    expect(h.from).not.toHaveBeenCalled();
  });
  it('a read refused because the session ended: public view with sign-in', async () => {
    w.ticket = 'out';
    open(); await settle('public');
    expect(btn('I am door staff')).not.toBeNull();
  });
  it('sign-in could not be read: Could not load, and Try again asks again', async () => {
    h.auth = { ...h.auth, user: null, authStatus: 'unavailable' };
    open(); await settle('load_error');
    fireEvent.click(btn('Try again')!);
    expect(h.auth.retryAuth).toHaveBeenCalledTimes(1);
  });
  it('auth still resolving: loading', async () => { h.auth = { ...h.auth, user: null, authStatus: 'resolving' }; open(); await settle('loading'); });
  it.each([['buyer (ticket readable, type not)', { type: null }], ['stranger', { ticket: null }]] as Array<[string, World]>)('%s: public, names nothing', async (_n, world) => {
    w = { ...w, ...world };
    open();
    const text = await settle('public');
    expect(text).not.toMatch(PRIVATE);
    expect(btn('I am door staff')).toBeNull();
    expect(screen.getByRole('link', { name: 'My tickets' }).getAttribute('href')).toBe('/account/my-tickets');
  });
  it.each(['abc', 'g'.repeat(64), 'a'.repeat(63)])('a cut-off link %s: public, no reads', async (bad) => {
    open(bad); await settle('public');
    expect(h.from).not.toHaveBeenCalled(); expect(h.rpc).not.toHaveBeenCalled();
  });
  it('helper: one button per open door; the tap goes to that door', async () => {
    w = { ...w, ticket: null, seats: [seat('s-a', 'Social A'), seat('s-b', 'Social B'), seat('s-a', 'Social A', '2026-12-30')], check: answer('ok') };
    open();
    expect(await settle('helper')).toContain('Which door are you on?');
    expect(screen.getAllByRole('button')).toHaveLength(2);
    fireEvent.click(btn(/Social B/)!);
    expect(await settle('result')).toContain('LET IN');
    expect(calls('ticket_check_in_v3')).toEqual([['ticket_check_in_v3', { p_qr_token: CODE, p_event_series_id: 's-b', p_occurrence_id: null }]]);
    expect(doorLink()).toBe('/door/s-b');
    expect(btn('Undo check-in')).toBeNull();
  });
  it('helper whose door closed: Check again reads only and says NO DOOR OPEN', async () => {
    w = { ...w, ticket: null, seats: [seat('s-a', 'Social A')], check: answer('not_allowed') };
    open(); await settle('helper');
    fireEvent.click(btn(/Social A/)!);
    await settle('result');
    w.seats = [];
    fireEvent.click(btn('Check again')!);
    expect(await settle('helper')).toContain('NO DOOR OPEN');
    expect(calls('ticket_check_in_v3')).toHaveLength(1);
  });
});

describe('a failed read is Could not load, never "not staff"', () => {
  it.each([['ticket', { ticket: 'fail' }], ['type', { type: 'fail' }], ['list', { list: 'fail' }], ['event', { ws: 'fail' }], ['seats', { ticket: null, seats: 'fail' }]] as Array<[string, World]>)('%s', async (_n, world) => {
    const good = w;
    w = { ...w, ...world };
    open();
    expect(await settle('load_error')).toContain('COULD NOT LOAD');
    w = good;
    fireEvent.click(btn('Try again')!);
    await settle('staff');
  });
});

describe('the tap', () => {
  it('a double tap calls check-in once and locks the button', async () => {
    let done!: (v: unknown) => void;
    w.check = new Promise((r) => { done = r; });
    open(CODE.toUpperCase()); await settle('staff');
    const b = btn('Check in')!;
    act(() => { b.click(); b.click(); });
    await waitFor(() => expect((btn(/Checking/) as HTMLButtonElement).disabled).toBe(true));
    done(answer('ok'));
    expect(await settle('result')).toContain('LET IN');
    expect(calls('ticket_check_in_v3')).toEqual([['ticket_check_in_v3', { p_qr_token: CODE, p_event_series_id: SER, p_occurrence_id: null }]]);
  });
  it.each([['already_in', 'ALREADY IN'], ['refunded', 'NOT VALID'], ['void', 'NOT VALID'], ['wrong_night', 'WRONG NIGHT'], ['wrong_day', 'WRONG DAY'], ['wrong_event', 'NOT FOR THIS EVENT'], ['unknown_code', 'CODE NOT RECOGNISED'], ['add_on_not_admission', 'NOT AN ENTRY TICKET'], ['unclassified_festival_type', 'CANNOT CHECK THIS TICKET'], ['not_allowed', 'CANNOT CHECK TICKETS']])('%s', async (r, words) => {
    w.check = answer(r);
    open(); await settle('staff');
    fireEvent.click(btn('Check in')!);
    expect(await settle('result')).toContain(words);
    expect(btn('Undo check-in')).toBeNull();
  });
  it('no signal, then Try again is the same tap', async () => {
    w.check = 'fail';
    open(); await settle('staff');
    fireEvent.click(btn('Check in')!);
    expect(await settle('result')).toContain('NO SIGNAL');
    w.check = answer('ok');
    fireEvent.click(btn('Try again')!);
    await waitFor(() => expect(screen.getByTestId('ticket-link').textContent).toContain('LET IN'));
    expect(calls('ticket_check_in_v3')).toHaveLength(2);
  });
  it('Undo: done goes back to the ticket, read afresh; failed or refused says so and stays', async () => {
    w.check = answer('ok'); w.undo = 'fail';
    open(); await settle('staff');
    fireEvent.click(btn('Check in')!);
    await settle('result');
    fireEvent.click(btn('Undo check-in')!);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Could not undo'));
    w.undo = { result: 'wrong_night', undone: false };
    fireEvent.click(btn('Undo check-in')!);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('This night has ended'));
    w.undo = { result: 'ok', undone: true };
    fireEvent.click(btn('Undo check-in')!);
    await settle('staff');
    expect(btn('Check in')).not.toBeNull();
    expect(calls('ticket_undo_check_in_v1').at(-1)).toEqual(['ticket_undo_check_in_v1', { p_ticket_id: 't1', p_event_series_id: SER, p_occurrence_id: null }]);
    expect(calls('ticket_door_list_v3')).toHaveLength(2);
  });
  it('the sign-in ran out: the public view with sign-in, not an answer card', async () => {
    open(); await settle('staff');
    h.rpc.mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'not signed in' } });
    fireEvent.click(btn('Check in')!);
    await settle('public');
    expect(btn('I am door staff')).not.toBeNull();
  });
});

it('noindex and no-referrer while open', async () => {
  open(); await settle('staff');
  expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex,nofollow');
  expect(document.head.querySelector('meta[name="referrer"]')?.getAttribute('content')).toBe('no-referrer');
});
