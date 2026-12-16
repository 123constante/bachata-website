// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { EventWorkspace } from '../../../events/eventModel';

/* pause-until W10: Push back quick picks count from the current back-on date; "Paused until <day>" reaches the events list once. */
const f = vi.hoisted(() => ({ pauseUntil: true, evp: true }));
const run = vi.hoisted(() => vi.fn());
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const on: Record<string, boolean> = { organiserLookEvents: true, organiserMatchMyEvents: true };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'pauseUntil' ? f.pauseUntil : k === 'organiserMatchEventPage' ? f.evp : typeof k === 'string' && k in on ? on[k] : t[k as string]) }) };
});
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-15' }));
vi.mock('../../../events/eventsApi', async (orig) => ({ ...((await orig()) as object), useOrganiserHome: () => ({ data: { organisers: [{ role: 'owner', series: [{ id: 's1' }] }] } }) }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [{ key: 'n', label: 'No reason' }], isError: false, refetch: () => {} }) }));
// Events list harness (as r4/__tests__/matchEventStates.flag.test.tsx): RemovedToast stands in as the would-be SECOND toast.
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...((await orig()) as object), runSeriesCommand: run }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null }));
const ev = { today: '2026-12-15', page: { id: 'o1', role: 'owner', series: [] }, loading: false, error: false, noPage: false, retry: () => {}, eventId: null, event: null, choose: () => {}, rows: [] as unknown[] };
vi.mock('../../r4/EventChoice', () => ({ useEventChoice: () => ev }));
vi.mock('../../r4/r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => <p data-testid="r4-toast">old toast</p>, useNoPageRedirect: () => ({ loading: false, to: null }) }));

import { pausePicks, pausedToast } from '../eventStatusModel';
import { PauseUntilSheet } from '../EventStatusSheets';
import { PausedCard } from '../PausedCard';
import { EventStatus } from '../useEventStatus';
import { R4Events } from '../../r4/R4Events';

const TODAY = '2026-12-15';
/** Every Wednesday for 60 weeks from 16 Dec 2026 (prod shape: weekly series, nights well past the 100-row cap would page; 60 is enough). */
const WEDS = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 16 + 7 * i)).toISOString().slice(0, 10));
const after = (k: string) => WEDS.filter((n) => n > k);

afterEach(() => { cleanup(); run.mockReset(); ev.rows = []; f.pauseUntil = true; f.evp = true; });

describe('W10 pausePicks: counting base', () => {
  it('Push back from a far back-on date (20 Jan): three picks, all after it', () => {
    const p = pausePicks(after('2027-01-20'), TODAY, '2027-01-20');
    expect(p).toEqual([{ label: '1 week', date: '2027-01-27' }, { label: '2 weeks', date: '2027-02-03' }, { label: '1 month', date: '2027-02-24' }]);
    expect(p.every((x) => x.date > '2027-01-20')).toBe(true);
  });
  it('before W10 (from today) only one pick survived with the same nights: the walk bug', () => {
    expect(pausePicks(after('2027-01-20'), TODAY)).toHaveLength(1);
  });
  it('never on or before backOn, even when a night sits exactly at backOn', () => {
    const p = pausePicks(WEDS, TODAY, '2027-01-20');
    expect(p.map((x) => x.date).every((d) => d > '2027-01-20')).toBe(true);
  });
  it('capped at today+365, not backOn+365; backOn over 335 days away: fewer picks, no crash', () => {
    const last = '2027-12-15';
    const far = '2027-11-24'; // 344 days away
    const p = pausePicks(after(far), TODAY, far);
    expect(p.length).toBeLessThan(3);
    expect(p.every((x) => x.date <= last)).toBe(true);
    expect(pausePicks(after('2027-12-10'), TODAY, '2027-12-10')).toEqual([]);
  });
  it('push with null backOn counts from today; change mode (no from) unchanged', () => {
    expect(pausePicks(WEDS, TODAY, null)).toEqual(pausePicks(WEDS, TODAY));
    expect(pausePicks(WEDS, TODAY)).toEqual([{ label: '1 week', date: '2026-12-23' }, { label: '2 weeks', date: '2026-12-30' }, { label: '1 month', date: '2027-01-20' }]);
  });
  it('no nights after backOn: no picks, and the sheet shows the existing empty words', () => {
    expect(pausePicks([], TODAY, '2027-01-20')).toEqual([]);
    render(<PauseUntilSheet change name="Coco Loco" nights={[]} today={TODAY} pickFrom="2027-01-20" failure={null} onClose={vi.fn()} onConfirm={vi.fn()} onClearFailure={vi.fn()} />);
    expect(screen.queryAllByTestId('evs-quick')).toHaveLength(0);
    fireEvent.click(screen.getByTestId('evs-cal'));
    expect(screen.getByTestId('evs-no-nights').textContent).toContain('No coming dates to pick.');
  });
});

const mkWs = (backOn: string | null, lifecycle = 'paused') => ({
  series: { id: 's1', name: 'Coco Loco', version: 4, format: 'recurring', recurrence_rule: null, lifecycle_status: lifecycle, removed_dates: [] },
  dates: WEDS.map((d, i) => ({ id: `o${i}`, occurrence_date: d, lifecycle_status: 'scheduled' })),
  backOn,
}) as unknown as EventWorkspace;
const card = (backOn: string | null, openPicker: boolean) => {
  const save = vi.fn(async (..._a: unknown[]) => ({ ok: true, error: null }));
  render(<QueryClientProvider client={new QueryClient()}><PausedCard ws={mkWs(backOn)} saveNow={save as never} onResume={vi.fn()} openPicker={openPicker} /></QueryClientProvider>);
  return save;
};
const tiles = () => screen.getAllByTestId('evs-quick').map((b) => b.textContent);

describe('W10 PausedCard: which base the sheet gets', () => {
  it('Push back (email link) with backOn 20 Jan: three tiles after it', () => {
    card('2027-01-20', true);
    expect(tiles()).toEqual(['1 weekWed 27 Jan 2027', '2 weeksWed 3 Feb 2027', '1 monthWed 24 Feb 2027']);
  });
  it('Change the date: counts from today, unchanged', () => {
    card('2027-01-20', false);
    fireEvent.click(screen.getByTestId('paused-change'));
    expect(tiles()).toEqual(['1 weekWed 23 Dec', '2 weeksWed 30 Dec', '1 monthWed 20 Jan 2027']);
  });
  it('Push back with no back-on date: counts from today', () => {
    card(null, true);
    expect(tiles()[0]).toBe('1 weekWed 23 Dec');
  });
});

/** The event page, and the events list the organiser lands on (real R4Events, flags.organiserMatchEventPage on). */
function Where() { const l = useLocation(); return <p data-testid="where" data-path={l.pathname} />; }
const page = (saveNow: ReturnType<typeof vi.fn>) => {
  ev.rows = [];
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/account/p3/events/s1']}><Routes>
    <Route path="/account/p3/events/s1" element={<><Where /><EventStatus ws={mkWs(null, 'live')} weekly={false} saveNow={saveNow as never} /></>} />
    <Route path="/account/p3/events" element={<><Where /><R4Events /></>} />
  </Routes></MemoryRouter></QueryClientProvider>);
  fireEvent.click(screen.getByTestId('evs-link'));
  fireEvent.click(screen.getByTestId('evs-pause-instead'));
};

describe('W10 toast after Pause', () => {
  it('words: "Paused until 23 Dec" (sheet button format), "Paused" for Not sure yet', () => {
    expect(pausedToast('2026-12-23')).toBe('Paused until 23 Dec');
    expect(pausedToast(null)).toBe('Paused');
  });
  it('a dated pause lands on the events list with exactly ONE "Paused until <day>"', async () => {
    const saveNow = vi.fn(async (..._a: unknown[]) => ({ ok: true, error: null }));
    page(saveNow);
    fireEvent.click(screen.getByText('1 week'));
    expect(screen.getByTestId('evs-confirm').textContent).toBe('Pause until 23 Dec');
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(screen.getByTestId('where').getAttribute('data-path')).toBe('/account/p3/events'));
    await waitFor(() => expect(screen.getAllByText('Paused until 23 Dec')).toHaveLength(1));
    expect(screen.queryByTestId('r4-toast')).toBeNull();
    // The editor's own toast is silenced (it would unmount with the page anyway).
    expect((saveNow.mock.calls[0][3] as { quiet?: boolean }).quiet).toBe(true);
  });
  it('Not sure yet carries "Paused"', async () => {
    page(vi.fn(async (..._a: unknown[]) => ({ ok: true, error: null })));
    fireEvent.click(screen.getByTestId('evs-not-sure'));
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(screen.getByTestId('r4me-removed').textContent).toBe('Paused'));
    expect(screen.queryByTestId('r4-toast')).toBeNull();
  });
  it('a refused pause navigates nowhere and keeps the picked date', async () => {
    const saveNow = vi.fn(async (..._a: unknown[]) => ({ ok: false, error: 'x', raw: { text: 'version_conflict', network: false } }));
    page(saveNow);
    fireEvent.click(screen.getByText('1 week'));
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(screen.getByTestId('evs-error')).toBeTruthy());
    expect(screen.getByTestId('where').getAttribute('data-path')).toBe('/account/p3/events/s1');
    expect(screen.getByTestId('evs-kept').textContent).toContain('23 Dec');
  });
  it('double tap sends once', async () => {
    let resolve: (v: unknown) => void = () => {};
    const saveNow = vi.fn(() => new Promise((r) => { resolve = r; }));
    page(saveNow);
    fireEvent.click(screen.getByText('1 week'));
    fireEvent.click(screen.getByTestId('evs-confirm'));
    fireEvent.click(screen.getByTestId('evs-confirm'));
    expect(saveNow).toHaveBeenCalledTimes(1);
    resolve({ ok: true, error: null });
    await waitFor(() => expect(screen.getByTestId('where').getAttribute('data-path')).toBe('/account/p3/events'));
  });
  it('switch off: the old Pause carries no words (unchanged), no picks sheet', async () => {
    f.pauseUntil = false;
    const saveNow = vi.fn(async (..._a: unknown[]) => ({ ok: true, error: null }));
    page(saveNow);
    expect(screen.queryByText('When is it back?')).toBeNull();
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(screen.getByTestId('where').getAttribute('data-path')).toBe('/account/p3/events'));
    expect(screen.queryByTestId('r4me-removed')).toBeNull();
    expect(saveNow.mock.calls[0][2]).toBe('Paused');
    expect(saveNow.mock.calls[0][3]).toEqual({ noUndo: true });
  });
});

/** W10b: the carried "Paused until <day>" must clear once the event is live again (it has no timeout of its own). */
describe('W10b carried words clear on restart', () => {
  const pausedRow = { id: 'a', name: 'Bachata Fridays', lifecycle: 'paused', kind: 'weekly', status: { key: 'hidden', past: false, label: 'Hidden' }, next: { date: '2026-12-18', status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', place: null, upcoming: 3, publicEventRef: 'a', cover: 'x' };
  const landed = () => {
    ev.rows = [pausedRow];
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}><MemoryRouter initialEntries={[{ pathname: '/account/p3/events', state: { p3Toast: 'Paused until 23 Dec' } }]}><R4Events /></MemoryRouter></QueryClientProvider>);
  };
  it('Start it again succeeds: "Paused until" is gone and "Event is live again" shows', async () => {
    run.mockResolvedValue({ ok: true, new_version: 3 });
    landed();
    await waitFor(() => expect(screen.getByText('Paused until 23 Dec')).toBeTruthy());
    fireEvent.click(screen.getByTestId('r4me-restart'));
    await waitFor(() => expect(screen.getByText('Event is live again')).toBeTruthy());
    expect(screen.queryByText('Paused until 23 Dec')).toBeNull();
    expect(screen.queryByTestId('r4me-removed')).toBeNull();
  });
  it('a refused restart keeps the message', async () => {
    run.mockRejectedValue(new Error('permission_denied'));
    landed();
    await waitFor(() => expect(screen.getByText('Paused until 23 Dec')).toBeTruthy());
    fireEvent.click(screen.getByTestId('r4me-restart'));
    await waitFor(() => expect(screen.getByTestId('r4me-restart-error')).toBeTruthy());
    expect(screen.getByText('Paused until 23 Dec')).toBeTruthy();
    expect(screen.queryByText('Event is live again')).toBeNull();
  });
});
