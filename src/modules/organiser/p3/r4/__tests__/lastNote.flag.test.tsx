// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

/* organiserMatchEventPage on My events: Last night note, Keep it going, removed-series chip. */
const send = vi.hoisted(() => vi.fn());
const refetch = vi.hoisted(() => vi.fn());
const wsd = vi.hoisted(() => ({ end: { kind: 'until_date', date: '2999-12-18' } as { kind: string; date?: string } }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null }));
vi.mock('../../../shared/runCommands', () => ({
  useEventWorkspace: () => ({ data: { series: { id: 'a', version: 4, format: 'recurring', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [5], end: wsd.end } } }, refetch }),
  useSendOnce: () => send,
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on: Record<string, boolean> = { organiserLookEvents: true, organiserMatchMyEvents: true, organiserMatchEventPage: true };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (typeof k === 'string' && k in on ? on[k] : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4Events } from '../R4Events';

const ev = { today: '2026-12-11', page: { id: 'o1', role: 'owner', series: [] }, loading: false, error: false as boolean, noPage: false, retry: () => {}, eventId: null, event: null, choose: () => {}, rows: [] as unknown[] };
vi.mock('../EventChoice', () => ({ useEventChoice: () => ev }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
const row = (id: string, name: string, date: string, upcoming: number) => ({ id, name, lifecycle: 'live', kind: 'weekly', status: { key: 'live', past: false, label: 'Live' }, next: { date, status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', place: null, upcoming, publicEventRef: id, cover: 'x' });
const wrap = (state?: unknown) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[{ pathname: '/account/p3/events', state }]}><R4Events /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); send.mockReset(); refetch.mockReset(); wsd.end = { kind: 'until_date', date: '2999-12-18' }; ev.rows = []; });

describe('Last night note', () => {
  it('shows, and Keep it going sends end none once even on a double tap', async () => {
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3)];
    let release: () => void = () => {};
    send.mockImplementation(() => new Promise<void>((r) => { release = r; }));
    wrap();
    expect(screen.getByText(/^Last night: \w{3} 18 Dec$/)).toBeTruthy();
    const b = screen.getByTestId('r4me-keep');
    fireEvent.click(b); fireEvent.click(b);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].payload).toMatchObject({ weekdays: [5], end: { kind: 'none' } });
    expect(send.mock.calls[0][1]).toBe(4);
    release();
    await waitFor(() => expect(refetch).toHaveBeenCalled());
  });
  it('failure keeps the note and says what to do', async () => {
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3)];
    send.mockRejectedValue(new Error('boom'));
    wrap();
    fireEvent.click(screen.getByTestId('r4me-keep'));
    await waitFor(() => expect(screen.getByTestId('r4me-lastnote-error').textContent).toMatch(/Keep it going/));
    expect(screen.getByTestId('r4me-lastnote')).toBeTruthy();
  });
  it('no note without an end date or when it is past', () => {
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3)];
    wsd.end = { kind: 'none' };
    wrap();
    expect(screen.queryByTestId('r4me-lastnote')).toBeNull();
    cleanup();
    wsd.end = { kind: 'until_date', date: '2000-01-01' };
    wrap();
    expect(screen.queryByTestId('r4me-lastnote')).toBeNull();
  });
});

describe('removed series chip', () => {
  it('keeps the removed weekday as the first chip, on, and hides the head', () => {
    ev.rows = [row('b', 'Bachata Sundays', '2026-12-20', 3)];
    wrap({ p3Toast: 'Removed from your events.', p3RemovedDay: 'Friday' });
    const chips = screen.getAllByTestId('r4me-chip');
    expect(chips.map((c) => c.textContent)).toEqual(['Fridays', 'Sundays']);
    expect(chips[0].getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByTestId('r4me-share')).toBeNull();
    expect(screen.queryByTestId('r4me-edit-all')).toBeNull();
    fireEvent.click(chips[1]);
    expect(screen.getByTestId('r4me-edit-all')).toBeTruthy();
  });
});
