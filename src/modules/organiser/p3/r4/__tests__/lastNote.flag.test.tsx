// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

/* organiserMatchEventPage on My events: Last night note, Keep it going, removed-series chip. */
const send = vi.hoisted(() => vi.fn());
const refetch = vi.hoisted(() => vi.fn());
const wsd = vi.hoisted(() => ({
  end: { kind: 'until_date', date: '2026-12-18' } as { kind: string; date?: string },
  weekdays: [5] as number[], format: 'recurring', lifecycle: 'live', interval: 1, flagOff: false,
}));
const series = () => ({ id: 'a', version: 4, format: wsd.format, lifecycle_status: wsd.lifecycle, recurrence_rule: { mode: 'weekly', interval: wsd.interval, weekdays: wsd.weekdays, end: wsd.end } });
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<typeof import('@/lib/londonDate')>()), londonTodayKey: () => '2026-12-11' }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null }));
// The list's repeat rules come in one batch read.
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: async (_fn: string, a: { p_series_ids: string[] }) => ({ data: a.p_series_ids.map((id) => ({ id, ok: true, data: { recurrence_rule: series().recurrence_rule } })), error: null }) },
}));
vi.mock('../../../shared/runCommands', () => ({
  useEventWorkspace: () => ({ data: { series: series() }, refetch }),
  fetchEventWorkspace: async () => ({ series: series() }),
  eventWorkspaceQueryKey: (id: string) => ['ws', id],
  useSendOnce: () => send,
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on: Record<string, boolean> = { organiserLookEvents: true, organiserMatchMyEvents: true, organiserMatchEventPage: true };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? !wsd.flagOff : typeof k === 'string' && k in on ? on[k] : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4Events } from '../R4Events';

const ev = { today: '2026-12-11', page: { id: 'o1', role: 'owner', series: [] }, loading: false, error: false as boolean, noPage: false, retry: () => {}, eventId: null, event: null, choose: () => {}, rows: [] as unknown[] };
vi.mock('../EventChoice', () => ({ useEventChoice: () => ev }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
const row = (id: string, name: string, date: string, upcoming: number) => ({ id, name, lifecycle: 'live', kind: 'weekly', status: { key: 'live', past: false, label: 'Live' }, next: { date, status: 'scheduled' }, nextTime: '9pm', nextStart: '21:00', place: null, upcoming, publicEventRef: id, cover: 'x' });
const wrap = (state?: unknown) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[{ pathname: '/account/p3/events', state }]}><R4Events /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); send.mockReset(); refetch.mockReset(); wsd.end = { kind: 'until_date', date: '2026-12-18' }; wsd.weekdays = [5]; wsd.format = 'recurring'; wsd.lifecycle = 'live'; wsd.interval = 1; wsd.flagOff = false; ev.rows = []; });

describe('Last night note', () => {
  it('shows, and Keep it going sends end none once even on a double tap', async () => {
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3)];
    let release: () => void = () => {};
    send.mockImplementation(() => new Promise<void>((r) => { release = r; }));
    wrap();
    expect(await screen.findByText(/^Last night: \w{3} 18 Dec$/)).toBeTruthy();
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
    fireEvent.click(await screen.findByTestId('r4me-keep'));
    await waitFor(() => expect(screen.getByTestId('r4me-lastnote-error').textContent).toBe('Something went wrong. Please try again.'));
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

type Shape = { name: string; upcoming: number; next: string; end?: { kind: string; date?: string }; weekdays?: number[]; lifecycle?: string; format?: string; interval?: number; text: string | null };
const SHAPES: Shape[] = [
  { name: '0 coming nights, until today, Friday rule', upcoming: 0, next: '2026-12-04', end: { kind: 'until_date', date: '2026-12-11' }, text: 'Fri 11 Dec' },
  { name: '1 coming night, until next Friday', upcoming: 1, next: '2026-12-18', text: 'Fri 18 Dec' },
  { name: 'many coming nights', upcoming: 3, next: '2026-12-18', text: 'Fri 18 Dec' },
  { name: 'Thursday rule, until a Friday reads Thursday', upcoming: 1, next: '2026-12-17', weekdays: [4], end: { kind: 'until_date', date: '2026-12-18' }, text: 'Thu 17 Dec' },
  { name: 'Thursday rule, until Friday today: last night already gone', upcoming: 0, next: '2026-12-04', weekdays: [4], end: { kind: 'until_date', date: '2026-12-11' }, text: null },
  { name: 'paused series', upcoming: 3, next: '2026-12-18', lifecycle: 'paused', text: null },
  { name: 'draft series', upcoming: 3, next: '2026-12-18', lifecycle: 'draft', text: null },
  { name: 'fortnightly rule', upcoming: 1, next: '2026-12-18', interval: 2, text: null },
  { name: 'two weekdays', upcoming: 3, next: '2026-12-18', weekdays: [5, 6], text: null },
  { name: 'course format', upcoming: 3, next: '2026-12-18', format: 'course', text: null },
  { name: 'until in the past', upcoming: 3, next: '2026-12-18', end: { kind: 'until_date', date: '2026-12-01' }, text: null },
  { name: 'no end', upcoming: 1, next: '2026-12-18', end: { kind: 'none' }, text: null },
];
describe('Last night note, every series shape', () => {
  it.each(SHAPES)('$name', async (sh) => {
    wsd.end = sh.end ?? { kind: 'until_date', date: '2026-12-18' };
    wsd.weekdays = sh.weekdays ?? [5]; wsd.lifecycle = sh.lifecycle ?? 'live'; wsd.format = sh.format ?? 'recurring'; wsd.interval = sh.interval ?? 1;
    ev.rows = [row('a', 'Bachata Fridays', sh.next, sh.upcoming)];
    wrap();
    if (sh.text) expect((await screen.findByTestId('r4me-lastnote')).textContent).toContain(`Last night: ${sh.text}`);
    else { await new Promise((r) => setTimeout(r, 20)); expect(screen.queryByTestId('r4me-lastnote')).toBeNull(); }
  });
});

describe('switch off with a warm workspace cache', () => {
  it('does not turn a one-night series into a series', async () => {
    wsd.flagOff = true;
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 1)];
    const client = new QueryClient();
    client.setQueryData(['ws', 'a'], { series: series() });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/account/p3/events']}><R4Events /></MemoryRouter></QueryClientProvider>);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('r4me-edit-all')).toBeNull();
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
