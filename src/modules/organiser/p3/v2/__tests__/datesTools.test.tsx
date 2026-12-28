// @vitest-environment jsdom
// Job 2a: the dates panel, and find / warning / cancel in All dates. The editor is real; only supabase answers are faked.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  user: { id: 'u1' } as { id: string } | null, admin: false, role: null as string | null,
  sent: [] as { fn: string; env: Record<string, unknown> }[],
  answer: null as null | (() => Promise<{ data: unknown; error: unknown }>),
}));
const COMMANDS = ['admin_bulk_occurrence_command_p5', 'occurrence_command_p5', 'series_command_p5', 'event_command_batch_p5', 'organiser_date_commands_batch_v1'];
vi.mock('@/integrations/supabase/client', () => {
  const reasons = Promise.resolve({ data: [{ key: 'venue', label: 'Venue not available' }, { key: 'no_reason', label: 'No reason' }], error: null });
  const chain: Record<string, unknown> = { order: () => reasons, then: (a: never, b: never) => Promise.resolve({ data: [], error: null }).then(a, b) };
  for (const k of ['select', 'is', 'eq', 'in', 'maybeSingle', 'single', 'limit']) chain[k] = () => chain;
  return { supabase: {
    rpc: (fn: string, args: { p_envelope?: Record<string, unknown> }) => {
      if (!COMMANDS.includes(fn)) return Promise.resolve({ data: null, error: null });
      h.sent.push({ fn, env: args.p_envelope ?? {} });
      return h.answer ? h.answer() : Promise.resolve({ data: { ok: true, data: {} }, error: null });
    },
    from: () => chain,
  } };
});
vi.mock('@/hooks/useAuth', async (orig) => ({ ...((await orig()) as object), useAuth: () => ({ user: h.user, isLoading: false }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isLoading: false }) }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: h.role ? { organisers: [{ role: h.role, series: [{ id: 's1' }] }] } : undefined }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [], isLoading: false }), venueName: () => null }));

import { EditorV2 } from '../EditorV2';
import { DateTools } from '../DateTools';
import { DatesSheet } from '../DatesSheet';
import { DatesPanel } from '../DatesPanel';
import { factsOf, planOf, startChoices } from '../whenModel';
import { addDaysToKey, londonTodayKey } from '@/lib/londonDate';
import { flags } from '@/lib/featureFlags';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const F = flags as { organiserExtraDate: boolean };
const today = londonTodayKey();
const day = (i: number, over: object = {}) => ({ id: `d${i}`, occurrence_date: addDaysToKey(today, 7 * i + 1), lifecycle_status: 'scheduled', version: 3, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, ...over }) as unknown as WorkspaceDate;
const many = (n: number) => Array.from({ length: n }, (_, i) => day(i));
const wsOf = (dates: WorkspaceDate[], series: object = {}, extra: object = {}) => ({
  series: { id: 's1', name: 'Fridays', format: 'recurring', lifecycle_status: 'live', version: 7, recurrence_rule: { mode: 'weekly', freq: 'weekly' }, default_start_date: addDaysToKey(today, -30), default_venue_id: null, default_description: 'Words', default_cover_image_url: null, payment_methods: null, default_ticket_url: null, removed_dates: [], ...series },
  dates, program: null, organiserIds: ['o1'], hasMore: false, nextBefore: null, ...extra,
}) as unknown as EventWorkspace;
const tick = (ms = 30) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const editor = (ws: EventWorkspace) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><BrowserRouter><EditorV2 ws={ws} /></BrowserRouter></QueryClientProvider>);
const tap = async (id: string, i = 0) => { fireEvent.click(screen.getAllByTestId(id)[i]); await tick(); };
/** Opens All dates, ticks the rows, picks "Venue not available" and stops at the confirm step. */
const toConfirm = async (...ticks: number[]) => {
  await tap('evs-all-dates');
  await tap('dates-select');
  for (const i of ticks) await tap('dates-row', i);
  await tap('dates-cancel');
  await tap('cancel-reason');
};
const go = () => screen.getByTestId('cancel-go') as HTMLButtonElement;

beforeEach(() => { F.organiserExtraDate = true; h.user = { id: 'u1' }; h.admin = false; h.role = null; h.sent = []; h.answer = null; sessionStorage.clear(); window.history.replaceState(null, '', '/event/s1'); });
afterEach(() => { F.organiserExtraDate = false; cleanup(); });

describe('All dates on a live weekly event', () => {
  it.each([['the page button', 'evs-all-dates'], ['the dates panel', 'panel-all']])('opens from %s', async (_n, id) => {
    editor(wsOf(many(5)));
    await tap(id);
    expect(screen.getAllByTestId('dates-row')).toHaveLength(5);
  });
  it('a row opens that night; nothing is sent', async () => {
    editor(wsOf(many(5)));
    await tap('evs-all-dates');
    await tap('dates-row', 2);
    expect(new URLSearchParams(window.location.search).get('night')).toBe('d2');
    expect(h.sent).toEqual([]);
  });
});

describe('cancelling dates', () => {
  it.each([['owner', true], ['manager', true], ['contributor', false]])('%s: Select and Add a date shown: %s', async (role, on) => {
    h.role = role as string;
    editor(wsOf(many(5)));
    await tap('evs-all-dates');
    expect(screen.getAllByTestId('dates-row')).toHaveLength(5);
    expect(!!screen.queryByTestId('dates-select')).toBe(on);
    expect(!!screen.queryByTestId('dates-add-open')).toBe(on);
  });
  it.each([['organiser', false], ['admin', true]])('several (%s): one bulk command on the event at its version', async (_n, admin) => {
    h.admin = admin;
    h.answer = async () => ({ data: { ok: true, data: { affected_count: 2 } }, error: null });
    editor(wsOf(many(5)));
    await toConfirm(0, 2);
    fireEvent.click(go()); await tick();
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0].fn).toBe('admin_bulk_occurrence_command_p5');
    expect(h.sent[0].env).toMatchObject({ target_id: 's1', expected_version: 7, command: { kind: 'occurrence.bulk_cancel', payload: { occurrence_ids: ['d0', 'd2'], reason: 'Venue not available' } } });
    expect(screen.queryByTestId('cancel-go')).toBeNull();
    expect(screen.getByText('2 dates cancelled')).toBeTruthy();
  });
  it('one: occurrence.cancel at that date\'s version', async () => {
    editor(wsOf(many(5)));
    await toConfirm(1);
    fireEvent.click(go()); await tick();
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0].fn).toBe('occurrence_command_p5');
    expect(h.sent[0].env).toMatchObject({ target_id: 'd1', expected_version: 3, command: { kind: 'occurrence.cancel', payload: { cancelled: true, reason: 'Venue not available' } } });
  });
  it('the button is off while it sends: a second tap sends nothing', async () => {
    h.answer = () => new Promise(() => undefined);
    editor(wsOf(many(5)));
    await toConfirm(0, 1);
    fireEvent.click(go()); fireEvent.click(go()); await tick();
    expect(go().disabled).toBe(true);
    expect(h.sent).toHaveLength(1);
  });
  it('no signal: says not saved, keeps the reason and the ticks, and the retry is the same write', async () => {
    h.answer = async () => ({ data: null, error: { message: 'TypeError: Failed to fetch' } });
    editor(wsOf(many(5)));
    await toConfirm(0, 1);
    fireEvent.click(go()); await tick();
    expect(screen.getByTestId('cancel-error').textContent).toBe('Not saved. Your choices are still here.');
    expect(screen.getByTestId('cancel-picked').textContent).toBe('Venue not available');
    expect(screen.queryByText('2 dates cancelled')).toBeNull();
    fireEvent.click(go()); await tick();
    expect(h.sent).toHaveLength(2);
    expect(h.sent[1].env.idempotency_key).toBe(h.sent[0].env.idempotency_key);
  });
  it('a refusal (not a member of this event) shows plain words; the rows and the reason stay', async () => {
    h.answer = async () => ({ data: null, error: { message: 'permission_denied: cannot edit this series', code: 'P0001' } });
    editor(wsOf(many(5)));
    await toConfirm(0, 1);
    fireEvent.click(go()); await tick();
    const words = screen.getByTestId('cancel-error').textContent ?? '';
    expect(words.length).toBeGreaterThan(10);
    expect(words).not.toMatch(/permission_denied|_/);
    expect(screen.getByTestId('cancel-picked')).toBeTruthy();
    expect(screen.getAllByTestId('dates-row')).toHaveLength(5);
  });
  it('the server cancelled none of them: never shown as saved', async () => {
    h.answer = async () => ({ data: { ok: true, data: { affected_count: 0 } }, error: null });
    editor(wsOf(many(5)));
    await toConfirm(0, 1);
    fireEvent.click(go()); await tick();
    expect(screen.getByTestId('cancel-error').textContent).toContain('Nothing was changed');
  });
  it('signed out: a sign-in prompt, nothing sent, the reason stays', async () => {
    h.user = null;
    editor(wsOf(many(5)));
    await toConfirm(0, 1);
    fireEvent.click(go()); await tick();
    expect(h.sent).toEqual([]);
    expect(screen.getByTestId('dates-signin')).toBeTruthy();
    expect(screen.getByTestId('cancel-picked')).toBeTruthy();
  });
  it('the sign-in trip keeps the ticks, and the list opens again after it', async () => {
    const goSignIn = vi.fn();
    const ws = wsOf(many(5));
    render(<QueryClientProvider client={new QueryClient()}><DateTools ws={ws} dates={ws.dates} today={today} status="live" onPick={vi.fn()} goSignIn={goSignIn} onCancel={async () => ({ ok: false, error: 'x', signedOut: true })} /></QueryClientProvider>);
    await tap('dates-select'); await tap('dates-row', 1); await tap('dates-cancel'); await tap('cancel-reason');
    fireEvent.click(go()); await tick();
    fireEvent.click(screen.getByTestId('dates-signin'));
    expect(goSignIn).toHaveBeenCalledTimes(1);
    cleanup();
    editor(ws); await tick();
    expect(screen.getAllByTestId('dates-row').map((r) => r.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false', 'false']);
    expect(h.sent).toEqual([]);
  });
});

describe('moving several dates', () => {
  const custom = { recurrence_rule: { mode: 'custom' } };
  const booked = () => [day(0, { tickets_sold: 2, going: 1, guest_list: 1 }), day(1, { tickets_sold: 0, going: 0, guest_list: 0 }), day(2, { going: 1 })];
  const reply = (data: object) => async () => ({ data: { ok: true, data }, error: null });
  const toMove = async (...ticks: number[]) => { await tap('evs-all-dates'); await tap('dates-select'); for (const i of ticks) await tap('dates-row', i); await tap('dates-move'); };
  const type = (v: string) => fireEvent.change(screen.getByTestId('dates-days'), { target: { value: v } });
  const send = () => screen.getByTestId('dates-move-go') as HTMLButtonElement;
  const text = (id: string) => screen.getByTestId(id).textContent;

  it.each([['organiser', false], ['admin', true]])('%s: the exact dates and days, once, on the event at its version', async (_n, admin) => {
    h.admin = admin;
    h.answer = reply({ shift_days: 14, affected_count: 2, notices: { queued: 6, people: 5, no_address: 1, guest_list_unreached: 1 } });
    editor(wsOf(booked(), custom));
    await toMove(0, 2); type('14');
    expect(h.sent).toEqual([]);
    fireEvent.click(send()); await tick();
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0].fn).toBe('admin_bulk_occurrence_command_p5');
    expect(h.sent[0].env).toMatchObject({ target_id: 's1', expected_version: 7 });
    expect(h.sent[0].env.command).toEqual({ kind: 'occurrence.bulk_shift', payload: { occurrence_ids: ['d0', 'd2'], shift_days: 14 } });
    expect(text('dates-moved')).toBe('2 dates moved. 5 people will be emailed. 1 could not be emailed, so you may want to tell them yourself.');
    expect(screen.queryByTestId('dates-move-go')).toBeNull();
  });
  it('before anything is sent: how many dates, the booked places, and the email', async () => {
    editor(wsOf(booked(), custom)); await toMove(0, 1, 2);
    expect(send().textContent).toBe('Move 3 dates');
    expect(text('dates-move-booked')).toMatch(/^5 places booked on .* and .*\. Booked people get an email with the new date\. 1 on the guest list cannot be emailed, so tell them yourself\.$/);
    expect(h.sent).toEqual([]);
  });
  it('only guest list booked: no email is promised', async () => {
    editor(wsOf([day(0, { tickets_sold: 0, going: 0, guest_list: 3 }), day(1)], custom)); await toMove(0);
    expect(text('dates-move-booked')).toMatch(/^3 places booked on .*\. 3 on the guest list cannot be emailed, so tell them yourself\.$/);
  });
  it('nobody booked says so; numbers the server did not send are not claimed to be nobody', async () => {
    editor(wsOf(booked(), custom)); await toMove(1);
    expect(text('dates-move-booked')).toBe('Nobody is booked on this date.');
    cleanup(); window.history.replaceState(null, '', '/event/s1');
    editor(wsOf(many(2), custom)); await toMove(0);
    expect(text('dates-move-booked')).toBe('We could not count everyone booked. Booked people get an email with the new date.');
  });
  it.each([
    ['no notices: nothing about email', { affected_count: 2 }, '2 dates moved.'],
    ['nobody to email', { affected_count: 2, notices: { queued: 0, people: 0, no_address: 0 } }, '2 dates moved.'],
    ['one person', { affected_count: 2, notices: { queued: 2, people: 1, no_address: 0 } }, '2 dates moved. 1 person will be emailed.'],
    ['one date left out', { affected_count: 1 }, '1 date moved. 1 date did not move: already cancelled or passed.'],
  ])('after: %s', async (_n, data, words) => {
    h.answer = reply(data);
    editor(wsOf(booked(), custom)); await toMove(0, 1); fireEvent.click(send()); await tick();
    expect(text('dates-moved')).toBe(words);
  });
  it('the server moved none: never shown as moved', async () => {
    h.answer = reply({ note: 'no eligible occurrences', affected_count: 0 });
    editor(wsOf(booked(), custom)); await toMove(0); fireEvent.click(send()); await tick();
    expect(text('dates-move-error')).toContain('Nothing was moved');
    expect(screen.queryByTestId('dates-moved')).toBeNull();
  });
  it('a second tap while it sends does nothing', async () => {
    h.answer = () => new Promise(() => undefined);
    editor(wsOf(booked(), custom)); await toMove(0, 1);
    fireEvent.click(send()); fireEvent.click(send()); await tick();
    expect(send().disabled).toBe(true);
    expect(h.sent).toHaveLength(1);
  });
  it('Earlier sends minus days; into the past, or not a whole number of days, cannot be sent', async () => {
    editor(wsOf(booked(), custom)); await toMove(1);
    await tap('dates-earlier'); type('9');
    expect(screen.getByTestId('dates-move-past')).toBeTruthy(); expect(send().disabled).toBe(true);
    for (const v of ['', '0', '1.5', '366']) { type(v); expect(send().disabled).toBe(true); }
    type('3'); fireEvent.click(send()); await tick();
    expect(h.sent[0].env.command).toMatchObject({ payload: { occurrence_ids: ['d1'], shift_days: -3 } });
  });
  it('no signal: not saved, everything stays, and the retry is the same write even when the event was read again', async () => {
    h.answer = async () => ({ data: null, error: { message: 'TypeError: Failed to fetch' } });
    const qc = new QueryClient();
    const el = (version: number) => { const ws = wsOf(booked(), { ...custom, version }); return <QueryClientProvider client={qc}><DatesSheet open dates={ws.dates} seriesStatus="live" onPick={vi.fn()} onClose={vi.fn()} ws={ws} onCancel={vi.fn()} /></QueryClientProvider>; };
    const r = render(el(7));
    await tap('dates-select'); await tap('dates-row', 0); await tap('dates-move'); type('5');
    fireEvent.click(send()); await tick();
    expect(text('dates-move-error')).toBe('Not saved. Your choices are still here.');
    expect((screen.getByTestId('dates-days') as HTMLInputElement).value).toBe('5');
    expect(screen.queryByTestId('dates-moved')).toBeNull();
    r.rerender(el(8));
    fireEvent.click(send()); await tick();
    expect(h.sent[1].env).toEqual(h.sent[0].env);
    // Closing the list and doing it again is still that write: the dates can never move twice.
    r.unmount(); render(el(9));
    await tap('dates-select'); await tap('dates-row', 0); await tap('dates-move'); type('5');
    fireEvent.click(send()); await tick();
    expect(h.sent[2].env).toEqual(h.sent[0].env);
  });
  it.each([
    ['a taken day', 'contract_violation: shift would collide with an existing date', /already has a date/],
    ['not a member', 'permission_denied: cannot edit this series', /^[^_]{10,}$/],
  ])('refused (%s): plain words, the ticks and the days stay', async (_n, message, words) => {
    h.answer = async () => ({ data: null, error: { message, code: 'P0001' } });
    editor(wsOf(booked(), custom)); await toMove(0, 1); type('5'); fireEvent.click(send()); await tick();
    expect(text('dates-move-error')).toMatch(words);
    expect((screen.getByTestId('dates-days') as HTMLInputElement).value).toBe('5');
    await tap('v2-sheet-close', 1);
    expect(screen.getAllByTestId('dates-row').map((x) => x.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'false']);
    expect(h.sent).toHaveLength(1);
  });
  it('signed out: a sign-in prompt, nothing sent, and the ticks and the days survive the trip', async () => {
    h.user = null;
    const goSignIn = vi.fn();
    const ws = wsOf(booked(), custom);
    editor(ws); await toMove(0); fireEvent.click(send()); await tick();
    expect(screen.getByTestId('dates-signin')).toBeTruthy(); expect(h.sent).toEqual([]);
    cleanup(); window.history.replaceState(null, '', '/event/s1');
    render(<DateTools ws={ws} dates={ws.dates} today={today} status="live" onPick={vi.fn()} goSignIn={goSignIn} onCancel={vi.fn()} onMove={async () => ({ ok: false, error: 'x', signedOut: true })} />);
    await tap('dates-select'); await tap('dates-row', 1); await tap('dates-move'); await tap('dates-earlier'); type('4');
    fireEvent.click(send()); await tick(); fireEvent.click(screen.getByTestId('dates-signin'));
    expect(goSignIn).toHaveBeenCalledTimes(1);
    cleanup(); editor(ws); await tick();
    expect(screen.getAllByTestId('dates-row')[1].getAttribute('aria-pressed')).toBe('true');
    await tap('dates-move');
    expect((screen.getByTestId('dates-days') as HTMLInputElement).value).toBe('4');
    expect(screen.getByTestId('dates-earlier').getAttribute('aria-pressed')).toBe('true');
    expect(h.sent).toEqual([]);
  });
});

describe('the list', () => {
  const list = (dates: WorkspaceDate[], ws = wsOf(dates), over: object = {}) =>
    render(<QueryClientProvider client={new QueryClient()}><DatesSheet open dates={dates} seriesStatus={ws.series.lifecycle_status} onPick={vi.fn()} onClose={vi.fn()} ws={ws} onCancel={vi.fn()} {...over} /></QueryClientProvider>);
  it('booked = tickets + going + guest list, on the row and before a cancel', async () => {
    list([day(0, { tickets_sold: 2, going: 3, guest_list: 4 }), day(1), day(2, { going: 1 })]);
    expect(screen.getAllByTestId('dates-booked').map((x) => x.textContent)).toEqual(['9 people booked', '1 person booked']);
    await tap('dates-select'); await tap('dates-all'); await tap('dates-cancel');
    expect(screen.getByText(/^10 people booked on /)).toBeTruthy();
  });
  it.each([[2, true], [3, true], [4, false]])('%i dates left: warning %s', (n, on) => {
    list(many(n as number));
    expect(!!screen.queryByTestId('dates-low')).toBe(on);
  });
  it('cancelled dates do not count as left; an unfinished list never warns', () => {
    list([...many(3), day(3, { lifecycle_status: 'cancelled' })]);
    expect(screen.getByTestId('dates-low').textContent).toContain('Only 3 dates left');
    cleanup();
    const d = many(2);
    list(d, wsOf(d, {}, { hasMore: true }));
    expect(screen.queryByTestId('dates-low')).toBeNull();
  });
  it.each(['ended', 'archived'])('no warning on an %s event', (st) => {
    list(many(1), wsOf(many(1), { lifecycle_status: st }));
    expect(screen.queryByTestId('dates-low')).toBeNull();
  });
  it('Find a date narrows the rows, and says so when there is none', () => {
    const d = [day(0, { occurrence_date: '2099-03-12' }), day(1, { occurrence_date: '2099-04-09' })];
    list(d);
    fireEvent.change(screen.getByTestId('dates-find'), { target: { value: '12 mar' } });
    expect(screen.getAllByTestId('dates-row')).toHaveLength(1);
    fireEvent.change(screen.getByTestId('dates-find'), { target: { value: 'zzz' } });
    expect(screen.queryByTestId('dates-row')).toBeNull();
    expect(screen.getByTestId('dates-none')).toBeTruthy();
  });
  it('Running since counts past nights that were not cancelled', () => {
    const d = many(4);
    list(d, wsOf([day(-3), day(-2, { lifecycle_status: 'cancelled' }), day(-1), ...d]));
    expect(screen.getByTestId('dates-since').textContent).toContain('2 nights so far');
  });
  it.each([['weekly', { mode: 'weekly' }, false], ['monthly', { mode: 'monthly' }, false], ['picked dates', { mode: 'custom' }, true], ['no rule', null, true]])('%s: Move shown %s, and never Put all back', async (_n, recurrence_rule, on) => {
    list(many(5), wsOf(many(5), { recurrence_rule }));
    await tap('dates-select'); await tap('dates-row');
    expect(!!screen.queryByTestId('dates-move')).toBe(on);
    expect(screen.getByTestId('v2-sheet').textContent).not.toMatch(/Put all back/);
    if (!on) expect(screen.getByTestId('v2-sheet').textContent).not.toMatch(/\bMove\b/);
  });
  it('not loaded: a loading line, never "no dates", and nothing to press', () => {
    list([], wsOf([]), { loading: true, onAddDate: vi.fn() });
    expect(screen.getByTestId('dates-loading')).toBeTruthy();
    expect(screen.queryByTestId('dates-empty')).toBeNull();
    expect(screen.queryByTestId('dates-low')).toBeNull();
    expect(screen.queryByTestId('dates-select')).toBeNull();
    expect((screen.getByTestId('dates-add-open') as HTMLButtonElement).disabled).toBe(true);
  });
  it('dates that could not be read: says so, with Try again', () => {
    const onRetry = vi.fn();
    list([], wsOf([]), { loading: true, onRetry });
    fireEvent.click(screen.getByTestId('dates-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('dates-empty')).toBeNull();
  });
});

describe('dates panel', () => {
  it('coming dates only, soonest first, tagged, with the booked count', () => {
    render(<DatesPanel today={today} selectedId="d1" onPick={vi.fn()} onAll={vi.fn()} dates={[day(2, { lifecycle_status: 'cancelled' }), day(1, { tickets_sold: 1, going: 2 }), day(-1), day(0, { added_by_hand: true })]} />);
    const rows = screen.getAllByTestId('panel-row');
    expect(rows).toHaveLength(3);
    expect(rows[0].textContent).toContain('Extra');
    expect(rows[1].textContent).toContain('3 booked');
    expect(rows[1].getAttribute('aria-pressed')).toBe('true');
    expect(rows[2].textContent).toContain('Off');
  });
  it('loading is never "No date"', () => {
    render(<DatesPanel loading today={today} selectedId={null} onPick={vi.fn()} onAll={vi.fn()} dates={[]} />);
    expect(screen.getByTestId('panel-loading')).toBeTruthy();
    expect(screen.queryByTestId('panel-empty')).toBeNull();
    expect((screen.getByTestId('panel-all') as HTMLButtonElement).disabled).toBe(true);
  });
  it('in the editor: a date opens that night, Whole event opens the event tab', async () => {
    editor(wsOf(many(3)));
    const q = () => new URLSearchParams(window.location.search);
    fireEvent.click(within(screen.getByTestId('dates-panel')).getAllByTestId('panel-row')[1]); await tick();
    expect(q().get('night')).toBe('d1');
    await tap('panel-whole');
    expect(q().get('tab')).toBe('every');
    expect(screen.getByTestId('panel-whole').getAttribute('aria-pressed')).toBe('true');
    await tap('panel-row', 0);
    expect(q().get('tab')).toBeNull();
    expect(h.sent).toEqual([]);
  });
  it('a one-off has no panel', () => {
    editor(wsOf(many(1), { format: 'one_off', recurrence_rule: null }));
    expect(screen.queryByTestId('dates-panel')).toBeNull();
  });
});

describe('hand-added dates survive a rule save', () => {
  const T = '2026-12-28'; // a Monday
  const row = (date: string, over: object = {}) => ({ id: `o-${date}`, occurrence_date: date, lifecycle_status: 'scheduled', version: 1, ...over }) as unknown as WorkspaceDate;
  const rule = { mode: 'weekly', interval: 1, weekdays: [5], end: { kind: 'none' } };
  const hand = row('2027-01-08', { added_by_hand: true });
  const ws = (removed: string[]) => wsOf([row('2027-01-01'), hand, row('2027-01-15'), row('2027-01-22')], { recurrence_rule: rule, removed_dates: removed, default_start_date: '2026-11-06' });
  it('a date taken off and added back by hand is not taken off again by the next save', () => {
    const f = factsOf(ws(['2027-01-08']), T);
    expect(f.answer).toBe('week');
    const p = planOf(f, { ...startChoices(f), off: [...startChoices(f).off, '2027-01-22'] }, T);
    expect(JSON.stringify(p?.steps)).toContain('o-2027-01-22');
    expect(JSON.stringify(p?.steps)).not.toContain('o-2027-01-08');
  });
  it('a later first night leaves it on', () => {
    const f = factsOf(ws([]), T);
    const p = planOf(f, { ...startChoices(f), first: '2027-01-15' }, T);
    expect(JSON.stringify(p?.steps)).toContain('o-2027-01-01');
    expect(JSON.stringify(p?.steps)).not.toContain('o-2027-01-08');
  });
});
