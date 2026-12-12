// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const hoisted = vi.hoisted(() => ({ on: false }));
vi.mock('../../../shared/runCommands', async (orig) => ({ ...((await orig()) as object), eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => new Promise(() => undefined),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-19', version: 1, editable: true, notEditableReason: null, sessions: [], sessionPeople: [] }),
}));
vi.mock('../../../events/programmeSeriesApi', async (orig) => ({ ...((await orig()) as object), fetchOrganiserPages: async () => [{ id: 'org1', name: 'Casa Bachata' }] }));
vi.mock('../../../shared/goLiveCheck', async (orig) => ({ ...((await orig()) as object), useGoLiveCheck: () => ({ data: { ready: true, eventMissing: [] }, isError: false }) }));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [] }));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', async (orig) => ({ ...((await orig()) as object), useOrganiserHome: () => ({ data: { organisers: [{ role: 'owner', series: [{ id: 's1' }] }] } }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const flags = new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? hoisted.on : t[k as string]) });
  return { ...m, flags };
});
import { OneOffRows } from '../OneOffBody';

const date = { id: 'a', occurrence_date: '2026-12-19', lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 1 };
const ws = (life: string) => ({ series: { id: 's1', version: 3, format: 'one_off', name: 'Winter Social', lifecycle_status: life, slug: 'ws' }, dates: [date], organiserIds: ['org1'], musicStyles: ['Bachata'] }) as unknown as EventWorkspace;
const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/e']}>{ui}</MemoryRouter></QueryClientProvider>);
afterEach(cleanup);

/** A save that stays pending until the test lets it finish, so a second tap lands while the first is in flight. */
const slow = (result: { ok: boolean; error?: string }) => {
  let done: () => void = () => undefined;
  const saveNow = vi.fn(() => new Promise((res) => { done = () => res(result); }));
  return { saveNow, finish: () => done() };
};

describe('one-off status sheets: one command, no stale error', () => {
  it('a double tap on "End it" sends one command', async () => {
    const { saveNow, finish } = slow({ ok: true });
    wrap(<OneOffRows ws={ws('paused')} date={date as never} saveNow={saveNow as never} />);
    fireEvent.click(await screen.findByText('End the event'));
    const go = await screen.findByTestId('status-do');
    fireEvent.click(go);
    fireEvent.click(go);
    expect(saveNow).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() => expect(screen.queryByTestId('status-do')).toBeNull());
  });
  it('a double tap on "Make it live again" sends one command', async () => {
    const { saveNow, finish } = slow({ ok: true });
    wrap(<OneOffRows ws={ws('paused')} date={date as never} saveNow={saveNow as never} />);
    const btn = await screen.findByText(/Make it live again/);
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(saveNow).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() => expect(saveNow).toHaveBeenCalledTimes(1));
  });
  it('after a failed End save, closing the sheet clears the error, and End works again', async () => {
    const saveNow = vi.fn().mockResolvedValue({ ok: false, error: 'Not saved. Try again.' });
    wrap(<OneOffRows ws={ws('paused')} date={date as never} saveNow={saveNow} />);
    fireEvent.click(await screen.findByText('End the event'));
    fireEvent.click(await screen.findByTestId('status-do'));
    expect((await screen.findByTestId('status-error')).textContent).toBe('Not saved. Try again.');
    fireEvent.click(screen.getByTestId('status-keep'));
    await waitFor(() => expect(screen.queryByTestId('status-do')).toBeNull());
    expect(screen.queryByTestId('status-error')).toBeNull();
    fireEvent.click(screen.getByText('End the event'));
    fireEvent.click(await screen.findByTestId('status-do'));
    await waitFor(() => expect(saveNow).toHaveBeenCalledTimes(2));
  });
});
