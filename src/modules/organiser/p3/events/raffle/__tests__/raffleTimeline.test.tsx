// @vitest-environment jsdom
// Timeline look (organiserLookNight): "Turn off?", hand-set dates, a lock while the question is open, a lost reply, a party still running.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...(await orig<object>()), flags: new Proxy({}, { get: (_t, k) => k === 'organiserLookNight' }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<object>()), londonTodayKey: () => '2027-01-01' }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a) } }));
vi.mock('../../../dash/pastNights', () => ({ fetchNightCount: async () => ({ cameIn: 41, ticketsSold: 58 }) }));

import { SeriesSwitchCard } from '../RaffleParts';
import { raffleNightsQueryKey } from '../raffleApi';
import { FINAL_REFUSALS, parseRead } from '../raffleModel';
import { R4RaffleNights } from '../../../r4/R4RaffleV2';
import { PastDateSheet } from '../../../r4/PastSheets';

const night = (date: string, o: Record<string, unknown> = {}) => ({ occurrence_id: `o-${date}`, date, chip: 'open', raffle_on: true, night_override: null, entries_count: 0, locked: false, ...o });
const read = (nights: unknown[], o: Record<string, unknown> = {}) => ({ ok: true, series_id: 's1', series_raffle_enabled: true, role: 'owner', can_edit: true, nights, ...o });
let data: unknown;
let save: () => Promise<{ data: unknown; error: { message: string } | null }>;
const reads = () => h.rpc.mock.calls.filter((c) => c[0] === 'organiser_raffle_nights_v1').length;
const saves = () => h.rpc.mock.calls.filter((c) => c[0] !== 'organiser_raffle_nights_v1');

beforeEach(() => {
  h.rpc.mockReset();
  save = async () => ({ data: { ok: true }, error: null });
  h.rpc.mockImplementation((fn: string) => (fn === 'organiser_raffle_nights_v1' ? Promise.resolve({ data, error: null }) : save()));
});
afterEach(cleanup);

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
  return qc;
};
const card = async () => { const qc = wrap(<SeriesSwitchCard seriesId="s1" />); await screen.findByTestId('raffle-series-switch'); return qc; };
const off = () => fireEvent.click(screen.getByRole('button', { name: 'Off' }));
const isOn = () => screen.getByTestId('raffle-series-switch').getAttribute('data-on');

describe('Turn off?', () => {
  it.each([
    ['a coming date has the raffle on', [night('2027-01-08')], true],
    ['today counts as coming', [night('2027-01-01')], true],
    ['every coming date off', [night('2027-01-08', { chip: 'closed', raffle_on: false })], false],
    ['only a cancelled date is on', [night('2027-01-08', { chip: 'cancelled' })], false],
    ['only past dates are on', [night('2026-12-18', { chip: 'past' })], false],
    ['today’s event has ended', [night('2027-01-01', { chip: 'past' })], false],
    ['no dates', [], false],
  ])('%s: asks %s', async (_n, nights, asks) => {
    data = read(nights);
    await card();
    off();
    expect(!!screen.queryByTestId('raffle-series-ask')).toBe(asks);
    await waitFor(() => expect(saves()).toHaveLength(asks ? 0 : 1));
  });
  it('names only dates switched on by hand, in full', async () => {
    data = read([night('2027-01-01', { night_override: true }), night('2027-01-08'), night('2027-01-15', { night_override: false, raffle_on: false, chip: 'closed' })]);
    await card();
    off();
    expect(screen.getByTestId('raffle-series-stay-on').textContent).toBe('Set by hand, so they stay on: Friday 1 January.');
  });
  it('Keep it on sends nothing; Turn off sends one save', async () => {
    data = read([night('2027-01-08')]);
    await card();
    off();
    fireEvent.click(screen.getByText('Keep it on'));
    expect(saves()).toHaveLength(0);
    off();
    fireEvent.click(screen.getByText('Turn off'));
    await waitFor(() => expect(saves()).toEqual([['organiser_raffle_series_set_v1', { p_series_id: 's1', p_enabled: false }]]));
  });
  it('winner locked while the question is open, server refuses: said in words', async () => {
    data = read([night('2027-01-08')]);
    save = async () => ({ data: { ok: false, reason: 'holds_locked_win' }, error: null });
    await card();
    off();
    fireEvent.click(screen.getByText('Turn off'));
    expect((await screen.findByTestId('raffle-series-error')).textContent).toBe('A winner has a place on a coming event, so you cannot switch it off. Message us.');
    expect(isOn()).toBe('1');
  });
  it('winner locked while the question is open, a new read lands first: the question closes and the reason shows', async () => {
    data = read([night('2027-01-08')]);
    const qc = await card();
    off();
    data = read([night('2027-01-08', { chip: 'drawn', locked: true, winner: { first_name: 'Ana' } })]);
    await act(async () => { await qc.invalidateQueries({ queryKey: raffleNightsQueryKey('s1') }); });
    expect((await screen.findByTestId('raffle-series-held')).textContent).toContain('A winner has a place on a coming event');
    expect(screen.queryByTestId('raffle-series-ask')).toBeNull();
    expect(saves()).toHaveLength(0);
  });
  it('saved but the reply is lost: the next read shows the true state', async () => {
    data = read([night('2027-01-08')]);
    save = async () => { data = read([night('2027-01-08', { chip: 'closed', raffle_on: false })], { series_raffle_enabled: false }); throw new TypeError('lost'); };
    await card();
    off();
    fireEvent.click(screen.getByText('Turn off'));
    await waitFor(() => expect(isOn()).toBe('0'));
    expect(reads()).toBeGreaterThan(1);
  });
});

it('raffle_locked cannot be fixed by retrying', () => expect(FINAL_REFUSALS.has('raffle_locked')).toBe(true));

it('the list marks dates set by hand from night_override', () => {
  const r = parseRead(read([night('2027-01-08', { night_override: true }), night('2027-01-15'), night('2027-01-22', { night_override: false, raffle_on: false, chip: 'closed' })]));
  if (r.kind !== 'ok') throw new Error('refused');
  wrap(<R4RaffleNights seriesId="s1" nights={r.read.nights} today="2027-01-01" />);
  expect([...document.querySelectorAll('li .tx')].map((e) => e.textContent)).toEqual(['Winner: not picked yet (set by hand)', 'Winner: not picked yet', 'Raffle off (set by hand)']);
});

describe('past date: party still running', () => {
  const winner = { first_name: 'Ana', win_id: 'w1', came: null, scanned: false };
  const show = async (cutoff_at: string) => {
    data = read([night('2026-12-31', { chip: 'drawn', winner, winners: [winner], cutoff_at })]);
    wrap(<PastDateSheet d={{ seriesId: 's1', date: '2026-12-31', occ: 'o-2026-12-31' }} onClose={() => {}} />);
    await screen.findByText('Did Ana come?');
    return screen.getByRole('button', { name: 'Yes' }) as HTMLButtonElement;
  };
  it('close time ahead: Yes and No wait, with the reason', async () => {
    const yes = await show(new Date(Date.now() + 3_600_000).toISOString());
    expect(yes.disabled).toBe(true);
    expect(screen.getByTestId('pst-running').textContent).toBe('You can answer when the party has finished.');
    expect(screen.queryByTestId('pst-why')).toBeNull();
  });
  it('close time gone: the question can be answered', async () => {
    const yes = await show(new Date(Date.now() - 3_600_000).toISOString());
    expect(yes.disabled).toBe(false);
    expect(screen.queryByTestId('pst-running')).toBeNull();
  });
  it('failed save keeps the choice available and says it did not save', async () => {
    save = async () => ({ data: { status: 'not_past' }, error: null });
    const yes = await show(new Date(Date.now() - 3_600_000).toISOString());
    fireEvent.click(yes);
    expect((await screen.findByRole('alert')).textContent).toBe('That did not save. Try again.');
    expect(yes.disabled).toBe(false);
  });
});
