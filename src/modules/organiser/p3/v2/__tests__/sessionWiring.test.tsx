// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const hoisted = vi.hoisted(() => ({ on: false, sessions: [] as unknown[] }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  fetchDateDetail: () => new Promise(() => undefined),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-04', version: 3, editable: true, notEditableReason: null, sessions: hoisted.sessions, sessionPeople: [] }),
}));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [], listClassInvites: async () => [] }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('../../data/sessions', async (orig) => ({ ...((await orig()) as object), useVenueRooms: () => ({ data: [{ id: 'r1', name: 'Main room' }, { id: 'r2', name: 'Studio' }] }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? hoisted.on : t[k as string]) }) };
});
import { NightBody } from '../NightBody';

const date = { id: 'a', occurrence_date: '2026-12-04', lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 1 };
const item = (id: string, title: string, s: string, e: string, lv: string) => ({ item: { id, type: 'class', title, start_time: s, end_time: e, level_keys: [lv] } });
const program = [{ day: { id: 'd1' }, sections: [{ section: { id: 'c1', kind: 'classes' }, items: [item('i1', 'Beginners class', '20:00:00', '21:00:00', 'beginner'), item('i2', 'Improvers class', '21:00:00', '22:00:00', 'improver')] }] }];
const ws = { series: { id: 's1', format: 'recurring', name: 'Fridays', lifecycle_status: 'live', slug: 'fridays', default_venue_id: 'v1' }, dates: [date], program } as unknown as EventWorkspace;
const stored = (id: string, title: string, start: string, end: string, extra: object = {}) => ({ series_item_id: id, type: 'class', title, start_time: start, end_time: end, level_keys: [id === 'i1' ? 'beginner' : 'improver'], removed: false, ...extra });
const onSave = vi.fn(async () => ({ ok: true }));
const at = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><NightBody ws={ws} date={date as never} onSave={onSave as never} onBack={vi.fn()} onCancelNight={vi.fn()} onBringBack={vi.fn()} /></MemoryRouter></QueryClientProvider>);
const A = stored('i1', 'Beginners class', '20:00:00', '21:00:00', { venue_room_id: 'r1' });
const B = stored('i2', 'Improvers class', '21:00:00', '22:00:00');
afterEach(() => { cleanup(); onSave.mockClear(); hoisted.on = false; hoisted.sessions = []; });

describe('session wiring (flag organiserMatchEventPage)', () => {
  it('skip one session: that date\'s own programme, exact payload; sheet word and timeline row', async () => {
    hoisted.on = true; hoisted.sessions = [A, B];
    at();
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.click(await screen.findByText(/^Not running on /));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [steps] = onSave.mock.calls[0] as unknown as [{ target: string; version: number; payload: unknown }[]];
    expect(steps[0].target).toBe('programme');
    expect(steps[0].version).toBe(3);
    expect(steps[0].payload).toEqual([{ ...A, removed: true }, B]);
  });
  it('a skipped session stays on the page as "Not on this week" and can run again', async () => {
    hoisted.on = true; hoisted.sessions = [{ ...A, removed: true }, B];
    at();
    expect((await screen.findByTestId('nn-not-on')).textContent).toBe('Not on this week');
    fireEvent.click(screen.getByTestId('nn-block-0'));
    fireEvent.click(await screen.findByText(/^Running again on /));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [steps] = onSave.mock.calls[0] as unknown as [{ payload: Record<string, unknown>[] }[]];
    expect(steps[0].payload[0]).toMatchObject({ series_item_id: 'i1', removed: false });
    expect(steps[0].payload[1]).toEqual(B);
  });
  it('untouched save sends nothing and the room is shown and kept', async () => {
    hoisted.on = true; hoisted.sessions = [A, B];
    at();
    expect(await screen.findByText('to 9pm · Beginner · Main room')).toBeTruthy();
    fireEvent.click(screen.getByTestId('nn-block-0'));
    expect(screen.getByRole('button', { name: 'Main room' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(await screen.findByText('Publish change'));
    await new Promise((r) => setTimeout(r, 30));
    expect(onSave).not.toHaveBeenCalled();
  });
  it('"This week" tag only on sessions that differ from the usual week', async () => {
    hoisted.on = true;
    hoisted.sessions = [stored('i1', 'Beginners class', '20:00:00', '21:00:00'), stored('i2', 'Improvers class', '21:30:00', '22:00:00')];
    at();
    await screen.findAllByTestId('nn-block');
    const tags = screen.getAllByTestId('nn-this-week');
    expect(tags).toHaveLength(1);
    expect(tags[0].parentElement?.textContent).toContain('Improvers class');
  });
  it('last running session cannot be removed or marked not running while a skipped one exists', async () => {
    hoisted.on = true; hoisted.sessions = [A, { ...B, removed: true }];
    at();
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    expect(screen.queryByText('Remove this one')).toBeNull(); // ev-d B: the night sheet shows only "Not running on"
    expect((screen.getByText(/^Not running on /) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('An event needs at least one class or party.')).toBeTruthy();
  });
  it('a skipped session shows the "This week" tag and is read only with a reason', async () => {
    hoisted.on = true; hoisted.sessions = [A, { ...B, removed: true }];
    at();
    await screen.findAllByTestId('nn-block');
    expect(screen.getAllByTestId('nn-this-week')[0].parentElement?.textContent).toContain('Improvers class');
    fireEvent.click(screen.getByTestId('nn-block-1'));
    expect((screen.getByLabelText('Name') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByText('Publish change') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Not running on this date: bring it back to edit')).toBeTruthy();
    expect(screen.getByText(/^Running again on Fri 4 Dec$/)).toBeTruthy();
  });
  it('typed edits are never dropped silently by "Not running on": a warning first, then the skip', async () => {
    hoisted.on = true; hoisted.sessions = [A, B];
    at();
    fireEvent.click(await screen.findByTestId('nn-block-1'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Improvers plus' } });
    expect(screen.getByText('Not running on Fri 4 Dec')).toBeTruthy();
    fireEvent.click(screen.getByText(/^Not running on /));
    expect(screen.getByText(/Your changes to this one will be lost/)).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(/^Not running on /));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [steps] = onSave.mock.calls[0] as unknown as [{ payload: Record<string, unknown>[] }[]];
    expect(steps[0].payload[1]).toMatchObject({ series_item_id: 'i2', removed: true });
  });
  it('shows every room, only the session\'s own room is enabled, with a reason; an edited session keeps its room', async () => {
    hoisted.on = true; hoisted.sessions = [A, B];
    at();
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    expect((screen.getByRole('button', { name: 'Studio' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Main room' }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText(/A room cannot be changed for one date/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Beginners plus' } });
    fireEvent.click(screen.getByText('Publish change'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [steps] = onSave.mock.calls[0] as unknown as [{ payload: Record<string, unknown>[] }[]];
    expect(steps[0].payload[0]).toMatchObject({ title: 'Beginners plus' });
    expect(steps[0].payload[0]).not.toHaveProperty('venue_room_id', null); // the writer keeps the stored room
  });
  it('flag off: no tag, room, not-running or skipped rows', async () => {
    hoisted.sessions = [A, { ...B, removed: true }];
    at();
    await screen.findAllByTestId('nn-block');
    expect(screen.queryByTestId('nn-this-week')).toBeNull();
    expect(screen.queryByTestId('nn-not-on')).toBeNull();
    expect(screen.getAllByTestId('nn-block')).toHaveLength(1);
    expect(screen.queryByText(/Main room/)).toBeNull();
    fireEvent.click(screen.getByTestId('nn-block-0'));
    expect(screen.queryByText(/^Not running on /)).toBeNull();
  });
});
