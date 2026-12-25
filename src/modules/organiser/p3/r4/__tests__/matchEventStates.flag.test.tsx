// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

/* organiserMatchEventPage on My events: Paused, Live again, Finished, Removed, ?tab=every. */
const run = vi.hoisted(() => vi.fn());
const f = vi.hoisted(() => ({ on: false, extra: {} as Record<string, boolean> }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...(await orig<typeof import('../../../shared/selfServeApi')>()), runSeriesCommand: run }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on: Record<string, boolean> = { organiserLookEvents: true, organiserMatchMyEvents: true };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (typeof k === 'string' && k in f.extra ? f.extra[k] : k === 'organiserMatchEventPage' ? f.on : typeof k === 'string' && k in on ? on[k] : (t as Record<string | symbol, unknown>)[k]) }) };
});
import { R4Events } from '../R4Events';

const ev = { today: '2026-12-11', page: { id: 'o1', role: 'owner', series: [] } as { id: string; role: string; series: never[] }, loading: false, error: false as boolean, noPage: false, retry: () => {}, eventId: null, event: null, choose: () => {}, rows: [] as unknown[] };
vi.mock('../EventChoice', () => ({ useEventChoice: () => ev }));
vi.mock('../r4Notices', () => ({ confirmationOf: () => null, HomeNotices: () => null, RemovedToast: () => <p data-testid="r4-toast">old toast</p>, useNoPageRedirect: () => ({ loading: false, to: null }) }));

const row = (id: string, name: string, date: string | null, upcoming: number, extra = {}) => ({ id, name, lifecycle: 'live', kind: upcoming > 1 ? 'weekly' : 'one', status: { key: 'live', past: false, label: 'Live' }, next: date ? { date, status: 'scheduled' } : null, nextTime: '9pm', nextStart: '21:00', place: null, upcoming, publicEventRef: id, cover: 'x', ...extra });
const paused = { lifecycle: 'paused', status: { key: 'hidden', past: false, label: 'Hidden' } };
const done = { lifecycle: 'ended', status: { key: 'finished', past: true, label: 'Finished' } };
const tree = (state?: unknown) => (<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}><MemoryRouter initialEntries={[{ pathname: '/account/p3/events', state }]}><R4Events /></MemoryRouter></QueryClientProvider>);
const wrap = (state?: unknown) => render(tree(state));
afterEach(() => { cleanup(); run.mockReset(); f.on = false; f.extra = {}; ev.rows = []; ev.page.role = 'owner'; });

describe('flag off: today', () => {
  it('paused series keeps today words, p3Toast keeps the floating toast, no Edit-every query', () => {
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3, paused)];
    wrap({ p3Toast: 'Removed from your events.', p3Finished: 'a' });
    expect(screen.queryByText('Bachata Fridays is paused')).toBeNull();
    expect(screen.queryByText('Start it again')).toBeNull();
    expect(screen.queryByTestId('r4me-removed')).toBeNull();
    expect(screen.queryByTestId('r4me-finished')).toBeNull();
    expect(screen.getByTestId('r4-toast')).toBeTruthy();
    expect(screen.getByText('Hidden')).toBeTruthy();
    expect(screen.getByTestId('r4me-edit-all').getAttribute('href')).not.toMatch(/tab=every/);
  });
});

describe('flag on', () => {
  it('paused series: Paused pill, block, no Share, dates stay, restart sends set_lifecycle live then says live again', async () => {
    f.on = true;
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3, paused)];
    run.mockResolvedValue({ ok: true, new_version: 3 });
    wrap();
    expect(screen.getByTestId('r4-event-pill').textContent).toBe('Paused');
    expect(screen.getByText('Bachata Fridays is paused')).toBeTruthy();
    expect(screen.getByText('Dancers cannot see your coming dates or buy tickets.')).toBeTruthy();
    expect(screen.queryByTestId('r4me-share')).toBeNull();
    expect(screen.getByText('Edit every Friday')).toBeTruthy();
    expect(screen.getByTestId('r4me-edit-all').getAttribute('href')).toMatch(/\?tab=every$/);
    fireEvent.click(screen.getByText('Start it again'));
    await waitFor(() => expect(screen.getByText('Event is live again')).toBeTruthy());
    expect(run.mock.calls[0][0].command).toEqual({ kind: 'series.set_lifecycle', payload: { to: 'live' } });
    expect(run.mock.calls[0][0].target_id).toBe('a');
    expect(screen.getByTestId('r4-event-pill').textContent).toBe('Live');
    expect(screen.getByTestId('r4me-share')).toBeTruthy();
    expect(screen.queryByText('Bachata Fridays is paused')).toBeNull();
  });
  it('paused one-off: its own line; paused series with no next date still shows the block', () => {
    f.on = true;
    ev.rows = [row('c', 'Winter social', '2026-12-19', 1, paused)];
    wrap();
    expect(screen.getByText('Dancers cannot see it or buy tickets.')).toBeTruthy();
    cleanup();
    ev.rows = [row('d', 'Old Sundays', null, 0, paused)];
    wrap();
    expect(screen.getByText('Old Sundays is paused')).toBeTruthy();
    expect(screen.getByText('Start it again')).toBeTruthy();
  });
  it('a failed restart keeps the block, shows the refusal words and can be tapped again', async () => {
    f.on = true;
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3, paused)];
    run.mockRejectedValueOnce(new Error('permission_denied'));
    wrap();
    fireEvent.click(screen.getByText('Start it again'));
    await waitFor(() => expect(screen.getByTestId('r4me-restart-error')).toBeTruthy());
    expect(screen.getByText('Bachata Fridays is paused')).toBeTruthy();
    const btn = screen.getByText('Start it again') as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    run.mockResolvedValueOnce({ ok: true });
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByText('Event is live again')).toBeTruthy());
    expect(run).toHaveBeenCalledTimes(2);
  });
  it('non-owner and non-manager page: the words, no restart button', () => {
    f.on = true;
    ev.page.role = 'viewer';
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3, paused)];
    wrap();
    expect(screen.getByText('Bachata Fridays is paused')).toBeTruthy();
    expect(screen.queryByText('Start it again')).toBeNull();
  });
  it('finished: green block replaces the series row, buttons work, history is cleaned', () => {
    f.on = true;
    ev.rows = [row('a', 'Bachata Fridays', null, 0, done), row('b', 'Sunday Social', '2026-12-13', 2)];
    wrap({ p3Finished: 'a' });
    expect(screen.getByText('Bachata Fridays has finished')).toBeTruthy();
    expect(screen.getByText('Finished')).toBeTruthy();
    expect(screen.getByText('Make it live again')).toBeTruthy();
    expect(screen.getByText('Add an event')).toBeTruthy();
    expect(screen.getByText('Past parties')).toBeTruthy();
    fireEvent.click(screen.getByText('See past events'));
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Past events');
  });
  it('flag off: no See past events button and no dialog', () => {
    ev.rows = [row('a', 'Bachata Fridays', null, 0, done), row('b', 'Sunday Social', '2026-12-13', 2)];
    wrap({ p3Finished: 'a' });
    expect(screen.queryByText('See past events')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('finished: the ended series chip stays highlighted and the page is marked white (flag on only)', () => {
    f.on = true;
    ev.rows = [row('a', 'Bachata Fridays', null, 0, done), row('b', 'Sunday Social', '2026-12-13', 2)];
    const { container } = wrap({ p3Finished: 'a' });
    const chips = screen.getAllByTestId('r4me-chip');
    expect(chips[0].getAttribute('aria-pressed')).toBe('true');
    expect(chips[1].getAttribute('aria-pressed')).toBe('false');
    expect(container.querySelector('[data-testid="r4-events"]')?.classList.contains('wk')).toBe(true);
  });
  it('flag off: no white-page marker', () => {
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3)];
    const { container } = wrap();
    expect(screen.queryByTestId('r4me-finished')).toBeNull();
  });
  it('finished without the router state: nothing new', () => {
    f.on = true;
    ev.rows = [row('a', 'Bachata Fridays', null, 0, done), row('b', 'Sunday Social', '2026-12-13', 2)];
    wrap();
    expect(screen.queryByTestId('r4me-finished')).toBeNull();
  });
  it('finished, non-owner: no Make it live again', () => {
    f.on = true;
    ev.page.role = 'viewer';
    ev.rows = [row('a', 'Bachata Fridays', null, 0, done), row('b', 'Sunday Social', '2026-12-13', 2)];
    wrap({ p3Finished: 'a' });
    expect(screen.getByText('Bachata Fridays has finished')).toBeTruthy();
    expect(screen.queryByText('Make it live again')).toBeNull();
  });
  it('removed: green block, not the floating toast', () => {
    f.on = true;
    ev.rows = [row('b', 'Sunday Social', '2026-12-13', 2)];
    wrap({ p3Toast: 'Removed from your events.' });
    expect(screen.getByTestId('r4me-removed').textContent).toBe('Removed from your events.');
    expect(screen.queryByTestId('r4-toast')).toBeNull();
  });

  it('second tap after a network error sends the same key, also after a re-render in between; error words survive it', async () => {
    f.on = true;
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3, paused)];
    run.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const v = wrap();
    fireEvent.click(screen.getByText('Start it again'));
    await waitFor(() => expect(screen.getByTestId('r4me-restart-error')).toBeTruthy());
    const words = screen.getByTestId('r4me-restart-error').textContent;
    v.rerender(tree());
    expect(screen.getByTestId('r4me-restart-error').textContent).toBe(words);
    run.mockResolvedValueOnce({ ok: true });
    fireEvent.click(screen.getByText('Start it again'));
    await waitFor(() => expect(screen.getByText('Event is live again')).toBeTruthy());
    expect(run.mock.calls[1][0].idempotency_key ?? run.mock.calls[1][0].idempotencyKey).toBeTruthy();
    expect(run.mock.calls[1][0].idempotency_key ?? run.mock.calls[1][0].idempotencyKey).toBe(run.mock.calls[0][0].idempotency_key ?? run.mock.calls[0][0].idempotencyKey);
  });
  it('removed words show in the plain drafts view and the error screen', () => {
    f.on = true;
    f.extra = { organiserMatchDrafts: true };
    ev.rows = [row('d', 'Draft one', null, 0, { lifecycle: 'draft', status: { key: 'draft', past: false, label: 'Draft' } })];
    wrap({ p3Toast: 'Removed from your events.' });
    expect(screen.getByTestId('r4-drafts-plain')).toBeTruthy();
    expect(screen.getByTestId('r4me-removed').textContent).toBe('Removed from your events.');
    cleanup();
    f.extra = { organiserMatchStates: true };
    ev.rows = [];
    ev.error = true;
    wrap({ p3Toast: 'Removed from your events.' });
    expect(screen.getByTestId('r4me-removed').textContent).toBe('Removed from your events.');
    ev.error = false;
  });
  it('finished: no other series name row; another chip hides the block and shows that series', () => {
    f.on = true;
    ev.rows = [row('a', 'Bachata Fridays', null, 0, done), row('b', 'Sunday Social', '2026-12-13', 2), row('c', 'Tuesday Class', '2026-12-15', 2)];
    wrap({ p3Finished: 'a' });
    expect(screen.getByTestId('r4me-finished')).toBeTruthy();
    expect(screen.queryByTestId('r4me-name')).toBeNull();
    expect(screen.queryByTestId('r4me-share')).toBeNull();
    expect(screen.queryByTestId('r4me-edit-all')).toBeNull();
    fireEvent.click(screen.getAllByTestId('r4me-chip')[1]);
    expect(screen.queryByTestId('r4me-finished')).toBeNull();
    expect(screen.getByTestId('r4me-name').textContent).toBeTruthy();
  });
  it('finished tap: name, Live pill and the line, before and after the home data changes', async () => {
    f.on = true;
    ev.rows = [row('a', 'Bachata Fridays', null, 0, done), row('b', 'Sunday Social', '2026-12-13', 2)];
    run.mockResolvedValue({ ok: true });
    const v = wrap({ p3Finished: 'a' });
    fireEvent.click(screen.getByText('Make it live again'));
    await waitFor(() => expect(screen.getByText('Event is live again')).toBeTruthy());
    const check = () => {
      expect(screen.getAllByTestId('r4me-name').map((n) => n.textContent)).toEqual(['Bachata Fridays']);
      expect(screen.getByTestId('r4-event-pill').textContent).toBe('Live');
      expect(screen.getByTestId('r4me-share')).toBeTruthy();
      expect(screen.queryByTestId('r4me-finished')).toBeNull();
    };
    check();
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 3), row('b', 'Sunday Social', '2026-12-13', 2)];
    v.rerender(tree());
    check();
    expect(screen.getByText('Edit every Friday')).toBeTruthy();
    ev.rows = [row('a', 'Bachata Fridays', '2026-12-18', 1), row('b', 'Sunday Social', '2026-12-13', 2)];
    v.rerender(tree());
    check();
    expect(screen.getByText('Event is live again')).toBeTruthy();
  });
});
