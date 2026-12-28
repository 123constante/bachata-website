// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { parseEventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({ check: {} as Record<string, unknown>, run: vi.fn(), once: vi.fn(), saveDate: vi.fn(), occ: vi.fn(), prog: {} as Record<string, unknown>, detail: {} as Record<string, unknown>, view: vi.fn() }));
/** The venue check (organiser_venue_change_check_v1) answers "nobody holds a place, no flyer is hidden": the save under test goes straight on. */
vi.mock('@/modules/organiser/p3/data/venueChange', async (orig) => ({
  ...(await orig<object>()), checkVenuePeople: async () => ({ holders: 0, guestList: 0, holdersAll: 0, ownVenueDates: 0 }), fetchHiddenFlyer: async () => null,
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' || k === 'waysInV2' ? true : t[k as string]) }) };
});
vi.mock('../../../shared/goLiveCheck', async (orig) => ({ ...((await orig()) as object), useGoLiveCheck: () => h.check }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => h.once, useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object), runOccurrenceCommand: h.occ, runCommandBatch: h.run, saveOccurrenceProgramme: h.saveDate,
  fetchDateDetail: async () => h.detail, fetchOccurrenceProgramme: async () => h.prog,
}));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v9', name: 'Salsa Bar', neighbourhood: null, city_name: null, address: null, postcode: null }], isPending: false, isLoading: false }) }));
vi.mock('../../../shared/venueAdd', async (orig) => ({ ...((await orig()) as object), lookupSearch: async () => ({ ok: true, value: [] }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({ fetchOrganiserPages: async () => [], useSeriesRole: () => ({ role: 'owner', loading: false, myPages: [] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-24' }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (fn: string, args: unknown) => (fn === 'event_view_p5' ? h.view(args) : Promise.resolve({ data: [], error: null })), from: () => { const q: Record<string, unknown> = {}; for (const k of ['select', 'eq', 'is', 'in']) q[k] = () => q; q.order = async () => ({ data: [], error: null }); return q; } } }));
import { EditorV2 } from '../EditorV2';
import { GO_LIVE_NOT_READY } from '../../../shared/goLiveKeys';

type Opts = { format?: string; life?: string; dates?: string[]; rule?: boolean; start?: string | null; items?: boolean; two?: boolean; type?: string; venue?: string | null; end?: string | null; overrides?: number };
const item = (o: Opts) => ({ item: { id: 'i1', type: o.type ?? 'class', title: 'Improvers', start_time: o.start === undefined ? '20:00:00' : o.start, end_time: o.start === null || o.end === null ? null : '21:00:00', level_keys: [] }, people: [] });
const wsOf = (o: Opts = {}) => parseEventWorkspace({
  series: {
    program: o.items === false ? [] : [{ day: { id: 'd' }, sections: [{ section: { id: 'sc', kind: 'classes' }, items: o.two ? [item(o), { item: { ...item({}).item, id: 'i2', title: 'Beginners' }, people: [] }] : [item(o)] }] }],
    series: { id: 's1', version: 7, format: o.format ?? 'recurring', name: 'Fridays', slug: 'x', lifecycle_status: o.life ?? 'draft', recurrence_rule: o.rule === false || o.format === 'one_off' ? null : { mode: 'weekly', interval: 1, weekdays: [5], end: { kind: 'none' } },
      default_start_date: '2026-12-18', created_at: '2026-12-01T10:00:00Z', removed_dates: [], default_venue_id: o.venue ?? null, default_music_styles: [] },
  },
  occurrences: (o.dates ?? ['2026-12-18', '2026-12-25', '2027-01-01']).map((d, i) => ({ id: `o${i}`, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: o.overrides ?? 0, added_sessions_count: 0 })),
});
const set = (...codes: string[]) => { h.check = { data: { ready: codes.length === 0, eventMissing: codes.map((code) => ({ code, section: 'nowhere' })), recommended: [], profileRuleApplies: false, profileMissing: [] }, isError: false, refetch: vi.fn() }; };
const show = (o: Opts = {}, url = '/e') => {
  const start = o.start === undefined ? '20:00:00' : o.start;
  h.prog = { occurrenceId: 'o', seriesId: 's1', occurrenceDate: null, version: 3, editable: true, notEditableReason: null, sessionPeople: [], sessions: o.items === false ? [] : [{ series_item_id: 'i1', type: 'class', title: 'Improvers', start_time: start, end_time: start && '21:00:00', level_keys: [] }], ...h.prog };
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui = (x: Opts) => <QueryClientProvider client={qc}><MemoryRouter initialEntries={[url]}><EditorV2 ws={wsOf(x)} /></MemoryRouter></QueryClientProvider>;
  const r = render(ui(o));
  return { again: (x: Opts) => r.rerender(ui(x)) };
};
const red = () => [...document.querySelectorAll('[data-left]')].map((e) => e.getAttribute('data-left'));
const btn = () => screen.getByTestId('golive-btn') as HTMLButtonElement;
beforeEach(() => { h.prog = {}; h.detail = { venueOverride: null, venueId: null }; h.view.mockResolvedValue({ data: { added_sessions: [{ added_session_id: 'a1', room: 'Studio', venue_room_id: 'r1' }] }, error: null }); h.run.mockResolvedValue([{ new_version: 8 }, { new_version: 9 }]); h.once.mockResolvedValue({ new_version: 8 }); h.saveDate.mockResolvedValue({ changed: true, version: 4, sessions: [] }); h.occ.mockResolvedValue({ new_version: 2 }); });
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe('the number equals the red places', () => {
  const ALL = ['venue', 'cover', 'name', 'organiser', 'no_payment', 'first_date_past', 'brand_new'];
  it.each([
    ['weekly, every view', {}, '/e?tab=every', ['venue', 'cover', 'name', 'organiser', 'no_payment', 'brand_new'], 6],
    ['weekly, no rule and all passed', { rule: false, dates: ['2026-12-18'] }, '/e?tab=every', ALL, 7],
    ['one-off, passed', { format: 'one_off', dates: ['2026-12-18'] }, '/e', ALL, 7],
    ['one-off, no date', { format: 'one_off', dates: [], items: false }, '/e', ['venue', 'upcoming_date', 'session', 'cover', 'name', 'organiser', 'no_payment'], 7],
    ['weekly, one night', {}, '/e', ['venue', 'cover', 'no_payment', 'brand_new'], 4],
  ] as [string, Opts, string, string[], number][])('%s', async (_n, o, url, codes, n) => {
    set(...codes); show(o, url);
    await waitFor(() => expect(red()).toHaveLength(n));
    expect(btn().textContent).toBe(`Put it live \u00B7 ${n} things left`);
  });
});

describe('put it live', () => {
  it('passed dates: says from when, and one tap sends restart and live in ONE run; a second tap sends nothing', async () => {
    set('first_date_past'); show();
    expect(btn().textContent).toBe('Put it live');
    expect(screen.getByTestId('golive-reason').textContent).toBe('Goes live from Friday 25 December');
    fireEvent.click(btn()); fireEvent.click(btn());
    await act(async () => undefined);
    fireEvent.click(btn());
    expect(h.run).toHaveBeenCalledTimes(1);
    expect(h.once).not.toHaveBeenCalled();
    const sent = h.run.mock.calls[0][0] as { command: unknown; expected_version?: number }[];
    expect(sent.map((x) => x.command)).toEqual([{ kind: 'series.restart_from', payload: { date: '2026-12-25' } }, { kind: 'series.set_lifecycle', payload: { to: 'live' } }]);
    expect(sent.map((x) => x.expected_version)).toEqual([7, undefined]);
  });
  it('after it is live the page says so', async () => {
    set(); const { again } = show();
    fireEvent.click(btn()); await act(async () => undefined);
    again({ life: 'live' });
    expect(screen.getByTestId('live-note')).toBeTruthy();
    expect(red()).toEqual([]);
  });
  it('a refused date: plain words, checked again, and the date turns red with its own sheet', async () => {
    h.run.mockRejectedValue({ code: 'P0001', message: 'invalid_payload: date_not_on_rule' });
    set('first_date_past'); show();
    fireEvent.click(btn());
    await waitFor(() => expect(red()).toEqual(['dates']));
    expect(screen.getByRole('alert').textContent).toBe('Pick one of this event\u2019s usual days.');
    expect((h.check as { refetch: unknown }).refetch).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('evs-left-date'));
    fireEvent.change(screen.getByTestId('fd-date'), { target: { value: '2027-01-01' } });
    h.once.mockRejectedValue({ code: 'P0001', message: 'invalid_transition: series_has_sales 2026-12-18' });
    fireEvent.click(screen.getByTestId('fd-done'));
    await waitFor(() => expect(screen.getByTestId('fd-error').textContent).toContain('has a ticket or a booking on it'));
    expect((screen.getByTestId('fd-date') as HTMLInputElement).value).toBe('2027-01-01');
  });
  it('go live refused after the date moved: nothing was saved, so it does not say the passed dates are gone', async () => {
    h.run.mockRejectedValue({ code: 'P0001', message: 'permission_denied: series.set_lifecycle draft -> live needs a ready series', batchIndex: 1 });
    set('first_date_past'); show();
    fireEvent.click(btn());
    expect((await screen.findByRole('alert')).textContent).toBe(GO_LIVE_NOT_READY);
  });
  it('could not check: says so, and a tap checks again and sends nothing', () => {
    h.check = { data: undefined, isError: true, refetch: vi.fn() }; show();
    expect(screen.getByTestId('golive-reason').textContent).toBe('Could not check what is left. Try again.');
    fireEvent.click(btn());
    expect(h.check.refetch).toHaveBeenCalledTimes(1);
    expect(h.run).not.toHaveBeenCalled();
  });
  it('checking: grey, no number', () => { h.check = { data: undefined, isError: false }; show(); expect(btn().disabled).toBe(true); expect(screen.getByTestId('golive-reason').textContent).toContain('Checking what is left'); });
  it('a live event shows none of this', () => { h.check = { data: undefined, isError: false }; show({ life: 'live' }); expect(screen.queryByTestId('golive-bar')).toBeNull(); expect(screen.queryByTestId('live-note')).toBeNull(); });
});

describe('what a draft is missing is saved to the event the check reads', () => {
  const kinds = () => h.once.mock.calls.map((c) => c[0].kind);
  it.each([['one-off', { format: 'one_off', dates: ['2026-12-31'], start: null }, '/e'], ['weekly, one night', { start: null }, '/e'], ['weekly, every view', { start: null }, '/e?tab=every']] as [string, Opts, string][])('%s: a class with no start time is on the page in red, and its save goes to the event', async (_n, o, url) => {
    set('session'); show(o, url);
    await waitFor(() => expect(red()).toEqual(['class:0']));
    expect(screen.getByText('Add a start time')).toBeTruthy();
    fireEvent.click(screen.getByTestId('nn-block-0'));
    fireEvent.change(document.querySelector('#ses-start')!, { target: { value: '20:00' } });
    fireEvent.change(document.querySelector('#ses-end')!, { target: { value: '21:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(kinds()).toEqual(['series.set_program']));
    expect(JSON.stringify(h.once.mock.calls[0][0].payload)).toContain('20:00');
    expect(h.saveDate).not.toHaveBeenCalled();
  });
  it('one-off: a class that is on the date only is red, moves to the event, then leaves the date', async () => {
    h.prog = { sessions: [{ added_session_id: 'a1', type: 'class', title: 'Date class', start_time: '19:00:00', end_time: '20:00:00', level_keys: [] }] };
    set('session'); show({ format: 'one_off', dates: ['2026-12-31'], items: false });
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    expect(red()).toEqual(['class:0']);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(h.saveDate).toHaveBeenCalledTimes(1));
    expect(kinds()).toEqual(['series.set_program']);
    expect(h.saveDate.mock.calls[0][2]).toEqual([expect.objectContaining({ added_session_id: 'a1', removed: true })]);
  });
  it('weekly night: a class on the date only is saved to the event, then leaves the date', async () => {
    h.prog = { sessions: [{ added_session_id: 'a1', type: 'class', title: 'Date class', start_time: '19:00:00', end_time: '20:00:00', level_keys: [] }] };
    set('session'); show({ dates: ['2026-12-25'], items: false });
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(h.saveDate).toHaveBeenCalledTimes(1));
    expect(kinds()).toEqual(['series.set_program']);
    expect(h.saveDate.mock.calls[0][2]).toEqual([expect.objectContaining({ added_session_id: 'a1', removed: true })]);
  });
  it('weekly night: Remove on a class with no start time takes it off the event, not one date', async () => {
    // Two classes: the sheet never removes the last one.
    h.prog = { sessions: [{ series_item_id: 'i1', type: 'class', title: 'Improvers', start_time: null, end_time: null, level_keys: [] }, { series_item_id: 'i2', type: 'class', title: 'Beginners', start_time: '20:00:00', end_time: '21:00:00', level_keys: [] }] };
    set('session'); show({ start: null, two: true });
    await waitFor(() => expect(red()).toEqual([expect.stringMatching(/^class:\d$/)]));
    fireEvent.click(screen.getByTestId(red()[0]!.replace('class:', 'nn-block-')));
    fireEvent.click(screen.getByRole('button', { name: 'Remove this one' }));
    await waitFor(() => expect(kinds()).toEqual(['series.set_program']));
    expect(JSON.stringify(h.once.mock.calls[0][0].payload)).not.toContain('Improvers');
    expect(JSON.stringify(h.once.mock.calls[0][0].payload)).toContain('Beginners');
    expect(h.saveDate).not.toHaveBeenCalled();
  });
  it.each([['one_off', ['2026-12-31']], ['recurring', ['2026-12-25']]])('%s: the venue goes to the event', async (format, dates) => {
    set('venue'); show({ format, dates });
    fireEvent.click(screen.getByTestId('nb-chip-venue'));
    fireEvent.click(screen.getByTestId('vf-how-name'));
    fireEvent.change(screen.getByTestId('vf-input'), { target: { value: 'salsa' } });
    fireEvent.click(screen.getByTestId('vf-go'));
    fireEvent.click(await screen.findByTestId('vf-row'));
    await waitFor(() => expect(h.once.mock.calls[0]?.[0]).toMatchObject({ kind: 'series.upsert', payload: { default_venue_id: 'v9' } }));
    expect(h.occ).not.toHaveBeenCalled();
  });
  it('a refused class save keeps the sheet and what was typed', async () => {
    h.once.mockRejectedValue({ code: 'P0001', message: 'boom' });
    set('session'); show({ format: 'one_off', dates: ['2026-12-31'], start: null });
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.change(document.querySelector('#ses-start')!, { target: { value: '20:00' } });
    fireEvent.change(document.querySelector('#ses-end')!, { target: { value: '21:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByTestId('nb-fail');
    expect((document.querySelector('#ses-start') as HTMLInputElement).value).toBe('20:00');
  });
});

describe('no end time on a draft: parties only', () => {
  const field = (id: string) => document.querySelector(id) as HTMLInputElement;
  const items = () => h.once.mock.calls[0][0].payload.days[0].sections[0].items;
  const ONE: Opts = { format: 'one_off', dates: ['2026-12-31'] };
  it('clearing the end of a class is refused, and nothing is sent', async () => {
    set(); show(ONE);
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.change(field('#ses-end'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert').textContent).toBe('Add an end time.');
    expect(h.once).not.toHaveBeenCalled();
    expect(h.saveDate).not.toHaveBeenCalled();
  });
  it('a stored class with no end does not block a save of another class', async () => {
    set(); show({ ...ONE, end: null, two: true });
    fireEvent.click((await screen.findByText('Beginners')).closest('button')!);
    fireEvent.change(field('#ses-title'), { target: { value: 'Beginners plus' } });
    fireEvent.change(field('#ses-end'), { target: { value: '21:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(h.once).toHaveBeenCalledTimes(1));
    expect(items()).toEqual([expect.objectContaining({ id: 'i1', end_time: null }), expect.objectContaining({ id: 'i2', title: 'Beginners plus', end_time: '21:30' })]);
  });
  it('clearing the end of a party saves null to the event', async () => {
    set(); show({ ...ONE, type: 'party' });
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.change(field('#ses-end'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(h.once).toHaveBeenCalledTimes(1));
    expect(items()[0]).toMatchObject({ id: 'i1', start_time: '20:00:00', end_time: null });
  });
  it('reopens empty, reads "till late", and saving it untouched sends nothing', async () => {
    set(); show({ ...ONE, end: null });
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    expect(screen.getByTestId('nn-block-0').textContent).toContain('till late');
    expect(field('#ses-end').value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(document.querySelector('#ses-end')).toBeNull());
    expect(h.once).not.toHaveBeenCalled();
    expect(h.saveDate).not.toHaveBeenCalled();
  });
  it('a start is still needed', async () => {
    set(); show(ONE);
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.change(field('#ses-start'), { target: { value: '' } });
    fireEvent.change(field('#ses-end'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(h.once).not.toHaveBeenCalled();
  });
  it('one date of a weekly event still asks for an end: its writer refuses a new empty one', async () => {
    set(); show({ dates: ['2026-12-25'] });
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.change(field('#ses-end'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(h.saveDate).not.toHaveBeenCalled();
  });
});

describe('a date-only class that moves to the event', () => {
  const dateOnly = { sessions: [{ added_session_id: 'a1', type: 'class', title: 'Date class', start_time: '19:00', end_time: '20:00', level_keys: [] }] };
  it('keeps its room', async () => {
    h.prog = dateOnly;
    set('session'); show({ format: 'one_off', dates: ['2026-12-31'], items: false });
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(h.once).toHaveBeenCalledTimes(1));
    expect(h.once.mock.calls[0][0].payload.days[0].sections[0].items[0]).toMatchObject({ title: 'Date class', room: 'Studio', venue_room_id: 'r1' });
  });
  it('when the room cannot be read nothing is sent and what was typed stays', async () => {
    h.prog = dateOnly; h.view.mockResolvedValue({ data: null, error: { message: 'offline' } });
    set('session'); show({ format: 'one_off', dates: ['2026-12-31'], items: false });
    fireEvent.click(await screen.findByTestId('nn-block-0'));
    fireEvent.change(document.querySelector('#ses-title')!, { target: { value: 'Typed name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByTestId('nb-fail')).textContent).toBe('Not saved. Try again.');
    expect((document.querySelector('#ses-title') as HTMLInputElement).value).toBe('Typed name');
    expect(h.once).not.toHaveBeenCalled();
    expect(h.saveDate).not.toHaveBeenCalled();
  });
});

describe('a one-off draft shows what its date stores', () => {
  const ONE: Opts = { format: 'one_off', dates: ['2026-12-31'], overrides: 1 };
  const stored = (over: Record<string, unknown>) => { h.prog = { occurrenceId: 'o0', sessions: [{ series_item_id: 'i1', type: 'class', title: 'Improvers', start_time: '20:00', end_time: '21:00', level_keys: [], removed: false, ...over }] }; };
  it('a time changed on the date: shown, untouched save sends nothing, an edit goes to the date', async () => {
    stored({ start_time: '20:30' }); set(); show(ONE);
    await waitFor(() => expect(screen.getByTestId('nn-slot').textContent).toContain('8:30'));
    fireEvent.click(screen.getByTestId('nn-block-0'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(document.querySelector('#ses-start')).toBeNull());
    expect(h.once).not.toHaveBeenCalled();
    expect(h.saveDate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('nn-block-0'));
    fireEvent.change(document.querySelector('#ses-start')!, { target: { value: '20:15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(h.saveDate).toHaveBeenCalledTimes(1));
    expect(h.saveDate.mock.calls[0][2]).toEqual([expect.objectContaining({ series_item_id: 'i1', start_time: '20:15' })]);
    expect(h.once).not.toHaveBeenCalled();
  });
  it('a class skipped on the date: shown as not on, and can be brought back', async () => {
    stored({ removed: true }); set(); show(ONE);
    expect(await screen.findByTestId('nn-not-on')).toBeTruthy();
    fireEvent.click(screen.getByTestId('nn-block-0'));
    fireEvent.click(screen.getByRole('button', { name: /running/i }));
    await waitFor(() => expect(h.saveDate).toHaveBeenCalledTimes(1));
    expect(h.saveDate.mock.calls[0][2]).toEqual([expect.objectContaining({ series_item_id: 'i1', removed: false })]);
  });
});
