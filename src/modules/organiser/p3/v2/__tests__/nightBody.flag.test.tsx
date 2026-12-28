// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const hoisted = vi.hoisted(() => ({ missing: [] as { code: string; section: string }[], on: false, sessions: [] as unknown[], detail: null as unknown }));
/** The venue check (organiser_venue_change_check_v1) answers "nobody holds a place, no flyer is hidden": the save under test goes straight on. */
vi.mock('@/modules/organiser/p3/data/venueChange', async (orig) => ({
  ...(await orig<object>()), checkVenuePeople: async () => ({ holders: 0, guestList: 0, holdersAll: 0, ownVenueDates: 0 }), fetchHiddenFlyer: async () => null,
}));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => (hoisted.detail ? Promise.resolve(hoisted.detail) : new Promise(() => undefined)),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-04', version: 1, editable: true, notEditableReason: null, sessions: hoisted.sessions, sessionPeople: [] }),
}));
vi.mock('../../../shared/goLiveCheck', async (orig) => ({
  ...((await orig()) as object),
  useGoLiveCheck: () => ({ data: { ready: false, eventMissing: hoisted.missing }, isError: false }),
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
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: undefined }) }));
import { EditorV2 } from '../EditorV2';
import { NightBody } from '../NightBody';

const date = { id: 'a', occurrence_date: '2026-12-04', lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 1 };
const ws = (format: string) => ({ series: { id: 's1', format, name: 'Fridays', lifecycle_status: 'live', slug: 'fridays' }, dates: [date] }) as unknown as EventWorkspace;
const at = (w: EventWorkspace) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/e']}><EditorV2 ws={w} /></MemoryRouter></QueryClientProvider>);
const sess = [
  { id: 'x1', type: 'class', title: 'Beginners class', start_time: '20:00:00', end_time: '21:00:00', level_keys: ['beginner'] },
  { id: 'x2', type: 'party', title: 'Social', start_time: '22:00:00', end_time: '02:00:00', level_keys: [] },
];
afterEach(() => { cleanup(); hoisted.on = false; hoisted.sessions = []; hoisted.detail = null; hoisted.missing = []; });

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
});

describe('NightBody saves (flag on)', () => {
  const body = (over: Record<string, unknown>, onSave: unknown, onBack = vi.fn()) => render(
    <QueryClientProvider client={new QueryClient()}><MemoryRouter>
      <NightBody ws={ws('recurring')} date={{ ...date, ...over } as never} onSave={onSave as never} onBack={onBack}
        onCancelNight={vi.fn()} onBringBack={vi.fn()} />
    </MemoryRouter></QueryClientProvider>);

  it('back to usual venue: no Undo (no half override)', async () => {
    hoisted.detail = { venueOverride: 'v9', descriptionOverride: null, coverImageOverride: null };
    const onBack = vi.fn();
    body({ has_override: true, override_keys: ['venue_id', 'city_id'] }, vi.fn(), onBack);
    await waitFor(() => expect((screen.getByTestId('nb-chip-venue') as HTMLButtonElement).disabled).toBe(false)); // it waits for the date
    fireEvent.click(screen.getByTestId('nb-chip-venue'));
    fireEvent.click(await screen.findByTestId('where-back'));
    await waitFor(() => expect(onBack).toHaveBeenCalled());
    const [step, before] = onBack.mock.calls[0];
    expect(step.command.payload).toEqual({ venue_id: null, city_id: null });
    expect(before).toBeNull();
  });

  it('Done on an unchanged class saves nothing', async () => {
    hoisted.sessions = sess;
    const onSave = vi.fn();
    body({}, onSave);
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.click(await screen.findByText('Done'));
    await waitFor(() => expect(screen.queryByTestId('v2-sheet')).toBeNull());
    expect(onSave).not.toHaveBeenCalled();
  });

  it('a failed save keeps the sheet, its typed value, and shows the failure', async () => {
    hoisted.sessions = sess;
    const onSave = vi.fn(async () => ({ ok: false, error: 'Could not save. Try again.' }));
    body({}, onSave);
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    const title = (await screen.findByLabelText('Title')) as HTMLInputElement;
    fireEvent.change(title, { target: { value: 'Typed title' } });
    fireEvent.click(screen.getByText('Done'));
    expect(await screen.findByTestId('nb-fail')).toBeTruthy();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Typed title');
    fireEvent.click(screen.getByText('Done'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
  });
});

describe('one-off draft go-live fix taps (flag on)', () => {
  const Probe = () => { const l = useLocation(); return <i data-testid="loc">{l.pathname + l.search}</i>; };
  it.each([['venue', 'venue'], ['name', 'basics'], ['organiser', 'organisers'], ['cover', 'cover'], ['session', 'programme']])('%s: its place on the page is red and opens a sheet here', async (code, section) => {
    hoisted.on = true; hoisted.missing = [{ code, section }];
    hoisted.detail = { venueOverride: null, descriptionOverride: null, coverImageOverride: null };
    const w = { series: { id: 's1', format: 'one_off', name: '', lifecycle_status: 'draft', slug: 'x' }, dates: [date] } as unknown as EventWorkspace;
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/e']}><Probe /><EditorV2 ws={w} /></MemoryRouter></QueryClientProvider>);
    const place = await waitFor(() => { const el = document.querySelector<HTMLButtonElement>('[data-left]'); expect(el && !el.disabled).toBe(true); return el!; });
    expect(document.querySelectorAll('[data-left]')).toHaveLength(1);
    fireEvent.click(place);
    expect(await screen.findByTestId('v2-sheet')).toBeTruthy();
    expect(screen.getByTestId('loc').textContent).toBe('/e');
  });
});
