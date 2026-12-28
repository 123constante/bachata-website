// @vitest-environment jsdom
// Admin editor job 3: the one raffle box. Every control sends its one real command and shows the server's answer.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-28' }));
import { RaffleBox } from '../RaffleBox';
import { raffleNightsQueryKey } from '../raffleApi';

const READ = 'organiser_raffle_nights_v1';
const night = (id: string, date: string, over: Record<string, unknown> = {}) => ({ occurrence_id: id, date, chip: 'open', raffle_on: true, can_set: true, winner_role: null, winners_count: 2, entries_count: 0, ...over });
const read = (over: Record<string, unknown> = {}) => ({ ok: true, series_id: 's1', role: 'admin', can_edit: true, series_raffle_enabled: true, series_raffle_locked: false, series_raffle_audience: 'new_only', series_raffle_audience_admin_set: false, nights: [night('later', '2027-01-08'), night('n1', '2027-01-01'), night('old', '2026-12-18', { chip: 'past' })], ...over });
type Ans = { data?: unknown; error?: { message: string } | null } | Error | Promise<unknown>;
const serve = (data: unknown, ans: Ans = { data: { ok: true } }) => h.rpc.mockImplementation((fn: string) => {
  if (fn === READ) return Promise.resolve({ data, error: null });
  return ans instanceof Error ? Promise.reject(ans) : ans instanceof Promise ? ans : Promise.resolve({ data: null, error: null, ...ans });
});
const writes = () => h.rpc.mock.calls.filter((c) => c[0] !== READ);
let qc: QueryClient;
const wrap = (isAdmin = true) => { qc = new QueryClient({ defaultOptions: { queries: { retry: false } } }); return render(<QueryClientProvider client={qc}><RaffleBox seriesId="s1" isAdmin={isAdmin} /></QueryClientProvider>); };
const tap = (id: string) => fireEvent.click(screen.getByTestId(id));
const alertText = async () => (await screen.findByRole('alert')).textContent;

beforeEach(() => { h.rpc.mockReset(); });
afterEach(cleanup);

const OFF = () => { fireEvent.click(screen.getByText('Off')); fireEvent.click(screen.getByText('Turn off')); };
const WIN = () => { fireEvent.click(screen.getByLabelText('One more')); fireEvent.click(screen.getByLabelText('One more')); tap('raffle-winners-save'); };
const CONTROLS: [string, () => void, string, Record<string, unknown>][] = [
  ['switch', OFF, 'organiser_raffle_series_set_v1', { p_series_id: 's1', p_enabled: false }],
  ['who can win', () => tap('raffle-audience-anyone'), 'organiser_raffle_audience_set_v1', { p_series_id: 's1', p_audience: 'anyone' }],
  ['role', () => tap('raffle-role-leader'), 'organiser_raffle_night_role_set_v1', { p_occurrence_id: 'n1', p_role: 'leader' }],
  ['winners', WIN, 'organiser_raffle_night_winners_set_v1', { p_occurrence_id: 'n1', p_count: 4 }],
  ['lock', () => tap('raffle-lock-go'), 'admin_raffle_series_lock_set_v1', { p_series_id: 's1', p_locked: true }],
];

describe('raffle box: every control sends its one command', () => {
  it.each(CONTROLS)('%s: once, exact args, even on a second tap while saving', async (name, act, fn, args) => {
    let done: (v: unknown) => void = () => undefined;
    serve(read(), new Promise((r) => { done = r; }));
    wrap();
    await screen.findByTestId('raffle-box');
    act();
    // the second tap, while the first save runs
    if (name === 'winners') tap('raffle-winners-save'); else if (name === 'switch') fireEvent.click(screen.getByText('Off')); else act();
    await waitFor(() => expect(writes()).toEqual([[fn, args]]));
    done({ data: { ok: true }, error: null });
    await waitFor(() => expect(h.rpc.mock.calls.filter((c) => c[0] === READ)).toHaveLength(2));
    expect(writes()).toHaveLength(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it.each(CONTROLS)('%s: no signal says not saved', async (_n, act) => {
    serve(read(), new Error('Failed to fetch'));
    wrap();
    await screen.findByTestId('raffle-box');
    act();
    expect(await alertText()).toBe('Not saved. Your choices are still here.');
  });
  it('has no control outside the mapped ones', async () => {
    serve(read());
    wrap();
    const box = await screen.findByTestId('raffle-box');
    expect([...box.querySelectorAll('button')].map((b) => b.getAttribute('data-testid') ?? b.getAttribute('aria-label') ?? b.textContent)).toEqual(
      ['On', 'Off', 'raffle-audience-new_only', 'raffle-audience-anyone', 'raffle-role-anyone', 'raffle-role-leader', 'raffle-role-follower', 'One less', 'One more', 'raffle-lock-go']);
    expect(box.querySelector('input')).toBeNull();
  });
});

describe('raffle box: refusals', () => {
  it.each([
    ['holds_locked_win', 'A winner has a place on a coming event, so you cannot switch it off. Message us.'],
    ['raffle_locked', 'Bachata Calendar has locked this raffle. Message us to change it. Nothing was changed.'],
    ['view_only', 'Only an owner or manager can do this: ask an owner. Nothing was changed.'],
    ['not_authorised', 'You no longer have access to this event. Nothing was changed.'],
  ])('switch, %s', async (reason, words) => {
    serve(read(), { data: { ok: false, reason } });
    wrap();
    await screen.findByTestId('raffle-box');
    OFF();
    expect(await alertText()).toBe(words);
  });
  it.each([
    ['raffle_locked: the raffle for this event is locked', 'Bachata Calendar has locked this raffle. Message us to change it. Nothing was changed.'],
    ['night_past: this night has already finished', 'This event has passed. Nothing was changed.'],
    ['below_locked: this night already has 2 winners', 'This night already has 2 winners'],
    ['invalid_count: winners must be 1 to 10', 'Winners must be 1 to 10'],
    ['permission_denied: only an owner', 'Only an owner can change this. Ask an owner. Nothing was changed.'],
  ])('winners, %s: words shown, chosen count kept', async (message, words) => {
    serve(read(), { error: { message } });
    wrap();
    await screen.findByTestId('raffle-box');
    WIN();
    expect(await alertText()).toBe(words);
    expect(screen.getByTestId('raffle-winners-n').textContent).toBe('4');
    expect(screen.getByTestId('raffle-winners-save')).toBeTruthy();
  });
});

describe('raffle box: who sees what', () => {
  it('lock reads the raffle again through its query key', async () => {
    serve(read({ series_raffle_locked: true }), { data: { ok: true, raffle_locked: false } });
    wrap();
    await screen.findByTestId('raffle-box');
    const inv = vi.spyOn(qc, 'invalidateQueries');
    expect(screen.getByTestId('raffle-series-unlock-first').textContent).toBe('Unlock the raffle first');
    expect(screen.getByTestId('raffle-next-locked').textContent).toBe('Unlock the raffle first');
    expect((screen.getByTestId('raffle-role-leader') as HTMLButtonElement).disabled).toBe(true);
    tap('raffle-lock-go');
    await waitFor(() => expect(inv).toHaveBeenCalledWith({ queryKey: raffleNightsQueryKey('s1') }));
    expect(writes()).toEqual([['admin_raffle_series_lock_set_v1', { p_series_id: 's1', p_locked: false }]]);
  });
  it.each([['owner', true], ['manager', false], ['contributor', false]])('%s: no lock; role and winners only for an owner', async (role, night1) => {
    serve(read({ role, can_edit: role !== 'contributor' }));
    wrap(false);
    await screen.findByTestId('raffle-box');
    expect(screen.queryByTestId('raffle-lock')).toBeNull();
    expect(!!screen.queryByTestId('raffle-next')).toBe(night1);
    expect((screen.getByText('Off') as HTMLButtonElement).disabled).toBe(!night1);
  });
  it('an owner of a locked raffle is told to message us', async () => {
    serve(read({ role: 'owner', series_raffle_locked: true }));
    wrap(false);
    expect((await screen.findByTestId('raffle-series-locked-on')).textContent).toContain('Bachata Calendar has locked this raffle.');
    expect(screen.queryByText('Unlock the raffle first')).toBeNull();
  });
  it('who can win set by us: greyed words, no control', async () => {
    serve(read({ series_raffle_audience_admin_set: true }));
    wrap();
    expect((await screen.findByTestId('raffle-audience-set')).textContent).toBe('New people only. Set in the raffle list');
    expect(screen.queryByTestId('raffle-audience-anyone')).toBeNull();
  });
  it.each([['raffle off', { series_raffle_enabled: false, nights: [night('n1', '2027-01-01', { raffle_on: false, chip: 'closed' })] }], ['no dates', { nights: [] }], ['only past dates', { nights: [night('o', '2026-12-01', { chip: 'past' })] }]])('%s: no next-event part', async (_n, over) => {
    serve(read(over));
    wrap();
    await screen.findByTestId('raffle-box');
    expect(screen.queryByTestId('raffle-next')).toBeNull();
  });
  it('not a member: no box. Loading says so', async () => {
    serve({ ok: false, reason: 'not_authorised' });
    const { container } = wrap(false);
    expect(container.textContent).toBe('Loading the raffle...');
    await waitFor(() => expect(container.innerHTML).toBe(''));
  });
});
