// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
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
import { NightBody } from '../NightBody';

const usual = { series_item_id: 'i1', type: 'class', title: 'Beginners class', start_time: '20:00:00', end_time: '21:00:00', level_keys: ['beginner'], removed: false, ends_next_day: false };
const PROGRAM = [{ day: { id: 'd1' }, sections: [{ section: { id: 's1', kind: 'class' }, items: [
  { item: { id: 'i1', type: 'class', title: 'Beginners class', start_time: '20:00', end_time: '21:00', level_keys: ['beginner'] }, people: [] },
] }] }];
const dt = (id: string, d: string, o: Record<string, unknown> = {}) => ({ id, occurrence_date: d, lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 3, ...o }) as unknown as WorkspaceDate;
const ws = (format: string, life: string, dates: WorkspaceDate[]) => ({ series: { id: 's1', version: 7, format, name: 'Winter Social', lifecycle_status: life, payment_methods: null }, program: PROGRAM, dates, organiserIds: [], musicStyles: [] }) as unknown as EventWorkspace;
const wrap = (ui: React.ReactElement, qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })) =>
  render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={['/e']}>{ui}</MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); h.save = vi.fn(); h.detail = {}; h.sessions = []; h.people = []; });

describe('undone note survives a re-render of the night', () => {
  // Hosts NightBody the way EditorV2 does: the page owns the id, the body is remounted by a refetch (key change).
  function Host() {
    const [id, setId] = useState<string | null>(null);
    const [k, setK] = useState(0);
    return <>
      <button data-testid="remount" onClick={() => setK((n) => n + 1)} />
      <NightBody key={k} ws={ws('recurring', 'live', [])} date={dt('a', '2026-12-11')} onSave={vi.fn(async () => ({ ok: true, error: null }))} onBack={vi.fn()} onCancelNight={vi.fn()} onBringBack={vi.fn()}
        undoneId={id} onUndone={setId} />
      <button data-testid="undone" onClick={() => setId('a')} />
    </>;
  }
  it('shows after the page records the undo, and again after the body remounts', async () => {
    h.sessions = [usual];
    wrap(<Host />);
    await screen.findByTestId('night-body');
    expect(screen.queryByTestId('nc-undone')).toBeNull();
    fireEvent.click(screen.getByTestId('undone'));
    expect((await screen.findByTestId('nc-undone')).textContent).toBe('Fri 11 Dec is the same as every Friday again.');
    fireEvent.click(screen.getByTestId('remount'));
    expect((await screen.findByTestId('nc-undone')).textContent).toBe('Fri 11 Dec is the same as every Friday again.');
  });
});

describe('Saved. note after a one-off date save', () => {
  const open = async (life: string) => {
    wrap(<EditorV2 ws={ws('one_off', life, [dt('a', '2026-12-19')])} />);
    fireEvent.click(await screen.findByTestId('nb-fact-date'));
    fireEvent.change(await screen.findByLabelText(/date/i, { selector: 'input' }), { target: { value: '2026-12-20' } });
  };
  const doSave = () => fireEvent.click(screen.getByRole('button', { name: /^(save|done|move)/i }));
  it('live + saved: note under the header', async () => {
    h.save = vi.fn().mockResolvedValue({ ok: true, error: null });
    await open('live'); doSave();
    expect((await screen.findByTestId('nc-saved')).textContent).toBe('Saved.');
  });
  it('quiet only when the green note shows: live passes quiet, a paused event does not', async () => {
    h.save = vi.fn().mockResolvedValue({ ok: true, error: null });
    await open('live'); doSave();
    await waitFor(() => expect(h.save).toHaveBeenCalled());
    expect(h.save.mock.calls[0][3]).toMatchObject({ quiet: true });
    cleanup(); h.save = vi.fn().mockResolvedValue({ ok: true, error: null });
    await open('paused'); doSave();
    await waitFor(() => expect(h.save).toHaveBeenCalled());
    expect(h.save.mock.calls[0][3]?.quiet).toBeUndefined();
  });
  it('failed save: no note', async () => {
    h.save = vi.fn().mockResolvedValue({ ok: false, error: 'Not saved.' });
    await open('live'); doSave();
    await waitFor(() => expect(h.save).toHaveBeenCalled());
    expect(screen.queryByTestId('nc-saved')).toBeNull();
  });
  it('nothing changed: no save, no note', async () => {
    wrap(<EditorV2 ws={ws('one_off', 'live', [dt('a', '2026-12-19')])} />);
    fireEvent.click(await screen.findByTestId('nb-fact-date'));
    doSave();
    expect(h.save).not.toHaveBeenCalled();
    expect(screen.queryByTestId('nc-saved')).toBeNull();
  });
  it('a paused event gets no new note', async () => {
    h.save = vi.fn().mockResolvedValue({ ok: true, error: null });
    await open('paused'); doSave();
    await waitFor(() => expect(h.save).toHaveBeenCalled());
    expect(screen.queryByTestId('nc-saved')).toBeNull();
  });
});

describe('class sheet day label', () => {
  it('flag on: the short day', async () => {
    h.sessions = [usual];
    wrap(<NightBody ws={ws('recurring', 'live', [])} date={dt('a', '2026-12-11')} onSave={vi.fn()} onBack={vi.fn()} onCancelNight={vi.fn()} onBringBack={vi.fn()} />);
    fireEvent.click((await screen.findByTestId('nn-block-0')));
    await waitFor(() => expect(document.body.textContent).toContain('This changes'));
    expect(document.body.textContent).toContain('This changes Fri 11 Dec only.');
  });
});
