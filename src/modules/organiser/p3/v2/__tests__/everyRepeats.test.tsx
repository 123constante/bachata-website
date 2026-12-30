// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [], isPending: false }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({
  fetchOrganiserPages: async () => [],
  useSeriesRole: () => ({ role: 'owner', loading: false, myPages: [] }),
}));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
const h = vi.hoisted(() => ({ preview: vi.fn(), matchLook: false }));
vi.mock('../../data/repeat', () => ({ previewRepeat: h.preview }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? h.matchLook : t[k as string]) }) };
});
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [] }) }));
import { EveryBody } from '../EveryBody';
import { RepeatSheetV2 } from '../RepeatSheetV2';
import { REPEAT_COPY } from '../../model/repeat';

const RULE = { mode: 'weekly', interval: 1, weekdays: [4], end: { kind: 'none' } };
const date = (id: string, d: string, over: Record<string, unknown> = {}) => ({ id, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: null, ...over });
const ws = (dates: unknown[] = [], endedOn: string | null = null) => ({
  series: { id: 's1', version: 7, format: 'recurring', name: 'Thursdays', lifecycle_status: 'live', recurrence_rule: RULE, default_venue_id: null, default_description: null, default_cover_image_url: null, default_ticket_url: null, default_local_start_time: null, default_duration: null, passes: null, default_start_date: '2026-01-01', created_at: null },
  gallery: [], musicStyles: [], organiserIds: [], endedOn, dates,
}) as unknown as EventWorkspace;
const NIGHTS = [
  date('a', '2026-11-26'),
  date('b', '2026-12-03', { lifecycle_status: 'cancelled' }),
  date('c', '2026-12-10', { has_override: true, override_keys: ['default_description'] }),
];
const mount = (w = ws(NIGHTS)) => {
  const saveNow = vi.fn(async () => ({ ok: true, error: null }));
  render(<QueryClientProvider client={new QueryClient()}><EveryBody ws={w} day="Thursday" saveNow={saveNow} /></QueryClientProvider>);
  fireEvent.click(screen.getByTestId('row-repeats').querySelector('button')!);
  return saveNow;
};
const pick = (day: string) => fireEvent.change(screen.getByLabelText('Every'), { target: { value: String(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].indexOf(day)) } });
const endField = () => screen.getByLabelText('Last date (leave empty for no end date)');
/** A made-up dry-run answer with n dates under each named key. */
const answer = (n: Partial<Record<'will_add' | 'will_remove' | 'will_cancel_booked' | 'keeps_own_changes', number>> = {}) =>
  Object.fromEntries(Object.entries(n).map(([k, v]) => [k, Array.from({ length: v }, (_, i) => `d${i}`)]));
beforeEach(() => { h.matchLook = false; h.preview.mockReset().mockResolvedValue(answer()); });
afterEach(cleanup);
const button = (id = 'repeat-done') => screen.getByTestId(id) as HTMLButtonElement;
const ready = (id = 'repeat-done') => waitFor(() => expect(button(id).disabled).toBe(false));
const lines = () => screen.queryAllByTestId(/^dry-line-/).map((e) => e.textContent);
type Cmd = { kind: string; payload: Record<string, unknown> };
const saved = (save: ReturnType<typeof mount>) => (save.mock.calls[0] as unknown as [{ command: Cmd }[]])[0][0].command;
const previewed = () => h.preview.mock.calls.at(-1) as [string, number, Cmd];

describe('Repeats sheet', () => {
  it('opens with the seven days, current selected', () => {
    mount();
    expect(screen.getAllByText('Repeats').length).toBeGreaterThan(1);
    const sel = screen.getByLabelText('Every') as HTMLSelectElement;
    expect(sel.options.length).toBe(7);
    expect(sel.value).toBe('4');
  });
  it('no change: Done closes, nothing saved', () => {
    const save = mount();
    fireEvent.click(screen.getByTestId('repeat-done'));
    expect(save).not.toHaveBeenCalled();
    expect(screen.queryByTestId('v2-sheet')).toBeNull();
  });
  it('day change: shows the lines, then saves the previewed command without dry_run', async () => {
    h.preview.mockResolvedValue(answer({ will_add: 3, will_remove: 2, keeps_own_changes: 1 }));
    const save = mount();
    pick('Friday');
    expect(screen.getByTestId('dry-checking').textContent).toBe(REPEAT_COPY.checking);
    expect(button().disabled).toBe(true);
    fireEvent.click(button());
    expect(save).not.toHaveBeenCalled();
    await ready();
    expect(lines()).toEqual(['3 dates added.', 'This removes 2 dates already on the calendar.', '1 date keeps its own changes.']);
    fireEvent.click(button());
    expect(save).toHaveBeenCalledTimes(1);
    const [id, version, cmd] = previewed();
    const { dry_run, ...rest } = cmd.payload;
    expect([id, version, dry_run]).toEqual(['s1', 7, true]);
    expect(saved(save)).toEqual({ kind: cmd.kind, payload: rest });
    expect(rest).toMatchObject({ weekdays: [5], end: { kind: 'none' } });
    const [, before, label] = save.mock.calls[0] as unknown as [unknown, unknown[], string];
    expect(before).toEqual([RULE]);
    expect(label).toBe('Saved');
  });
  it.each([
    ['none', {}, ['No dates are added or removed.']],
    ['one', { will_add: 1, will_remove: 1 }, ['1 date added.', 'This removes 1 date already on the calendar.']],
    ['over 100', { will_add: 120, will_remove: 101, keeps_own_changes: 105 }, ['120 dates added.', 'This removes 101 dates already on the calendar.', '105 dates keep their own changes.']],
    ['one booked night', { will_cancel_booked: 1 }, ['1 date has bookings, so it is cancelled instead of removed.']],
    ['booked nights', { will_cancel_booked: 4 }, ['4 dates have bookings, so they are cancelled instead of removed.']],
  ])('nights: %s', async (_n, counts, want) => {
    h.preview.mockResolvedValue(answer(counts));
    mount();
    pick('Friday');
    await ready();
    expect(lines()).toEqual(want);
  });
  it('a slow answer for an earlier day is ignored', async () => {
    let early: (v: unknown) => void = () => {};
    h.preview.mockImplementationOnce(() => new Promise((r) => { early = r; })).mockResolvedValue(answer({ will_add: 1 }));
    mount();
    pick('Friday');
    await waitFor(() => expect(h.preview).toHaveBeenCalledTimes(1));
    pick('Saturday');
    await ready();
    early(answer({ will_remove: 9 }));
    await new Promise((r) => { setTimeout(r, 20); });
    expect(lines()).toEqual(['1 date added.']);
  });
  it('a failed check keeps the button off and the picks; Check again retries', async () => {
    h.preview.mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue(answer({ will_add: 1 }));
    const save = mount();
    pick('Friday');
    fireEvent.change(endField(), { target: { value: '2026-12-04' } });
    await waitFor(() => expect(screen.getByTestId('dry-error').textContent).toBe(REPEAT_COPY.previewOffline));
    expect(button().disabled).toBe(true);
    expect((screen.getByLabelText('Every') as HTMLSelectElement).value).toBe('5');
    expect((endField() as HTMLInputElement).value).toBe('2026-12-04');
    fireEvent.click(screen.getByText(REPEAT_COPY.retry));
    await ready();
    fireEvent.click(button());
    expect(save).toHaveBeenCalledTimes(1);
  });
  it('a refusal shows its line and the button stays off', async () => {
    h.preview.mockRejectedValue({ message: 'invalid_recurrence_payload: until_too_far' });
    mount();
    pick('Friday');
    await waitFor(() => expect(screen.getByTestId('dry-error').textContent).toContain('2 years'));
    expect(button().disabled).toBe(true);
  });
  it('a setup-gate refusal is held: no more checks, and Done saves nothing', async () => {
    h.preview.mockRejectedValue({ message: 'onboarding_incomplete', details: '{"missing":[],"organiser_id":"o1"}' });
    const save = mount();
    pick('Friday');
    await waitFor(() => expect(screen.getByTestId('dry-held').textContent).toBe(REPEAT_COPY.gateHeld));
    pick('Saturday');
    fireEvent.click(button());
    expect(save).not.toHaveBeenCalled();
    expect(h.preview).toHaveBeenCalledTimes(1);
  });
  it('a change put back previews nothing and closes', () => {
    const save = mount();
    pick('Friday');
    pick('Thursday');
    expect(screen.queryByTestId('dry-run')).toBeNull();
    fireEvent.click(button());
    expect(save).not.toHaveBeenCalled();
    expect(screen.queryByTestId('v2-sheet')).toBeNull();
  });
  it.each([
    ['a monthly event', { recurrence_rule: { mode: 'monthly', interval: 1 } }],
    ['an ended event', { lifecycle_status: 'ended' }],
    ['no rule', { recurrence_rule: null }],
  ])('%s gets no preview', (_n, over) => {
    const w = ws(NIGHTS);
    Object.assign(w.series, over);
    mount(w);
    pick('Friday');
    expect(screen.queryByTestId('dry-run')).toBeNull();
    expect(button().disabled).toBe(false);
    expect(h.preview).not.toHaveBeenCalled();
  });
  it('a course opens the reason, never a pattern it cannot change', () => {
    const w = ws(NIGHTS);
    Object.assign(w.series, { format: 'course' });
    mount(w);
    expect(screen.getByTestId('course-repeats-why').textContent).toContain('A course runs a set number of classes');
    expect(screen.queryByLabelText('Every')).toBeNull();
    expect(h.preview).not.toHaveBeenCalled();
  });
  it('the match-event-page look previews too', async () => {
    h.matchLook = true;
    h.preview.mockResolvedValue({ will_remove: ['2026-11-27', '2026-12-04'] });
    const onSave = vi.fn();
    render(<QueryClientProvider client={new QueryClient()}><RepeatSheetV2 ws={ws(NIGHTS)} day={4} endedOn={null} startDate="2026-01-01" today="2026-11-22" onSave={onSave} onClose={() => {}} /></QueryClientProvider>);
    fireEvent.click(screen.getByText('Fri'));
    expect(button().disabled).toBe(true);
    await ready();
    expect(screen.getByTestId('gap-removes').textContent).toBe('Dates that come off: Fri 27 Nov, Fri 4 Dec');
    fireEvent.click(button());
    expect(onSave).toHaveBeenCalledWith(5, null, { often: 'weekly' });
  });
  it('last date on the wrong weekday blocks Done', () => {
    const save = mount();
    fireEvent.change(endField(), { target: { value: '2026-12-04' } });
    expect(screen.getByTestId('repeat-error').textContent).toBe('The last date must be a Thursday.');
    expect((screen.getByTestId('repeat-done') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('repeat-done'));
    expect(save).not.toHaveBeenCalled();
  });
  it('a date for the new weekday is accepted; emptying the end sends end none', async () => {
    const save = mount(ws([date('a', '2026-11-26')], '2026-12-31'));
    expect((endField() as HTMLInputElement).value).toBe('2026-12-31');
    fireEvent.change(endField(), { target: { value: '' } });
    await ready();
    fireEvent.click(screen.getByTestId('repeat-done'));
    const steps = (save.mock.calls[0] as unknown as [{ command: { payload: Record<string, unknown> } }[]])[0];
    expect(steps[0].command.payload.end).toEqual({ kind: 'none' });
    expect(steps[0].command.payload.weekdays).toEqual([4]);
  });
  it('a last date on the chosen weekday saves until_date', async () => {
    const save = mount(ws([date('a', '2026-11-26')]));
    pick('Friday');
    fireEvent.change(endField(), { target: { value: '2026-12-04' } });
    await ready();
    fireEvent.click(screen.getByTestId('repeat-done'));
    const steps = (save.mock.calls[0] as unknown as [{ command: { payload: Record<string, unknown> } }[]])[0];
    expect(steps[0].command.payload).toMatchObject({ weekdays: [5], end: { kind: 'until_date', date: '2026-12-04' } });
  });
});

describe('End sheet (old look): a later last night', () => {
  const open = (w = ws(NIGHTS)) => {
    const saveNow = vi.fn(async () => ({ ok: true, error: null }));
    render(<QueryClientProvider client={new QueryClient()}><EveryBody ws={w} day="Thursday" saveNow={saveNow} /></QueryClientProvider>);
    fireEvent.click(screen.getByTestId('end-end').querySelector('button')!);
    return saveNow;
  };
  const last = (v: string) => fireEvent.change(screen.getByLabelText('Last night (leave empty to end it today)'), { target: { value: v } });
  it('is checked first and saves the previewed command', async () => {
    h.preview.mockResolvedValue(answer({ will_remove: 2 }));
    const save = open();
    last('2026-12-10');
    expect(button('status-do').disabled).toBe(true);
    await ready('status-do');
    expect(lines()).toEqual(['This removes 2 dates already on the calendar.']);
    fireEvent.click(button('status-do'));
    const { dry_run, ...rest } = previewed()[2].payload;
    expect(dry_run).toBe(true);
    expect(saved(save).payload).toEqual(rest);
  });
  it.each([
    ['no last date', ''],
    ['a night before the next one', '2026-11-19'],
    ['the wrong weekday', '2026-12-11'],
    ['the saved last date', '2026-12-31'],
  ])('%s: no check', (_n, v) => {
    open(ws(NIGHTS, '2026-12-31'));
    last(v);
    expect(screen.queryByTestId('dry-run')).toBeNull();
    expect(h.preview).not.toHaveBeenCalled();
  });
});
