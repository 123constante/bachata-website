// @vitest-environment jsdom
// Editor gaps: any live organiser, how often it repeats, the one-off raffle lock, back to draft.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
import type { Night } from '../../events/eventsModel';

const h = vi.hoisted(() => ({ admin: true, blocks: vi.fn(), rows: vi.fn(), preview: vi.fn(), run: vi.fn(), lock: vi.fn(), raffle: {} as Record<string, unknown> }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (['organiserMatchEventPage', 'organiserMatchSelling'].includes(String(k)) ? true : k === 'pauseUntil' ? false : t[k as string]) }) };
});
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isPending: false, isError: false, signedIn: true, refetch: () => undefined }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2027-01-02' }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: { organisers: [{ id: 'p1', role: 'owner', series: [{ id: 's1' }] }] } }) }));
vi.mock('../../../events/programmeSeriesApi', () => ({ fetchOrganiserPages: async () => [], useSeriesRole: () => ({ role: 'owner', loading: false, myPages: [] }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [], isPending: false }) }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: [], isError: false, refetch: () => undefined }) }));
vi.mock('../../new/adminPicker', async (orig) => ({ ...((await orig()) as object), fetchPickerRows: h.rows }));
vi.mock('../../data/repeat', () => ({ previewRepeat: h.preview }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...((await orig()) as object), fetchChangeBlocks: h.blocks, runSeriesCommand: h.run }));
vi.mock('../../events/raffle/raffleApi', async (orig) => ({
  ...((await orig()) as object), setRaffleLock: h.lock,
  fetchRaffleNights: async () => parseRead(h.raffle), fetchRaffleNightsBatched: async () => parseRead(h.raffle),
}));
import { parseRead } from '../../events/raffle/raffleModel';
import { RaffleSheet } from '../../events/raffle/RaffleSheet';
import { AdminBar } from '../AdminBar';
import { EventStatus } from '../useEventStatus';
import { draftBlockWords } from '../EventStatusSheets';
import { EveryBody } from '../EveryBody';
import { OneOffRows } from '../OneOffBody';
import { dayChangeCommand } from '../../../events/eventModel';
import { OrgSheet } from '../OrgSheet';
import { organisersPayload } from '../editorModel';
import { patternWithinCap } from '../RepeatSheetV2';
import { draftOfRule, rulePayload } from '../../model/repeat';
import { TypeControl } from '../TypeControl';
import { firstWeeks, oftenOfRule, onPattern } from '../../model/repeat';
import { repeatCommand } from '../useRepeatDryRun';
import { fetchChangeBlocks as _mocked } from '../../../shared/selfServeApi';
import { commandErrorMessage } from '../../../shared/selfServeErrors';

const NONE = { onSale: false, paid: 0, passes: 0, guestList: 0, raffle: 0 };
const page = (id: string, name: string, over = {}) => ({ id, name, avatar_url: null, city_id: null, lifecycle_status: 'live', is_active: true, town: 'London', ...over });
const night = (id: string, d: string, over = {}) => ({ id, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], tickets_sold: 0, going: 0, guest_list: 0, ...over });
const SATS = [night('a', '2027-01-02'), night('b', '2027-01-09', { tickets_sold: 3, going: 1 }), night('c', '2027-01-16')];
const WEEKLY = { mode: 'weekly', interval: 1, weekdays: [6], end: { kind: 'none' } };
const LAST = { mode: 'monthly', interval: 1, monthly: { kind: 'weekday_except_last', weekday: 6 }, end: { kind: 'none' } };
const mk = (over: Record<string, unknown> = {}, dates: unknown[] = SATS) => ({
  series: { id: 's1', version: 7, format: 'recurring', name: 'Saturdays', lifecycle_status: 'live', recurrence_rule: WEEKLY, default_start_date: '2026-01-03', created_at: '2026-01-01T00:00:00Z', removed_dates: [], ...over },
  gallery: [], musicStyles: [], organiserIds: ['p1'], endedOn: null, pausedOn: null, hasMore: false, dates,
}) as unknown as EventWorkspace;
type Res = { ok: boolean; error: string | null; raw?: { text: string; network: boolean } };
let save: ReturnType<typeof vi.fn>;
const Where = () => <i data-testid="where">{useLocation().search}</i>;
const wrap = (el: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } })}><MemoryRouter initialEntries={['/e?tab=every']}>{el}<Where /></MemoryRouter></QueryClientProvider>);
const btn = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const commands = () => save.mock.calls.map((c) => (c[0] as { command: { kind: string; payload: Record<string, unknown> } }[])[0].command);

beforeEach(() => {
  h.admin = true;
  h.blocks.mockReset().mockResolvedValue(NONE);
  h.rows.mockReset().mockResolvedValue([page('p1', 'Ada Demo Crew'), page('p2', 'Delta Demo Dance'), page('p3', 'Draft Demo', { lifecycle_status: 'draft' })]);
  h.preview.mockReset().mockResolvedValue({});
  h.run.mockReset().mockResolvedValue({ ok: true });
  h.lock.mockReset().mockResolvedValue({ ok: true });
  h.raffle = raffle(false);
  save = vi.fn(async (): Promise<Res> => ({ ok: true, error: null }));
});
afterEach(cleanup);

describe('organisers', () => {
  const open = (onSave = vi.fn(async (): Promise<Res> => ({ ok: true, error: null }))) => {
    wrap(<OrgSheet stored={['p1']} names={{ p1: 'Ada Demo Crew' }} seriesId="s1" lifecycle="live" onSave={onSave} onClose={vi.fn()} />);
    return onSave;
  };
  const type = async (v: string) => fireEvent.change(await screen.findByRole('searchbox'), { target: { value: v } });
  const swap = async () => { await type('delta'); fireEvent.click(btn(/Delta Demo Dance/)); fireEvent.click(btn(/Ada Demo Crew/)); };

  it('replacing the only organiser is one Save with one command', async () => {
    const onSave = open();
    await swap();
    fireEvent.click(btn('Save'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave).toHaveBeenCalledWith({ kind: 'series.set_organisers', payload: organisersPayload(['p2']) }, ['p2'], true);
  });
  it('lists live pages only', async () => { open(); await type('demo'); expect(screen.queryByText('Delta Demo Dance')).toBeTruthy(); expect(screen.queryByText('Draft Demo')).toBeNull(); });
  it('tickets on sale: look only, no Save', async () => {
    h.blocks.mockResolvedValue({ ...NONE, onSale: true });
    open();
    expect(await screen.findByText('Tickets are on sale for this event. Money from them goes to Ada Demo Crew. Stop sales first.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(btn(/Ada Demo Crew/).disabled).toBe(true);
  });
  it('a failed sales check blocks Save, and Try again reads it again', async () => {
    h.blocks.mockRejectedValue(new Error('no such function'));
    open();
    await screen.findByText('Could not load the pages');
    expect(btn('Save').disabled).toBe(true);
    h.blocks.mockResolvedValue(NONE);
    fireEvent.click(btn('Try again'));
    expect(await screen.findByRole('searchbox')).toBeTruthy();
  });
  it('Save is off until the check is read, even after a page is taken off', async () => {
    h.blocks.mockReturnValue(new Promise(() => undefined));
    wrap(<OrgSheet stored={['p1', 'p2']} names={{}} seriesId="s1" lifecycle="live" onSave={vi.fn()} onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: /Delta Demo Dance/ }));
    expect(btn('Save').disabled).toBe(true);
  });
  it('a refused save keeps the choice and the typed words, says why, and can be tried again', async () => {
    const onSave = open(vi.fn(async () => ({ ok: false, error: 'Reason from the server.', raw: { text: 'x', network: false } })));
    await swap();
    await type('zz');
    fireEvent.click(btn('Save'));
    expect((await screen.findByRole('alert')).textContent).toBe('Reason from the server.');
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('zz');
    expect(btn(/Delta Demo Dance/).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(btn('Try again'));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
  });
  it('no signal: Not saved, choice kept; a second tap while saving sends nothing', async () => {
    let done: (r: Res) => void = () => undefined;
    const onSave = open(vi.fn(() => new Promise<Res>((r) => { done = r; })));
    await swap();
    fireEvent.click(btn('Save'));
    expect(btn(/Saving/).disabled).toBe(true);
    fireEvent.click(btn(/Saving/));
    await act(async () => done({ ok: false, error: 'offline', raw: { text: '', network: true } }));
    expect(screen.getByRole('alert').textContent).toBe('Not saved. Your choice is still here.');
    expect(onSave).toHaveBeenCalledTimes(1);
  });
  it('a retry keeps an organiser someone else added meanwhile', async () => {
    const onSave = vi.fn(async () => ({ ok: false, error: 'Changed elsewhere.', raw: { text: '', network: false } }));
    const qc = new QueryClient();
    const ui = (stored: string[]) => <QueryClientProvider client={qc}><OrgSheet stored={stored} names={{}} seriesId="s1" lifecycle="live" onSave={onSave} onClose={vi.fn()} /></QueryClientProvider>;
    const v = render(ui(['p1']));
    await type('delta'); fireEvent.click(btn(/Delta Demo Dance/)); fireEvent.click(btn('Save'));
    await screen.findByRole('alert');
    v.rerender(ui(['p1', 'p3']));
    await waitFor(() => expect(btn('Try again').disabled).toBe(false));
    fireEvent.click(btn('Try again'));
    await waitFor(() => expect(onSave).toHaveBeenLastCalledWith({ kind: 'series.set_organisers', payload: organisersPayload(['p1', 'p3', 'p2']) }, ['p1', 'p3', 'p2'], true));
  });
  it('an organiser never gets the search or the sales read', () => {
    h.admin = false; open();
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(h.blocks).not.toHaveBeenCalled();
    expect(h.rows).not.toHaveBeenCalled();
  });
});

describe('repeats', () => {
  const open = (ws = mk()) => {
    wrap(<EveryBody ws={ws} day="Saturday" saveNow={save as never} />);
    fireEvent.click(screen.getByTestId('nb-fact-repeats'));
  };
  const saveIt = async () => { await waitFor(() => expect(btn('Save').disabled).toBe(false)); fireEvent.click(btn('Save')); await waitFor(() => expect(save).toHaveBeenCalledTimes(1)); };

  it.each([true, false])('every 2 weeks sends interval 2 and the first week, as the dry run did (admin %s)', async (admin) => {
    h.admin = admin; open();
    fireEvent.click(btn('Every 2 weeks'));
    fireEvent.click(btn('Sat 9 Jan'));
    expect(btn('Save').disabled).toBe(true);
    await saveIt();
    const payload = { mode: 'weekly', interval: 2, weekdays: [6], anchor_date: '2027-01-09', end: { kind: 'none' } };
    expect(commands()).toEqual([{ kind: 'series.set_recurrence', payload }]);
    expect(h.preview.mock.calls.at(-1)![2].payload).toEqual({ ...payload, dry_run: true });
  });
  it('except the last is sent from the event page', async () => {
    open(); fireEvent.click(btn(/except the last one/)); await saveIt();
    expect(commands()[0].payload).toEqual(LAST);
  });
  it.each([['nothing stored', null], ['picked dates', { mode: 'custom', dates: [] }], ['except the last', LAST], ['first of the month', { mode: 'monthly', interval: 1, monthly: { kind: 'nth_weekday', nth: 1, weekday: 6 }, end: { kind: 'none' } }]])('back to every week from %s is checked first', async (_n, rule) => {
    open(mk({ recurrence_rule: rule }));
    fireEvent.click(btn('Every week'));
    expect(btn('Save').disabled).toBe(true);
    await saveIt();
    expect(h.preview).toHaveBeenCalledTimes(1);
    expect(commands()[0].payload).toEqual(WEEKLY);
  });
  it('a booked date blocks Save and leads to that date', async () => {
    h.preview.mockResolvedValue({ will_remove: ['2027-01-23'], will_cancel_booked: ['2027-01-09'], cancelled_occurrences: [{ id: 'b', date: '2027-01-09' }] });
    open(); fireEvent.click(btn('Every 2 weeks'));
    await screen.findByText('You cannot save this yet');
    expect(btn('Save').disabled).toBe(true);
    expect(screen.queryByTestId('gap-removes')).toBeNull();
    const link = btn(/Cancel this date/);
    expect(link.textContent).toBe('Sat 9 Jan4 people bookedCancel this date');
    fireEvent.click(link);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('?night=b'));
    expect(save).not.toHaveBeenCalled();
  });
  it('a failed check blocks Save', async () => {
    h.preview.mockRejectedValue(new Error('boom'));
    open(); fireEvent.click(btn('Every 2 weeks'));
    await screen.findByTestId('dry-error');
    expect(btn('Save').disabled).toBe(true);
  });
  it('a refused save keeps the choice', async () => {
    save.mockResolvedValue({ ok: false, error: 'x', raw: { text: '', network: true } });
    open(); fireEvent.click(btn('Every 2 weeks')); await saveIt();
    expect((await screen.findByRole('alert')).textContent).toBe('Not saved. Your choice is still here.');
    expect(btn('Every 2 weeks').getAttribute('aria-pressed')).toBe('true');
    expect(btn('Try again').disabled).toBe(false);
  });
  it('only the last date changes: the stored pattern goes back as it is', () => {
    const two = { mode: 'weekly', interval: 2, weekdays: [6], anchor_date: '2027-01-09', end: { kind: 'none' } };
    expect(repeatCommand(two, { day: 6, end: '2027-02-06', often: 'keep' }).payload).toEqual({ ...two, end: { kind: 'until_date', date: '2027-02-06' } });
    expect(repeatCommand(LAST, { day: 6, end: '2027-02-06' }).payload).toEqual({ ...LAST, end: { kind: 'until_date', date: '2027-02-06' } });
    expect(repeatCommand({ ...LAST, end: { kind: 'after_count', count: 9 } }, { day: 6, end: null, often: 'weekly', keepEnd: true }).payload.end).toEqual({ kind: 'after_count', count: 9 });
  });
  it("a last date alone keeps the rule's own weekdays, whatever date is shown", async () => {
    const two = { mode: 'weekly', interval: 2, weekdays: [5], anchor_date: '2027-01-08', end: { kind: 'none' } };
    open(mk({ recurrence_rule: two }));
    expect(btn('Fri').getAttribute('aria-pressed')).toBe('true');
    fireEvent.change(screen.getByLabelText('Last date'), { target: { value: '2027-10-01' } }); // 20 nights, not 39 weeks
    await saveIt();
    expect(commands()[0].payload).toEqual({ ...two, end: { kind: 'until_date', date: '2027-10-01' } });
    expect(repeatCommand({ ...WEEKLY, weekdays: [1, 3] }, { day: 1, end: null, often: 'keep' }).payload.weekdays).toEqual([1, 3]);
  });
  it('the cap counts only the nights the pattern has', () => {
    const p = { day: 6, often: 'fortnightly' as const, anchor: '2027-01-02' };
    expect(patternWithinCap(p, '2027-01-02', '2027-01-02', '2028-01-01')).toBe(true); // 27 nights over 53 weeks
    expect(patternWithinCap({ ...p, often: 'except_last' }, '2027-01-02', '2027-01-02', '2027-12-18')).toBe(false); // 39
  });
  it('the older editors carry the first week, unless the weekday changed', () => {
    const d = draftOfRule({ ...WEEKLY, interval: 2, anchor_date: '2027-01-09' })!;
    expect(rulePayload(d).anchor_date).toBe('2027-01-09');
    expect(rulePayload({ ...d, weekdays: [5] })).not.toHaveProperty('anchor_date');
  });
  it('an ended event says why and saves nothing', () => {
    open(mk({ lifecycle_status: 'ended' }));
    fireEvent.click(btn('Every 2 weeks'));
    expect(screen.getByTestId('repeat-error').textContent).toContain('This has finished');
    expect(btn('Save').disabled).toBe(true);
  });

  const oneOff = (over = {}) => {
    wrap(<TypeControl ws={mk({ format: 'one_off', recurrence_rule: null }, [night('a', '2027-01-09', over)])} />);
    fireEvent.click(screen.getByTestId('admin-type'));
    fireEvent.click(btn(/^Repeats/));
  };
  it('one night to repeating: except the last and every 2 weeks are sent whole', async () => {
    oneOff(); fireEvent.click(btn(/except the last one/)); fireEvent.click(btn('Save'));
    await waitFor(() => expect(h.run).toHaveBeenCalledTimes(1));
    expect(h.run.mock.calls[0][0].command.payload).toMatchObject({ format: 'recurring', recurrence_rule: LAST });
    cleanup(); h.run.mockClear();
    oneOff(); fireEvent.click(btn('Every 2 weeks')); fireEvent.click(btn('Save'));
    await waitFor(() => expect(h.run).toHaveBeenCalledTimes(1));
    expect(h.run.mock.calls[0][0].command.payload.recurrence_rule).toMatchObject({ interval: 2, anchor_date: '2027-01-09' });
  });
  it('one night with people on it cannot move to a pattern that misses it', () => {
    oneOff({ going: 2 });
    expect(btn('Save').disabled).toBe(false);
    fireEvent.click(btn('Fri'));
    expect(screen.getByText('You cannot save this yet')).toBeTruthy();
    expect(btn('Save').disabled).toBe(true);
  });
  it('dates: first weeks and what each pattern covers', () => {
    expect(firstWeeks(6, '2027-01-02')).toEqual(['2027-01-02', '2027-01-09']);
    expect(firstWeeks(5, '2027-01-02')).toEqual(['2027-01-08', '2027-01-15']);
    expect(onPattern('2027-01-30', { day: 6, often: 'except_last', anchor: null })).toBe(false);
    expect(onPattern('2027-01-23', { day: 6, often: 'except_last', anchor: null })).toBe(true);
    expect(onPattern('2027-01-16', { day: 6, often: 'fortnightly', anchor: '2027-01-09' })).toBe(false);
    expect([WEEKLY, { ...WEEKLY, interval: 2 }, LAST, { ...WEEKLY, interval: 3 }, null].map(oftenOfRule)).toEqual(['weekly', 'fortnightly', 'except_last', null, null]);
  });
});

function raffle(locked: boolean, dates = ['2027-01-02']) {
  return { ok: true, series_id: 's1', can_edit: true, role: 'owner', series_raffle_enabled: true, series_raffle_locked: locked, series_raffle_audience: 'new_only',
    nights: dates.map((date, i) => ({ occurrence_id: `o${i}`, date, chip: 'open', raffle_on: true, can_set: !locked, entries_count: 6, winners_count: 1, winner_role: null })) };
}
describe('raffle lock', () => {
  const NIGHT = { key: 's1', seriesId: 's1', occurrenceId: 'o0', name: 'Saturday', date: '2027-01-02', dayLabel: 'Sat 2 Jan', sub: '', status: 'live', moreDates: 0 } as unknown as Night;
  const open = async (oneOff?: boolean) => { wrap(<RaffleSheet night={NIGHT} oneOff={oneOff} onClose={vi.fn()} />); await screen.findByTestId('raffle-sheet'); };
  it.each([[false, 'Lock the raffle', true], [true, 'Unlock the raffle', false]] as const)('admin, locked %s: %s', async (locked, word, to) => {
    h.raffle = raffle(locked); await open();
    fireEvent.click(btn(word));
    await waitFor(() => expect(h.lock).toHaveBeenCalledWith('s1', to));
    expect(h.lock).toHaveBeenCalledTimes(1);
  });
  it('a failed lock says so', async () => {
    h.lock.mockRejectedValue(new Error('offline')); await open();
    fireEvent.click(btn('Lock the raffle'));
    expect((await screen.findByRole('alert')).textContent).toBe('Not saved. Try again.');
  });
  it('not on a repeating event', async () => { h.raffle = raffle(false, ['2027-01-02', '2027-01-09']); await open(); expect(screen.queryByTestId('gap-lock')).toBeNull(); });
  it('the editor says which it is: a weekly event with one date left has none, a one-off with an old date has it', async () => {
    await open(false); expect(screen.queryByTestId('gap-lock')).toBeNull(); cleanup();
    h.raffle = raffle(false, ['2027-01-02', '2027-01-09']); await open(true); expect(screen.getByTestId('gap-lock')).toBeTruthy();
  });
  it('an organiser reads that it is locked, not that they can close it, and has no lock', async () => {
    h.admin = false; h.raffle = raffle(true); await open();
    expect(screen.getByText('Bachata Calendar has locked this raffle')).toBeTruthy();
    expect(document.body.textContent).not.toContain('You can close it until we pick a winner');
    expect(screen.queryByTestId('gap-lock')).toBeNull();
    cleanup(); h.raffle = raffle(false); await open();
    expect(document.body.textContent).toContain('You can close it until we pick a winner');
    expect(screen.queryByText('Bachata Calendar has locked this raffle')).toBeNull();
  });
});

describe('back to draft', () => {
  const open = (life = 'live') => { wrap(<AdminBar ws={mk({ lifecycle_status: life })} saveNow={save as never} />); fireEvent.click(screen.getByTestId('ap-status')); fireEvent.click(screen.getByTestId('as-draft')); };
  it.each(['live', 'paused'])('from %s: asks, then sends one command', async (life) => {
    open(life);
    expect(screen.getByText(/Checking who has booked/)).toBeTruthy();
    expect(screen.queryByTestId('draft-go')).toBeNull();
    fireEvent.click(await screen.findByTestId('draft-go'));
    await waitFor(() => expect(commands()).toEqual([{ kind: 'series.set_lifecycle', payload: { to: 'draft' } }]));
  });
  it.each(['paid', 'passes', 'guestList', 'raffle'])('any %s blocks it with no way past', async (k) => {
    h.blocks.mockResolvedValue({ ...NONE, [k]: 1 }); open();
    expect(await screen.findByText('This event cannot go back to draft')).toBeTruthy();
    expect(screen.queryByTestId('draft-go')).toBeNull();
  });
  it('a failed read blocks it', async () => {
    h.blocks.mockRejectedValue(new Error('x')); open();
    expect(await screen.findByText('Could not check who has booked')).toBeTruthy();
    expect(screen.queryByTestId('draft-go')).toBeNull();
  });
  it('a refused save says why and can be tried again', async () => {
    save.mockResolvedValue({ ok: false, error: 'People are booked.', raw: { text: 'draft_has_bookings', network: false } }); open();
    fireEvent.click(await screen.findByTestId('draft-go'));
    expect((await screen.findByRole('alert')).textContent).toBe('People are booked.');
    expect(btn('Try again').disabled).toBe(false);
  });
  it('the words name each count', () => {
    expect(draftBlockWords(NONE, false)).toBeNull();
    expect(draftBlockWords({ ...NONE, paid: 3, guestList: 5 }, false)).toBe('3 people have paid and 5 are on the guest list for coming dates. Pause it instead, so nobody new can book.');
    expect(draftBlockWords({ ...NONE, raffle: 1 }, true)).toBe('1 person is in the raffle for coming dates. Keep it paused instead, so nobody new can book.');
  });
  it('an organiser has no status sheet and no draft move', () => {
    h.admin = false; wrap(<EventStatus ws={mk()} weekly={false} saveNow={save as never} />);
    expect(screen.queryByTestId('as-draft')).toBeNull();
    fireEvent.click(screen.getByTestId('evs-link'));
    expect(document.body.textContent).not.toContain('Back to draft');
  });
});

describe('a weekday change', () => {
  const two = { ...WEEKLY, interval: 2, anchor_date: '2027-01-09' };
  it('drops the first week of the old weekday, and keeps it on the same one', () => {
    expect(dayChangeCommand(two, 5).payload).toEqual({ mode: 'weekly', interval: 2, weekdays: [5], end: { kind: 'none' } });
    expect(dayChangeCommand(two, 6).payload).toEqual(two);
  });
});

describe('not closed while saving', () => {
  let done: (r: Res) => void = () => undefined;
  beforeEach(() => { save = vi.fn(() => new Promise<Res>((r) => { done = r; })); });
  const tryToClose = () => {
    fireEvent.click(screen.getByTestId('v2-sheet-close'));
    const scrim = screen.queryByTestId('v2-sheet-scrim'); if (scrim) fireEvent.click(scrim);
    fireEvent.keyDown(document, { key: 'Escape' });
  };
  const fail = { ok: false, error: 'offline', raw: { text: '', network: true } };
  const refusedThenCloses = async () => {
    tryToClose();
    expect(screen.getByTestId('v2-sheet')).toBeTruthy();
    await act(async () => done(fail));
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByTestId('v2-sheet-close'));
    expect(screen.queryByTestId('v2-sheet')).toBeNull();
  };
  it('Repeats', async () => {
    wrap(<EveryBody ws={mk()} day="Saturday" saveNow={save as never} />);
    fireEvent.click(screen.getByTestId('nb-fact-repeats'));
    fireEvent.click(btn('Every 2 weeks'));
    await waitFor(() => expect(btn('Save').disabled).toBe(false));
    fireEvent.click(btn('Save'));
    await refusedThenCloses();
  });
  it.each(['every', 'one-off'])('Organisers, %s', async (kind) => {
    wrap(kind === 'every' ? <EveryBody ws={mk()} day="Saturday" saveNow={save as never} />
      : <OneOffRows ws={mk({ format: 'one_off', recurrence_rule: null })} date={SATS[0] as never} saveNow={save as never} />);
    fireEvent.click(screen.getByTestId('nb-fact-organisers'));
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'delta' } });
    fireEvent.click(btn(/Delta Demo Dance/));
    await waitFor(() => expect(btn('Save').disabled).toBe(false));
    fireEvent.click(btn('Save'));
    await refusedThenCloses();
  });
  it('a status sheet', async () => {
    wrap(<AdminBar ws={mk()} saveNow={save as never} />);
    fireEvent.click(screen.getByTestId('ap-status'));
    fireEvent.click(screen.getByTestId('as-draft'));
    fireEvent.click(await screen.findByTestId('draft-go'));
    await refusedThenCloses();
  });
});

describe('cancel this date from the Type sheet', () => {
  it('opens that date, where it is cancelled', async () => {
    wrap(<TypeControl ws={mk({ format: 'one_off', recurrence_rule: null }, [night('a', '2027-01-09', { going: 2 })])} />);
    fireEvent.click(screen.getByTestId('admin-type'));
    fireEvent.click(btn(/^Repeats/));
    fireEvent.click(btn('Fri'));
    fireEvent.click(btn(/Cancel this date/));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('?night=a'));
    expect(screen.queryByTestId('v2-sheet')).toBeNull();
    expect(h.run).not.toHaveBeenCalled();
  });
});

describe('the server', () => {
  it.each([['organiser_change_tickets_on_sale', /Stop sales first/], ['draft_has_bookings: 3', /cannot go back to draft/], ['invalid_transition: draft_has_bookings', /cannot go back to draft/]])('%s has plain words', (message, want) => {
    expect(commandErrorMessage({ message, code: 'P0001' })).toMatch(want);
  });
  it.each(['invalid_payload: anchor_date_weekday_mismatch', 'invalid_recurrence_payload: anchor_date_invalid', 'permission_denied: series.set_recurrence anchor_date_in_past'])('%s has plain words', (message) => {
    expect(commandErrorMessage({ message, code: 'P0001' })).toMatch(/starting week again/);
  });
  it('a block read with a missing count throws, never reads as nobody booked', async () => {
    const real = await vi.importActual<{ fetchChangeBlocks: typeof _mocked }>('../../../shared/selfServeApi');
    const { supabase } = await import('@/integrations/supabase/client');
    const rpc = vi.spyOn(supabase as unknown as { rpc: (fn: string, args: unknown) => Promise<unknown> }, 'rpc');
    rpc.mockResolvedValueOnce({ data: { on_sale: false, paid: 0, passes: 0, guest_list: 0 }, error: null });
    await expect(real.fetchChangeBlocks('s1')).rejects.toThrow('no raffle');
    rpc.mockResolvedValueOnce({ data: { on_sale: true, paid: 1, passes: 2, guest_list: 3, raffle: 4 }, error: null });
    await expect(real.fetchChangeBlocks('s1')).resolves.toEqual({ onSale: true, paid: 1, passes: 2, guestList: 3, raffle: 4 });
  });
});
