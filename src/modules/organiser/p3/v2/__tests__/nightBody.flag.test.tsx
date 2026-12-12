// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const hoisted = vi.hoisted(() => ({ on: false, sessions: [] as unknown[] }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => new Promise(() => undefined),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-04', version: 1, editable: true, notEditableReason: null, sessions: hoisted.sessions, sessionPeople: [] }),
}));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [] }));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const flags = new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? hoisted.on : t[k as string]) });
  return { ...m, flags };
});
import { EditorV2 } from '../EditorV2';

const date = { id: 'a', occurrence_date: '2026-12-04', lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 1 };
const ws = (format: string) => ({ series: { id: 's1', format, name: 'Fridays', lifecycle_status: 'live', slug: 'fridays' }, dates: [date] }) as unknown as EventWorkspace;
const at = (w: EventWorkspace) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/e']}><EditorV2 ws={w} /></MemoryRouter></QueryClientProvider>);
const sess = [
  { id: 'x1', type: 'class', title: 'Beginners class', start_time: '20:00:00', end_time: '21:00:00', level_keys: ['beginner'] },
  { id: 'x2', type: 'party', title: 'Social', start_time: '22:00:00', end_time: '02:00:00', level_keys: [] },
];
afterEach(() => { cleanup(); hoisted.on = false; hoisted.sessions = []; });

describe.each(['recurring', 'one_off'])('night view (%s)', (format) => {
  it('flag on: timeline, five chips, no NightCard', async () => {
    hoisted.on = true; hoisted.sessions = sess;
    at(ws(format));
    expect(await screen.findAllByTestId('nn-block')).toHaveLength(2);
    expect(screen.getByText('Beginners class')).toBeTruthy();
    expect(screen.getByText('to 9pm · Beginner')).toBeTruthy();
    expect(screen.getByTestId('nb-add').textContent).toBe('+ Add a class or party');
    expect([...screen.getByTestId('nb-chips').children].map((c) => c.textContent)).toEqual(['Venue', 'Tickets', 'Flyer', 'Video', 'Description']);
    expect(screen.queryByTestId('night-card')).toBeNull();
    expect(screen.queryByTestId('oneoff-event')).toBeNull();
    expect(screen.getByTestId('cancel-area')).toBeTruthy();
  });
  it('flag on, empty programme: only the add button and chips', async () => {
    hoisted.on = true;
    at(ws(format));
    await waitFor(() => expect((screen.getByTestId('nb-add') as HTMLButtonElement).disabled).toBe(false));
    expect(screen.queryByTestId('nn-timeline')).toBeNull();
    expect(screen.getByTestId('nb-chips').children).toHaveLength(5);
  });
  it('flag off: the night card as today', () => {
    at(ws(format));
    expect(screen.getByTestId('night-card')).toBeTruthy();
    expect(screen.queryByTestId('night-body')).toBeNull();
  });
});
