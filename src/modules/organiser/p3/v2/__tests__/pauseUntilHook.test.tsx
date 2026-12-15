// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ on: true, navigate: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'pauseUntil' ? h.on : t[k as string]) }) };
});
vi.mock('react-router-dom', async (orig) => ({ ...((await orig()) as object), useNavigate: () => h.navigate }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: { organisers: [{ role: 'owner', series: [{ id: 's1' }] }] } }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-15' }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [{ key: 'n', label: 'No reason' }], isError: false, refetch: () => {} }) }));
import { EventStatus } from '../useEventStatus';

const d = (id: string, occurrence_date: string) => ({ id, occurrence_date, lifecycle_status: 'scheduled' });
const ws = { series: { id: 's1', version: 3, format: 'recurring', name: 'Coco Loco', recurrence_rule: null }, dates: [d('a', '2026-12-23'), d('b', '2027-01-20')] } as unknown as EventWorkspace;
const mount = (saveNow: ReturnType<typeof vi.fn>) => {
  render(<QueryClientProvider client={new QueryClient()}><EventStatus ws={ws} weekly={false} saveNow={saveNow as never} /></QueryClientProvider>);
  fireEvent.click(screen.getByTestId('evs-link'));
  fireEvent.click(screen.getByTestId('evs-pause-instead'));
};
afterEach(() => { cleanup(); h.on = true; h.navigate.mockClear(); });

describe('EventStatus pause until', () => {
  it('sends ONE set_lifecycle with back_on, and a blocked refusal shows the list with the date kept', async () => {
    const saveNow = vi.fn(async (..._a: unknown[]) => ({ ok: false, error: 'x', raw: { text: 'pause_blocked_by_bookings [{"date":"2026-12-23","occurrence_id":"a"}]', network: false } }));
    mount(saveNow);
    fireEvent.click(screen.getByText('2 weeks'));
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(screen.getByTestId('evs-blocked-nights')).toBeTruthy());
    expect(saveNow).toHaveBeenCalledTimes(1);
    const steps = saveNow.mock.calls[0][0] as { command: { kind: string; payload: unknown } }[];
    expect(steps).toHaveLength(1);
    expect(steps[0].command).toEqual({ kind: 'series.set_lifecycle', payload: { to: 'paused', back_on: '2027-01-20' } });
    fireEvent.click(screen.getByTestId('evs-pick-another'));
    expect(screen.getByRole('button', { name: 'Pause until 20 Jan' })).toBeTruthy();
  });
  it('Not sure yet then Pause sends back_on null (one call) and leaves on success', async () => {
    const saveNow = vi.fn(async (..._a: unknown[]) => ({ ok: true, error: null }));
    mount(saveNow);
    fireEvent.click(screen.getByTestId('evs-not-sure'));
    expect(saveNow).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(h.navigate).toHaveBeenCalled());
    expect((saveNow.mock.calls[0][0] as { command: unknown }[])[0].command).toEqual({ kind: 'series.set_lifecycle', payload: { to: 'paused', back_on: null } });
  });
  it('Go to those dates navigates to the event dates page', async () => {
    const saveNow = vi.fn(async (..._a: unknown[]) => ({ ok: false, error: 'x', raw: { text: 'pause_blocked_by_bookings [{"date":"2026-12-23","occurrence_id":"a"}]', network: false } }));
    mount(saveNow);
    fireEvent.click(screen.getByText('1 week'));
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(screen.getByTestId('evs-see-dates')).toBeTruthy());
    fireEvent.click(screen.getByTestId('evs-see-dates'));
    expect(h.navigate).toHaveBeenCalledWith('/account/p3/events/s1/dates');
  });
  it('flag off: the old one-tap sheet and a plain pause command', async () => {
    h.on = false;
    const saveNow = vi.fn(async (..._a: unknown[]) => ({ ok: true, error: null }));
    mount(saveNow);
    expect(screen.queryByText('When is it back?')).toBeNull();
    fireEvent.click(screen.getByTestId('evs-confirm'));
    await waitFor(() => expect(saveNow).toHaveBeenCalled());
    expect((saveNow.mock.calls[0][0] as { command: unknown }[])[0].command).toEqual({ kind: 'series.set_lifecycle', payload: { to: 'paused' } });
  });
});
