// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

/* Finished card "Make it live again": an ended series goes through series.resume_run, with set_lifecycle live only as the fallback. */
const run = vi.hoisted(() => vi.fn());
const f = vi.hoisted(() => ({ on: true }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...(await orig<typeof import('../../../shared/selfServeApi')>()), runSeriesCommand: run }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on: Record<string, boolean> = { organiserLookEvents: true, organiserMatchMyEvents: true };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? f.on : typeof k === 'string' && k in on ? on[k] : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4Events } from '../R4Events';

const ev = { today: '2026-12-11', page: { id: 'o1', role: 'owner', series: [] }, loading: false, error: false as boolean, noPage: false, retry: () => {}, eventId: null, event: null, choose: () => {}, rows: [] as unknown[] };
vi.mock('../EventChoice', () => ({ useEventChoice: () => ev }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));

const row = (extra = {}) => ({ id: 'a', name: 'Bachata Fridays', lifecycle: 'ended', kind: 'weekly', status: { key: 'finished', past: true, label: 'Finished' }, next: null, nextTime: '9pm', nextStart: '21:00', place: null, upcoming: 0, publicEventRef: 'a', cover: 'x', ...extra });
const mount = (state: unknown = { p3Finished: 'a' }) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}><MemoryRouter initialEntries={[{ pathname: '/account/p3/events', state }]}><R4Events /></MemoryRouter></QueryClientProvider>);
const kinds = () => run.mock.calls.map((c) => c[0].command.kind);
afterEach(() => { cleanup(); run.mockReset(); ev.rows = []; });

describe('Finished card: Make it live again', () => {
  it('ended sends series.resume_run {} only', async () => {
    ev.rows = [row()];
    run.mockResolvedValue({ ok: true, new_version: 3 });
    mount();
    fireEvent.click(screen.getByText('Make it live again'));
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    expect(run.mock.calls[0][0].command).toEqual({ kind: 'series.resume_run', payload: {} });
  });
  it.each(['no_saved_rule: no weekly rule was saved', 'invalid_state: only an ended event can be brought back this way (it is live)'])('%s then sends set_lifecycle live under a different key', async (msg) => {
    ev.rows = [row()];
    run.mockRejectedValueOnce(new Error(msg)).mockResolvedValueOnce({ ok: true });
    mount();
    fireEvent.click(screen.getByText('Make it live again'));
    await waitFor(() => expect(run).toHaveBeenCalledTimes(2));
    expect(kinds()).toEqual(['series.resume_run', 'series.set_lifecycle']);
    expect(run.mock.calls[1][0].command.payload).toEqual({ to: 'live' });
    expect(run.mock.calls[1][0].idempotency_key).not.toBe(run.mock.calls[0][0].idempotency_key);
  });
  it('any other refusal sends nothing more and shows the error', async () => {
    ev.rows = [row()];
    run.mockRejectedValueOnce(new Error('permission_denied'));
    mount();
    fireEvent.click(screen.getByText('Make it live again'));
    await waitFor(() => expect(screen.getByTestId('r4me-restart-error')).toBeTruthy());
    expect(kinds()).toEqual(['series.resume_run']);
  });
  it('paused: Start it again still sends set_lifecycle live', async () => {
    ev.rows = [row({ lifecycle: 'paused', status: { key: 'hidden', past: false, label: 'Hidden' }, next: { date: '2026-12-18', status: 'scheduled' }, upcoming: 3 })];
    run.mockResolvedValue({ ok: true });
    mount(null);
    fireEvent.click(screen.getByText('Start it again'));
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    expect(kinds()).toEqual(['series.set_lifecycle']);
  });
});
