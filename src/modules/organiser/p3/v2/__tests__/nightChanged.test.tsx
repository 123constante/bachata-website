// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const h = vi.hoisted(() => ({ on: true, sessions: [] as unknown[], people: [] as unknown[], detail: {} as Record<string, unknown> }));
/** The venue check (organiser_venue_change_check_v1) answers "nobody holds a place, no flyer is hidden": the save under test goes straight on. */
vi.mock('@/modules/organiser/p3/data/venueChange', async (orig) => ({
  ...(await orig<object>()), checkVenuePeople: async () => ({ holders: 0, guestList: 0, holdersAll: 0, ownVenueDates: 0 }), fetchHiddenFlyer: async () => null,
}));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  fetchDateDetail: async () => ({ version: 1, cancelled: false, venueOverride: null, descriptionOverride: null, coverImageOverride: null, ticketUrlOverride: null, titleOverride: null, galleryOverride: null, passesOverride: null, venueId: null, noDoor: false, ...h.detail }),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-11', version: 4, editable: true, notEditableReason: null, sessions: h.sessions, sessionPeople: h.people }),
}));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [] }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? h.on : t[k as string]) }) };
});
import { NightBody } from '../NightBody';
import { programmeChanged, usualRows, programmeUndoStep } from '../NightChanged';
import { draftsOf, seriesTree } from '../../data/sessions';

const PROGRAM = [{ day: { id: 'd1' }, sections: [{ section: { id: 's1', kind: 'class' }, items: [
  { item: { id: 'i1', type: 'class', title: 'Beginners class', start_time: '20:00', end_time: '21:00', level_keys: ['beginner'] }, people: [{ profile_id: 'ana', display_name: 'Ana', role: 'teaching' }] },
] }] }];
const usual = { series_item_id: 'i1', type: 'class', title: 'Beginners class', start_time: '20:00:00', end_time: '21:00:00', level_keys: ['beginner'], removed: false, ends_next_day: false };
const dateRow = (o: Partial<WorkspaceDate> = {}) => ({ id: 'a', occurrence_date: '2026-12-11', lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 3, ...o }) as unknown as WorkspaceDate;
const ws = (rooms = false) => ({ series: { id: 's1', version: 7, format: 'recurring', name: 'Fridays', lifecycle_status: 'live', default_venue_id: rooms ? 'v1' : null, payment_methods: null }, program: PROGRAM, dates: [] }) as unknown as EventWorkspace;
const ana = [{ series_item_id: 'i1', people: [{ profile_id: 'ana', display_name: 'Ana', role: 'teaching' }] }];
const setUsual = () => { h.sessions = [usual]; h.people = ana; };

const okSave = () => vi.fn(async () => ({ ok: true, error: null }));
const mount = (date: WorkspaceDate, onSave = okSave()) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = (d: WorkspaceDate) => <QueryClientProvider client={qc}><MemoryRouter>
    <NightBody ws={ws()} date={d} onSave={onSave} onBack={vi.fn()} onCancelNight={vi.fn()} onBringBack={vi.fn()} />
  </MemoryRouter></QueryClientProvider>;
  const r = render(tree(date));
  return Object.assign(onSave, { again: async (d: WorkspaceDate) => { await qc.invalidateQueries(); r.rerender(tree(d)); } });
};
afterEach(() => { cleanup(); h.on = true; h.sessions = []; h.people = []; h.detail = {}; });

// shape name, data, date, expect link
const SHAPES: { name: string; set: () => void; date: WorkspaceDate; changed: boolean }[] = [
  { name: 'unchanged', set: setUsual, date: dateRow(), changed: false },
  { name: 'fact only (venue)', set: setUsual, date: dateRow({ override_keys: ['venue_id'] } as never), changed: true },
  { name: 'session title changed', set: () => { h.sessions = [{ ...usual, title: 'Improvers' }]; h.people = ana; }, date: dateRow(), changed: true },
  { name: 'session added', set: () => { h.sessions = [usual, { added_session_id: 'x1', type: 'party', title: 'Extra', start_time: '22:00:00', end_time: '23:00:00', level_keys: [], removed: false }]; h.people = ana; }, date: dateRow(), changed: true },
  { name: 'session skipped', set: () => { h.sessions = [{ ...usual, removed: true }]; h.people = ana; }, date: dateRow(), changed: true },
  { name: 'person added', set: () => { h.sessions = [usual]; h.people = [{ series_item_id: 'i1', people: [{ profile_id: 'ana', display_name: 'Ana', role: 'teaching' }, { profile_id: 'bo', display_name: 'Bo', role: 'teaching' }] }]; }, date: dateRow(), changed: true },
  { name: 'person removed', set: () => { h.sessions = [usual]; h.people = [{ series_item_id: 'i1', people: [] }]; }, date: dateRow(), changed: true },
  { name: 'gallery only', set: setUsual, date: dateRow({ override_keys: ['gallery'] } as never), changed: true },
  { name: 'name only', set: setUsual, date: dateRow({ override_keys: ['title'] } as never), changed: true },
  { name: 'cancelled date', set: setUsual, date: dateRow({ lifecycle_status: 'cancelled', override_keys: ['venue_id'] } as never), changed: false },
  { name: 'past date', set: setUsual, date: dateRow({ occurrence_date: '2026-11-20', override_keys: ['venue_id'] } as never), changed: false },
  { name: 'series with no rooms, fact only', set: () => { h.sessions = []; h.people = []; }, date: dateRow({ override_keys: ['description'] } as never), changed: true },
];

describe('changed date: link and notes', () => {
  it.each(SHAPES)('$name', async ({ set, date, changed }) => {
    set(); mount(date);
    await screen.findByTestId('night-body');
    await screen.findAllByTestId('nn-block').catch(() => undefined);
    if (changed) {
      const link = await screen.findByTestId('nc-link');
      expect(link.textContent).toBe('Want Fri 11 Dec to be like every other Friday? Undo your changes here.');
      expect(screen.getByTestId('nc-note').textContent).toBe('Live now for Fri 11 Dec.');
    } else {
      await new Promise((r) => { setTimeout(r, 30); });
      expect(screen.queryByTestId('nc-link')).toBeNull();
      expect(screen.queryByTestId('nc-note')).toBeNull();
    }
  });
  it('flag off: none of it', async () => {
    h.on = false; h.sessions = [{ ...usual, title: 'Improvers' }]; h.people = ana;
    mount(dateRow({ override_keys: ['venue_id'] } as never));
    await screen.findAllByTestId('nn-block');
    expect(screen.queryByTestId('nc-link')).toBeNull();
    expect(screen.queryByTestId('nc-note')).toBeNull();
    expect(screen.queryByTestId('nn-this-week')).toBeNull();
  });
  it('the This week tag shows on a changed class', async () => {
    h.sessions = [{ ...usual, title: 'Improvers' }]; h.people = ana;
    mount(dateRow());
    expect((await screen.findAllByTestId('nn-this-week')).length).toBe(1);
  });
});

describe('undo commands', () => {
  const open = async () => { fireEvent.click(await screen.findByTestId('nc-link')); expect(screen.getByTestId('nc-why').textContent).toBe('This event goes back to the same as every Friday.'); };
  it('Keep my changes sends nothing', async () => {
    h.sessions = [{ ...usual, title: 'Improvers' }]; h.people = ana;
    const onSave = mount(dateRow());
    await open(); fireEvent.click(screen.getByTestId('nc-keep'));
    expect(screen.queryByTestId('nc-undo')).toBeNull();
    expect(onSave).not.toHaveBeenCalled();
  });
  it('fact + programme: two writes, each with its own version, then the undone note', async () => {
    h.detail = { venueOverride: 'v9', coverImageOverride: '' };
    h.sessions = [{ ...usual, title: 'Improvers', start_time: '20:30:00' }, { added_session_id: 'x1', type: 'party', title: 'Extra', start_time: '22:00:00', end_time: '23:00:00', level_keys: [], removed: false }];
    h.people = [{ series_item_id: 'i1', people: [{ profile_id: 'bo', display_name: 'Bo', role: 'teaching' }] }];
    const onSave = mount(dateRow({ override_keys: ['venue_id', 'cover_image_url'] } as never));
    await open(); fireEvent.click(screen.getByTestId('nc-undo'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
    const [facts, prog] = onSave.mock.calls.map((c) => (c as unknown as [{ target: string; version: number; command: unknown; payload: unknown }[]])[0][0]);
    expect(facts).toMatchObject({ target: 'occurrence', version: 3, command: { kind: 'occurrence.set_override', payload: { venue_id: null, city_id: null, cover_image_url: null } } });
    expect(prog).toMatchObject({ target: 'programme', version: 4 });
    // both writes are quiet and leave no Undo: the undone note replaces the toast
    for (const c of onSave.mock.calls) expect((c as unknown as unknown[])[3]).toEqual({ noUndo: true, quiet: true });
    expect(prog.payload).toEqual([
      { series_item_id: 'i1', type: 'class', removed: false, title: 'Beginners class', start_time: '20:00', end_time: '21:00', ends_next_day: false, level_keys: ['beginner'], people_add: [{ profile_id: 'ana', role: 'teaching' }], people_remove: ['bo'] },
      { ...(h.sessions[1] as object), removed: true },
    ]);
    await waitFor(() => expect(screen.queryByTestId('nc-undo')).toBeNull());
    // the refetch lands: the date reads as the series again
    h.detail = {}; h.sessions = [usual]; h.people = ana;
    await onSave.again(dateRow());
    expect((await screen.findByTestId('nc-undone')).textContent).toBe('Fri 11 Dec is the same as every Friday again.');
    expect(screen.queryByTestId('nc-link')).toBeNull();
  });
  it('a fact-only change sends no programme write; a programme-only change sends no fact write', async () => {
    h.sessions = [usual]; h.people = ana; h.detail = { descriptionOverride: 'x' };
    const a = mount(dateRow({ override_keys: ['description'] } as never));
    await open(); fireEvent.click(screen.getByTestId('nc-undo'));
    await waitFor(() => expect(a).toHaveBeenCalledTimes(1));
    expect((a.mock.calls[0] as unknown as [{ target: string }[]])[0][0].target).toBe('occurrence');
    cleanup();
    h.detail = {}; h.sessions = [{ ...usual, removed: true }];
    const b = mount(dateRow());
    await open(); fireEvent.click(screen.getByTestId('nc-undo'));
    await waitFor(() => expect(b).toHaveBeenCalledTimes(1));
    const step = (b.mock.calls[0] as unknown as [{ target: string; payload: Record<string, unknown>[] }[]])[0][0];
    expect(step.target).toBe('programme');
    expect(step.payload[0]).toMatchObject({ series_item_id: 'i1', removed: false });
  });
  it('half failure: facts land, programme fails, sheet says so; the retry sends only the programme', async () => {
    h.detail = { venueOverride: 'v9' };
    h.sessions = [{ ...usual, title: 'Improvers' }]; h.people = ana;
    const onSave = vi.fn()
      .mockResolvedValueOnce({ ok: true, error: null })
      .mockResolvedValueOnce({ ok: false, error: 'x' })
      .mockResolvedValueOnce({ ok: true, error: null });
    mount(dateRow({ override_keys: ['venue_id'] } as never), onSave);
    await open(); fireEvent.click(screen.getByTestId('nc-undo'));
    expect((await screen.findByTestId('nc-error')).textContent).toContain('Your details are back to usual, but the classes and people are not yet');
    expect(screen.getByTestId('nc-undo')).toBeTruthy();
    fireEvent.click(screen.getByTestId('nc-undo'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(3));
    const targets = onSave.mock.calls.map((c) => (c as unknown as [{ target: string }[]])[0][0].target);
    expect(targets).toEqual(['occurrence', 'programme', 'programme']);
    await waitFor(() => expect(screen.queryByTestId('nc-undo')).toBeNull());
  });
  it('facts fail: nothing sent for the programme, says nothing was undone', async () => {
    h.detail = { venueOverride: 'v9' };
    h.sessions = [{ ...usual, title: 'Improvers' }]; h.people = ana;
    const onSave = vi.fn().mockResolvedValue({ ok: false, error: 'x' });
    mount(dateRow({ override_keys: ['venue_id'] } as never), onSave);
    await open(); fireEvent.click(screen.getByTestId('nc-undo'));
    expect((await screen.findByTestId('nc-error')).textContent).toContain('Nothing was undone');
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe('keys Undo resets', () => {
  it('a date that owns only a gallery: note and Undo, and Undo clears it', async () => {
    h.sessions = [usual]; h.people = ana; h.detail = { galleryOverride: ['a.jpg'] };
    const onSave = mount(dateRow({ override_keys: ['gallery'] } as never));
    expect((await screen.findByTestId('nc-note')).textContent).toBe('Live now for Fri 11 Dec.');
    fireEvent.click(await screen.findByTestId('nc-link')); fireEvent.click(screen.getByTestId('nc-undo'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect((onSave.mock.calls[0] as unknown as [{ command: unknown }[]])[0][0].command).toMatchObject({ kind: 'occurrence.set_override', payload: { gallery: null } });
    await waitFor(() => expect(screen.queryByTestId('nc-undo')).toBeNull());
  });
  it('a key Undo cannot reset: the note shows, no Undo link, nothing sent', async () => {
    h.sessions = [usual]; h.people = ana;
    const onSave = mount(dateRow({ override_keys: ['music_styles'] } as never));
    expect((await screen.findByTestId('nc-note')).textContent).toBe('Live now for Fri 11 Dec.');
    await new Promise((r) => { setTimeout(r, 30); });
    expect(screen.queryByTestId('nc-link')).toBeNull();
    expect(onSave).not.toHaveBeenCalled();
  });
  it('an untouched date sends nothing', async () => {
    h.sessions = [usual]; h.people = ana;
    const onSave = mount(dateRow());
    await screen.findByTestId('night-body');
    await new Promise((r) => { setTimeout(r, 30); });
    expect(screen.queryByTestId('nc-link')).toBeNull();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('pure rules', () => {
  const tree = seriesTree(ws());
  const rows = (s: unknown[], p: unknown[]) => draftsOf({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: null, version: 1, editable: true, notEditableReason: null, sessions: s as never, sessionPeople: p as never });
  it('an already-removed date-only session is not a change and sends nothing', () => {
    const r = rows([usual, { added_session_id: 'x1', type: 'party', title: 'E', start_time: null, end_time: null, level_keys: [], removed: true }], ana);
    expect(programmeChanged(r, tree)).toBe(false);
    expect(usualRows(r, tree)).toHaveLength(2);
    expect(programmeUndoStep('a', { occurrenceId: 'a', seriesId: 's1', occurrenceDate: null, version: 1, editable: true, notEditableReason: null, sessions: [usual, { added_session_id: 'x1', type: 'party', title: 'E', removed: true }] as never, sessionPeople: ana as never }, tree)).toBeNull();
  });
});
