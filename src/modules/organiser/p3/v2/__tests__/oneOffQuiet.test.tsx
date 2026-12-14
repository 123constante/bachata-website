// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const h = vi.hoisted(() => ({ save: vi.fn(), detail: {} as Record<string, unknown>, sessions: [] as unknown[], people: [] as unknown[] }));
vi.mock('../saveNow', async (orig) => ({ ...((await orig()) as object), useSaveNow: () => ({ saveNow: h.save, toast: null, onToastDone: () => undefined, busy: false }) }));
vi.mock('../../../shared/runCommands', async (orig) => ({ ...((await orig()) as object), eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  fetchDateDetail: async () => ({ version: 1, cancelled: false, venueOverride: null, descriptionOverride: null, coverImageOverride: null, ticketUrlOverride: null, titleOverride: null, galleryOverride: null, passesOverride: null, venueId: null, noDoor: false, ...h.detail }),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-11', version: 4, editable: true, notEditableReason: null, sessions: h.sessions, sessionPeople: h.people }),
}));
vi.mock('../../../events/programmeSeriesApi', async (orig) => ({ ...((await orig()) as object), fetchOrganiserPages: async () => [] }));
vi.mock('../../../shared/goLiveCheck', async (orig) => ({ ...((await orig()) as object), useGoLiveCheck: () => ({ data: { ready: true, eventMissing: [] }, isError: false }) }));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [] }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
import { EditorV2 } from '../EditorV2';

vi.mock('../WhenSheet', () => ({
  WhenSheet: ({ onSave }: { onSave: (s: unknown[], b: unknown[], l: string) => Promise<unknown> }) => (
    <>
      <button data-testid="mk-date" onClick={() => void onSave([{ part: 'p', target: 'occurrence', id: 'a', version: 3, command: null, order: 1 }], [{}], 'Saved')} />
      <button data-testid="mk-class" onClick={() => void onSave([{ part: 'p', target: 'programme', id: 'a', version: 3, command: null, payload: [], order: 2 }], [{}], 'Saved')} />
    </>
  ),
}));

const dt = (id: string, d: string) => ({ id, occurrence_date: d, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 3 }) as unknown as WorkspaceDate;
const ws = (life: string) => ({ series: { id: 's1', version: 7, format: 'one_off', name: 'Winter Social', lifecycle_status: life, payment_methods: null }, program: [], dates: [dt('a', '2026-12-19')], organiserIds: [], musicStyles: [] }) as unknown as EventWorkspace;
afterEach(() => { cleanup(); h.save = vi.fn(); });

describe('one-off WhenSheet save: quiet only for the date move', () => {
  const open = async (life: string) => {
    h.save = vi.fn().mockResolvedValue({ ok: true, error: null });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={['/e']}><EditorV2 ws={ws(life)} /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByTestId('nb-fact-date'));
  };
  it('live, flag on: the date move passes quiet', async () => {
    await open('live');
    fireEvent.click(await screen.findByTestId('mk-date'));
    await waitFor(() => expect(h.save).toHaveBeenCalled());
    expect(h.save.mock.calls[0][3]).toMatchObject({ quiet: true });
  });
  it('live, flag on: a class (programme) save keeps its toast', async () => {
    await open('live');
    fireEvent.click(await screen.findByTestId('mk-class'));
    await waitFor(() => expect(h.save).toHaveBeenCalled());
    expect(h.save.mock.calls[0][3]?.quiet).toBeUndefined();
  });
  it('paused: the date move is not quiet', async () => {
    await open('paused');
    fireEvent.click(await screen.findByTestId('mk-date'));
    await waitFor(() => expect(h.save).toHaveBeenCalled());
    expect(h.save.mock.calls[0][3]?.quiet).toBeUndefined();
  });
});
