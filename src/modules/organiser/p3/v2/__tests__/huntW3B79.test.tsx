// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const net = vi.hoisted(() => ({ detail: vi.fn(), setNoDoor: vi.fn() }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchOccurrenceProgramme: () => new Promise(() => undefined),
  fetchDateDetail: (id: string) => net.detail(id), setNightNoDoor: (id: string, v: boolean) => net.setNoDoor(id, v),
}));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
vi.mock('../../tickets/data', async (orig) => ({ ...((await orig()) as object), useSeriesTypes: () => ({ data: [] }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' || k === 'waysInV2' ? true : t[k as string]) }) };
});
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
import { EditorV2 } from '../EditorV2';

const date = (id: string, d: string) => ({ id, occurrence_date: d, version: 1, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0 });
const ws = { series: { id: 's1', version: 1, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', payment_methods: 'door' }, program: [], dates: [date('a', '2026-11-26'), date('b', '2026-12-03')] } as unknown as EventWorkspace;
const stored: Record<string, boolean> = {};
const sw = () => screen.findByTestId('night-no-door');
/** The switch once the date is read: before that it cannot be tapped. */
const ready = async () => { await waitFor(async () => expect((await sw() as HTMLButtonElement).disabled).toBe(false)); return sw(); };
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><EditorV2 ws={ws} /></MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('hunt_w3_b79_fixed: a switch turned on for one night is not shown, or sent, for the next', async () => {
  stored.a = false; stored.b = false;
  net.detail.mockImplementation(async (id: string) => ({ start: '19:30', end: '23:00', noDoor: stored[id] }));
  net.setNoDoor.mockImplementation(async (id: string, v: boolean) => { stored[id] = v; });
  mount();
  fireEvent.click(await ready());
  await waitFor(() => expect(net.setNoDoor).toHaveBeenCalledWith('a', true));
  await waitFor(async () => expect((await sw() as HTMLButtonElement).disabled).toBe(false));
  expect((await sw()).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(screen.getByTestId('evs-next'));
  await waitFor(() => expect(net.detail).toHaveBeenCalledWith('b'));
  expect((await sw()).getAttribute('aria-checked')).toBe('false');
  expect(screen.queryByTestId('night-no-door-on')).toBeNull();
  fireEvent.click(screen.getByTestId('evs-prev'));
  await waitFor(async () => expect((await sw()).getAttribute('aria-checked')).toBe('true'));
});
it('hunt_w3_b79_fixed: a failed switch leaves no error on the next night', async () => {
  net.detail.mockResolvedValue({ start: '19:30', end: '23:00', noDoor: false });
  net.setNoDoor.mockRejectedValue(new Error('x'));
  mount();
  fireEvent.click(await ready());
  await screen.findByTestId('night-no-door-err');
  fireEvent.click(screen.getByTestId('evs-next'));
  await sw();
  expect(screen.queryByTestId('night-no-door-err')).toBeNull();
});
it('a switch refused after moving to the next night: the message names the night it was for', async () => {
  net.detail.mockResolvedValue({ start: '19:30', end: '23:00', noDoor: false });
  let refuse: (e: Error) => void = () => undefined;
  net.setNoDoor.mockReturnValue(new Promise((_r, rej) => { refuse = rej; }));
  mount();
  fireEvent.click(await ready());
  fireEvent.click(screen.getByTestId('evs-next'));
  await waitFor(() => expect(net.detail).toHaveBeenCalledWith('b'));
  refuse(new Error('x'));
  expect(await screen.findByText(/^Thursday 26 November: Could not save/)).toBeTruthy();
  expect(screen.queryByTestId('night-no-door-err')).toBeNull();
});
