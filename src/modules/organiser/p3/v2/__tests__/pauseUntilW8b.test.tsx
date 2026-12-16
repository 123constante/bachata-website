// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-15' }));
import { PauseUntilSheet } from '../EventStatusSheets';
import { PausedCard, pausedCardShows } from '../PausedCard';
import { pauseFailure } from '../eventStatusModel';
import { setBackOnCommand } from '../../../shared/seriesCommands';
import { MemoryRouter } from 'react-router-dom';
import { EventStatus } from '../useEventStatus';
import { flags } from '@/lib/featureFlags';

vi.mock('../../tickets/TicketsEntry', () => ({
  TicketsEntry: ({ seriesId, startOn, onOrdersClose }: { seriesId: string; startOn?: string; onOrdersClose?: () => void }) => (
    <div data-testid="orders-overlay" data-series={seriesId} data-start={startOn}><button type="button" data-testid="orders-close" onClick={onOrdersClose}>x</button></div>
  ),
}));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: { organisers: [{ role: 'owner', series: [{ id: 's1' }] }] } }) }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [{ label: 'No reason' }], isError: false, refetch: vi.fn() }) }));

afterEach(cleanup);
const TODAY = '2026-12-15';
const NIGHTS = ['2026-12-16', '2026-12-23', '2026-12-30', '2027-01-06', '2027-01-13', '2027-01-20'];
const block = (rows: { date: string; occurrence_id: string | null }[]) => ({ text: `invalid_transition: pause_blocked_by_bookings ${JSON.stringify(rows)}`, network: false });
const sheet = (failure: { text: string; network: boolean }, onSeeTickets?: () => void, onSeeDates = vi.fn()) =>
  render(<PauseUntilSheet name="Coco Loco" nights={NIGHTS} today={TODAY} failure={failure} onClose={vi.fn()} onConfirm={vi.fn()} onClearFailure={vi.fn()} onSeeDates={onSeeDates} onSeeTickets={onSeeTickets} />);

describe('W8b blocked sheet: a date with day tickets only (occurrence_id null)', () => {
  it('mixed list: a null row shows the date and the words and opens tickets; a night row is the date only', () => {
    const tickets = vi.fn();
    const dates = vi.fn();
    sheet(block([{ date: '2026-12-23', occurrence_id: 'o1' }, { date: '2026-12-24', occurrence_id: null }]), tickets, dates);
    const rows = screen.getByTestId('evs-blocked-nights').querySelectorAll('li');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toBe('Wed 23 Dec');
    expect(rows[1].textContent).toBe('Thu 24 Dec \u00b7 Day tickets sold for this date');
    expect(screen.getByTestId('evs-blocked-head').textContent).toBe('2 dates have people booked');
    fireEvent.click(screen.getByTestId('evs-blocked-tickets'));
    expect(tickets).toHaveBeenCalledTimes(1);
    expect(dates).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toMatch(/pause_blocked|occurrence_id|null/);
  });
  it('a list of only null rows renders every row with the words', () => {
    sheet(block([{ date: '2026-12-24', occurrence_id: null }, { date: '2026-12-26', occurrence_id: null }]), vi.fn());
    expect(screen.getAllByTestId('evs-blocked-day-only')).toHaveLength(2);
    expect(screen.getAllByTestId('evs-blocked-tickets')).toHaveLength(2);
  });
  it('no tickets handler: the words show as plain text, no dead button', () => {
    sheet(block([{ date: '2026-12-24', occurrence_id: null }]));
    expect(screen.getByTestId('evs-blocked-day-only').textContent).toContain('Day tickets sold for this date');
    expect(screen.queryByTestId('evs-blocked-tickets')).toBeNull();
  });
  it('duplicate dates (a night and day tickets on the same day) render two rows without a key clash', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    sheet(block([{ date: '2026-12-23', occurrence_id: 'o1' }, { date: '2026-12-23', occurrence_id: null }]), vi.fn());
    expect(screen.getByTestId('evs-blocked-nights').querySelectorAll('li')).toHaveLength(2);
    expect(err.mock.calls.join(' ')).not.toMatch(/same key/);
    err.mockRestore();
  });
  it('100 rows all render, sorted by date', () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ date: `2027-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`, occurrence_id: i % 3 ? `o${i}` : null }));
    const f = pauseFailure(block(rows));
    expect(f.kind).toBe('blocked');
    if (f.kind !== 'blocked') return;
    expect(f.nights.map((n) => n.date)).toEqual([...rows.map((r) => r.date)].sort());
    sheet(block(rows), vi.fn());
    expect(screen.getByTestId('evs-blocked-nights').querySelectorAll('li')).toHaveLength(100);
  });
  it('null id with a missing date is the general error, never a half list', () => {
    sheet({ text: 'pause_blocked_by_bookings [{"occurrence_id":null}]', network: false }, vi.fn());
    expect(screen.queryByTestId('evs-blocked-nights')).toBeNull();
    expect(screen.getByTestId('evs-error')).toBeTruthy();
  });
  it('back_on_not_after_old asks for a day after the current one', () => {
    expect(pauseFailure({ text: 'invalid_payload: back_on_not_after_old', network: false })).toEqual({ kind: 'error', line: 'Pick a day after the current one', retry: false });
  });
});

describe('W8b blocked sheet wording by row mix (table)', () => {
  const N = { date: '2026-12-23', occurrence_id: 'o1' };
  const D = { date: '2026-12-24', occurrence_id: null };
  const table = [
    { name: 'all day-only', rows: [D, { ...D, date: '2026-12-26' }], pause: 'Refund those day tickets first. Then pause. Or pick an earlier return day.', change: 'Refund those day tickets first. Then change the date. Or pick an earlier return day.', goTo: false },
    { name: 'mixed', rows: [N, D], pause: 'Cancel those nights and refund the day tickets first. Then pause. Or pick an earlier return day.', change: 'Cancel those nights and refund the day tickets first. Then change the date. Or pick an earlier return day.', goTo: true },
    { name: 'no day-only', rows: [N, { ...N, date: '2026-12-30' }], pause: 'Cancel those dates first so everyone is told. Then pause. Or pick an earlier return day.', change: 'Cancel those dates first so everyone is told. Then change the date. Or pick an earlier return day.', goTo: true },
  ];
  for (const c of table) for (const change of [false, true]) {
    it(`${c.name} / ${change ? 'change' : 'pause'}`, () => {
      render(<PauseUntilSheet name="Coco Loco" nights={NIGHTS} today={TODAY} failure={block(c.rows)} change={change} onClose={vi.fn()} onConfirm={vi.fn()} onClearFailure={vi.fn()} onSeeDates={vi.fn()} onSeeTickets={vi.fn()} />);
      expect(document.querySelector('.pu-help')?.textContent).toBe(change ? c.change : c.pause);
      expect(!!screen.queryByTestId('evs-see-dates')).toBe(c.goTo);
      expect(screen.getByTestId('evs-pick-another')).toBeTruthy();
    });
  }
});

const mkWs = (backOn: string | null, lifecycle = 'paused') => ({
  series: { id: 's1', name: 'Coco Loco', version: 4, lifecycle_status: lifecycle, removed_dates: [] },
  dates: NIGHTS.map((d, i) => ({ id: `o${i}`, occurrence_date: d, lifecycle_status: 'scheduled' })),
  backOn,
}) as unknown as EventWorkspace;
const card = (openPicker: boolean, save = vi.fn(async () => ({ ok: true, error: null }))) => {
  render(<QueryClientProvider client={new QueryClient()}><PausedCard ws={mkWs('2026-12-23')} saveNow={save as never} onResume={vi.fn()} openPicker={openPicker} /></QueryClientProvider>);
  return save;
};
const sentPayload = (save: ReturnType<typeof vi.fn>) => (save.mock.calls[0][0] as { command: { kind: string; payload: unknown } }[])[0].command;

describe('W8b set_back_on payload: Push back vs Change the date', () => {
  it('Push back (email link, push true) sends after_current: true', async () => {
    const save = card(true);
    fireEvent.click(screen.getAllByTestId('evs-quick')[0]);
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(save).toHaveBeenCalled());
    const c = sentPayload(save);
    expect(c.kind).toBe('series.set_back_on');
    expect(c.payload).toEqual({ back_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), after_current: true });
  });
  it('Change the date (push false) never sends after_current', async () => {
    const save = card(false);
    fireEvent.click(screen.getByTestId('paused-change'));
    fireEvent.click(screen.getAllByTestId('evs-quick')[0]);
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(Object.keys(sentPayload(save).payload as object)).toEqual(['back_on']);
  });
  it('Push back refused as not after the old date: the date wording, no raw text', async () => {
    card(true, vi.fn(async () => ({ ok: false, error: 'x', raw: { text: 'invalid_payload: back_on_not_after_old', network: false } })) as never);
    fireEvent.click(screen.getAllByTestId('evs-quick')[0]);
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(screen.getByTestId('evs-error').textContent).toBe('Pick a day after the current one'));
    expect(document.body.textContent).not.toContain('back_on_not_after_old');
  });
  it('switch off: no paused card, and the command with no opts is exactly {back_on} as before', () => {
    expect(pausedCardShows(mkWs('2026-12-23'), TODAY, false)).toBe(false);
    expect(setBackOnCommand('2027-01-06')).toEqual({ kind: 'series.set_back_on', payload: { back_on: '2027-01-06' } });
    expect(setBackOnCommand(null, { afterCurrent: false })).toEqual({ kind: 'series.set_back_on', payload: { back_on: null } });
  });
});

describe('W8b fix 2: a day-tickets-only row opens the orders list from BOTH hosts', () => {
  const DAY = { text: `invalid_transition: pause_blocked_by_bookings ${JSON.stringify([{ date: '2026-12-24', occurrence_id: null }, { date: '2026-12-23', occurrence_id: 'o1' }])}`, network: false };
  const refused = (raw = DAY) => vi.fn(async () => ({ ok: false, error: 'x', raw }));
  const on = flags as unknown as { organiserTicketing: boolean; pauseUntil: boolean };
  const prev = { t: on.organiserTicketing, p: on.pauseUntil };
  afterEach(() => { on.organiserTicketing = prev.t; on.pauseUntil = prev.p; });
  const proof = async () => {
    fireEvent.click(await screen.findByTestId('evs-blocked-tickets'));
    const o = await screen.findByTestId('orders-overlay');
    expect(o.getAttribute('data-start')).toBe('orders');
    expect(o.getAttribute('data-series')).toBe('s1');
    expect(screen.queryByTestId('evs-blocked-nights')).toBeNull();
    fireEvent.click(screen.getByTestId('orders-close'));
    expect(screen.queryByTestId('orders-overlay')).toBeNull();
  };
  it('PausedCard (Change the date): the row opens orders, closing returns, the sheet is gone', async () => {
    on.organiserTicketing = true;
    render(<QueryClientProvider client={new QueryClient()}><PausedCard ws={mkWs('2026-12-23')} saveNow={refused() as never} onResume={vi.fn()} /></QueryClientProvider>);
    fireEvent.click(screen.getByTestId('paused-change'));
    fireEvent.click(screen.getAllByTestId('evs-quick')[0]);
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await proof();
  });
  it('EventStatus (Pause until): the row opens orders, closing returns', async () => {
    on.organiserTicketing = true;
    on.pauseUntil = true;
    const ws = mkWs(null, 'live');
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><EventStatus ws={ws} weekly saveNow={refused() as never} day="Wednesday" /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(screen.getByTestId('evs-link'));
    fireEvent.click(await screen.findByTestId('evs-pause-instead'));
    fireEvent.click((await screen.findAllByTestId('evs-quick'))[0]);
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await proof();
  });
  it('organiserTicketing off: the day-only row is plain text, no button', async () => {
    on.organiserTicketing = false;
    render(<QueryClientProvider client={new QueryClient()}><PausedCard ws={mkWs('2026-12-23')} saveNow={refused() as never} onResume={vi.fn()} /></QueryClientProvider>);
    fireEvent.click(screen.getByTestId('paused-change'));
    fireEvent.click(screen.getAllByTestId('evs-quick')[0]);
    fireEvent.click(screen.getByTestId('evs-confirm'));
    expect(await screen.findByTestId('evs-blocked-day-only')).toBeTruthy();
    expect(screen.queryByTestId('evs-blocked-tickets')).toBeNull();
    expect(screen.getByTestId('evs-pick-another')).toBeTruthy();
  });
});
