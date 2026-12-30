// @vitest-environment jsdom
// More classes on a course (C), book first or just turn up (D), "Which dates?" (E): each save works, is refused, has no signal, is tapped twice.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WriteStep } from '../editorModel';

const h = vi.hoisted(() => ({ send: vi.fn(), dry: vi.fn(), rpc: vi.fn(), role: 'owner' as string | null, admin: false }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => h.send }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({ ...((await orig()) as object), runSeriesCommand: h.dry }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => (a[0] === 'set_series_signup_rule_v1' ? h.rpc(...a) : Promise.resolve({ data: null, error: null })), auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }) } } }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Bar Salsa' }, { id: 'v2', name: 'The Dance Loft' }] }) }));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: h.role ? { organisers: [{ role: h.role, series: [{ id: 's1' }] }] } : undefined }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: h.admin, isPending: false }) }));
vi.mock('../../tickets/data', async (orig) => ({ ...((await orig()) as object), useSeriesTypes: () => ({ data: [], isLoading: false }), useSummary: () => ({ data: undefined }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (['organiserLookNight', 'waysInV2', 'organiserExtraDate'].includes(k as string) ? true : t[k as string]) }) };
});
import { EditorV2 } from '../EditorV2';
import { bookedOn, changeOf, nextClasses, useWhichDates } from '../DateAsks';

const COURSE = { id: '11111111-1111-4111-8111-111111111111', name: 'Whole course', price: 60, kind: 'course' };
const date = (id: string, d: string, over: object = {}) => ({ id, occurrence_date: d, lifecycle_status: 'scheduled', version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, materialised_start_utc: `${d}T19:00:00+00:00`, ...over });
const WEEKS = ['2099-01-06', '2099-01-13', '2099-01-20', '2099-01-27'];
const ws = (series: object = {}, dates = WEEKS.map((d, i) => date(`o${i}`, d))) => ({
  series: { id: 's1', version: 3, format: 'course', name: 'Beginners', lifecycle_status: 'live', passes: [COURSE], recurrence_rule: null, default_ticket_url: null, default_venue_id: 'v1', ...series },
  dates, organiserIds: ['org'], musicStyles: [], gallery: [], program: [],
}) as unknown as EventWorkspace;
const wrap = (el: JSX.Element, state?: object) => {
  const router = createMemoryRouter([{ path: '/e', element: el }, { path: '*', element: <p>other page</p> }], { initialEntries: ['/home', { pathname: '/e', search: '?tab=every', state }], initialIndex: 1 });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
};
const noSignal = () => new TypeError('Failed to fetch');
const refused = (message: string) => Object.assign(new Error(message), { code: 'P0001' });
const page = (name: string) => screen.findByRole('dialog', { name });
const radio = (name: string) => screen.getByLabelText(name) as HTMLInputElement;

beforeEach(() => {
  h.send.mockReset().mockResolvedValue({ version: 4 });
  h.dry.mockReset().mockResolvedValue({ ok: true, data: { booked: 7, kept_dates: [] } });
  h.rpc.mockReset().mockResolvedValue({ data: {}, error: null });
  h.role = 'owner'; h.admin = false; localStorage.clear();
});
afterEach(cleanup);

describe('a flyer sent by the admin app (?pasted=1) on the real editor', () => {
  const open = () => {
    const router = createMemoryRouter([{ path: '/e', element: <EditorV2 ws={ws()} /> }], { initialEntries: ['/e?pasted=1'] });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><RouterProvider router={router} /></QueryClientProvider>);
  };
  it.each([['owner', false], ['manager', false], [null, true]])('role %s, admin %s: the sheet opens', async (role, admin) => {
    h.role = role; h.admin = admin;
    open();
    expect(await page('Your pasted flyer')).toBeTruthy();
  });
  it('a contributor, who may not edit, never sees it', async () => {
    h.role = 'contributor';
    open();
    await screen.findByTestId('ev2-page');
    expect(screen.queryByRole('dialog', { name: 'Your pasted flyer' })).toBeNull();
  });
});

describe('Add more classes', () => {
  const openIt = async (w = ws()) => {
    const router = wrap(<EditorV2 ws={w} />, { datesPage: true });
    fireEvent.click(await screen.findByTestId('dates-more-classes'));
    await page('Add more classes');
    return router;
  };
  /** The page's own line; the raffle box under it has alerts too. */
  const said = async () => within(await page('Add more classes')).findByRole('alert');
  it('counts, skips a date, sends the new dates once, and goes back to the list', async () => {
    await openIt();
    expect(await screen.findByText(/^7 people are booked/)).toBeTruthy();
    expect(h.dry.mock.calls[0][0].command).toEqual({ kind: 'series.add_course_dates', payload: { dates: ['2099-02-03'], dry_run: true } });
    fireEvent.click(screen.getByLabelText('Skip Tue 3 Feb'));
    expect(screen.queryByText('Tue 3 Feb')).toBeNull();
    expect(screen.getByText('Class 6')).toBeTruthy();
    fireEvent.click(screen.getByTestId('ac-save'));
    fireEvent.click(screen.getByTestId('ac-save'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add more classes' })).toBeNull());
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(h.send.mock.calls[0][0]).toEqual({ kind: 'series.add_course_dates', payload: { dates: ['2099-02-10', '2099-02-17'] } });
    expect(await screen.findByTestId('dates-more-classes')).toBeTruthy();
  });
  it('a changed whole-course price goes along; a bad one sends nothing', async () => {
    await openIt();
    fireEvent.click(screen.getByLabelText('Change the price'));
    const box = screen.getByLabelText(/New whole course price/);
    fireEvent.change(box, { target: { value: '75.123' } });
    fireEvent.click(screen.getByTestId('ac-save'));
    expect((await said()).textContent).toMatch(/^Type a price from 0 to 999/);
    expect(h.send).not.toHaveBeenCalled();
    fireEvent.change(box, { target: { value: '75.50' } });
    fireEvent.click(screen.getByTestId('ac-save'));
    await waitFor(() => expect(h.send).toHaveBeenCalledTimes(1));
    expect(h.send.mock.calls[0][0].payload.whole_course_price).toBe(75.5);
  });
  it('no signal keeps the choices, and Try again is the very same command', async () => {
    h.send.mockRejectedValueOnce(noSignal());
    await openIt();
    fireEvent.click(screen.getByLabelText('One class more'));
    fireEvent.click(screen.getByTestId('ac-save'));
    expect((await said()).textContent).toBe('Not saved. Your choices are still here. Check your signal and try again.');
    expect(screen.getByText('3 more classes')).toBeTruthy();
    fireEvent.click(screen.getByTestId('ac-save'));
    await waitFor(() => expect(h.send).toHaveBeenCalledTimes(2));
    expect(h.send.mock.calls[1]).toEqual(h.send.mock.calls[0]);
  });
  it('a refusal is said in plain words and the page stays', async () => {
    h.send.mockRejectedValueOnce(refused('invalid_payload: dates_too_far: The last class must be within 24 months.'));
    await openIt();
    fireEvent.click(screen.getByTestId('ac-save'));
    expect((await said()).textContent).toBe('The last class must be within 24 months.');
  });
  it('only an owner, manager or admin gets the button; a finished course says why not', async () => {
    for (const [role, admin, there] of [['manager', false, true], [null, true, true], ['contributor', false, false], [null, false, false]] as const) {
      h.role = role; h.admin = admin;
      wrap(<EditorV2 ws={ws()} />, { datesPage: true });
      await page('All dates');
      expect(!!screen.queryByTestId('dates-more-classes')).toBe(there);
      cleanup();
    }
    h.role = 'owner'; h.admin = false;
    wrap(<EditorV2 ws={ws({ lifecycle_status: 'ended' })} />, { datesPage: true });
    expect((await screen.findByTestId('dates-more-classes') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByText(/^This event has finished/).length).toBeGreaterThan(0);
  });
  it('the new dates come after every stored date, in the last run, up to 16', () => {
    const today = '2099-01-01';
    const off = ws({}, [...WEEKS.map((d, i) => date(`o${i}`, d)), date('x', '2099-02-03', { lifecycle_status: 'cancelled' })]);
    expect(nextClasses(off, off.dates, today, [], 2)).toEqual({ had: 4, lastClass: '2099-01-27', rows: ['2099-02-10', '2099-02-17'] });
    const run2 = ws({}, [date('a', '2098-01-07', { block_no: 1 }), date('b', '2099-01-06', { block_no: 2 })]);
    expect(nextClasses(run2, run2.dates, today, [], 1).had).toBe(1);
    const full = ws({}, Array.from({ length: 30 }, (_, i) => date(`f${i}`, `2099-01-${String(i + 1).padStart(2, '0')}`)));
    expect(nextClasses(full, full.dates, today, [], 2).rows).toEqual([]);
    expect(nextClasses(ws({}, []), [], today, [], 2)).toEqual({ had: 0, lastClass: '', rows: [] });
    // Classes that are long over: the new ones are still today or later.
    expect(nextClasses(ws(), ws().dates, '2099-03-01', [], 1).rows).toEqual(['2099-03-03']);
  });
});

describe('Do dancers need to book first?', () => {
  const openPrice = async (w = ws()) => { wrap(<EditorV2 ws={w} />, { coursePrice: true }); await page('Price and joining'); };
  it('just turn up saves the rule only', async () => {
    await openPrice(ws({}, WEEKS.map((d, i) => date(`o${i}`, d, { going: 7 }))));
    expect(screen.queryByTestId('cb-dirty')).toBeNull();
    fireEvent.click(radio('No, just turn up'));
    expect(screen.getByText('7 people have already booked. They keep their place.')).toBeTruthy();
    fireEvent.click(screen.getByTestId('cb-save'));
    fireEvent.click(screen.getByTestId('cb-save'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(h.rpc.mock.calls).toEqual([['set_series_signup_rule_v1', { p_series_id: 's1', p_rule: 'drop_in' }]]);
    expect(h.send).not.toHaveBeenCalled();
  });
  it('the price is in and the rule is refused: says which, keeps what was typed, and tries only the rule again', async () => {
    h.rpc.mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'permission_denied: caller does not own series s1' } });
    await openPrice();
    fireEvent.change(screen.getByLabelText('Whole course'), { target: { value: '64' } });
    fireEvent.click(radio('No, just turn up'));
    fireEvent.click(screen.getByTestId('cb-save'));
    expect((await screen.findByTestId('cb-problem')).textContent).toBe('The price is saved. The booking choice is not. Only an owner or a manager can change this. What you typed is still here.');
    expect((screen.getByLabelText('Whole course') as HTMLInputElement).value).toBe('64');
    expect(radio('No, just turn up').checked).toBe(true);
    fireEvent.click(screen.getByTestId('cb-save'));
    await waitFor(() => expect(h.rpc).toHaveBeenCalledTimes(2));
    expect(h.send).toHaveBeenCalledTimes(1);
  });
  it('the price fails: the rule is not sent. No signal on the rule alone: try again', async () => {
    h.send.mockRejectedValueOnce(noSignal());
    await openPrice();
    fireEvent.change(screen.getByLabelText('Whole course'), { target: { value: '64' } });
    fireEvent.click(radio('No, just turn up'));
    fireEvent.click(screen.getByTestId('cb-save'));
    expect((await screen.findByTestId('cb-problem')).textContent).toMatch(/^Not saved\./);
    expect(h.rpc).not.toHaveBeenCalled();
    cleanup(); localStorage.clear();
    h.rpc.mockRejectedValueOnce(noSignal());
    await openPrice(ws({ signup_rule: 'drop_in' }));
    fireEvent.click(radio('Yes, book first'));
    expect(screen.getByLabelText('Yes, at any class')).toBeTruthy();
    fireEvent.click(screen.getByTestId('cb-save'));
    expect((await screen.findByTestId('cb-problem')).textContent).toContain('Check your connection and try again.');
  });
  it('someone who may not change it sees the page without the question', async () => {
    h.role = 'contributor';
    await openPrice();
    expect(screen.queryByText('Do dancers need to book first?')).toBeNull();
  });
});

describe('Which dates?', () => {
  const PASS = { id: '22222222-2222-4222-8222-222222222222', name: 'Entry', price: 10 };
  const weekly = ws({ format: 'recurring', passes: [PASS] }, WEEKS.map((d, i) => date(`o${i}`, d, { going: i ? 3 : 0 })));
  const step = (part: string, command: WriteStep['command'], over: Partial<WriteStep> = {}): WriteStep => ({ part, target: 'occurrence', id: 'o1', version: 1, command, order: 1, ...over });
  const price = step('Price', { kind: 'occurrence.set_override', payload: { passes: [{ ...PASS, price: 12 }] } });
  const venue = step('Venue', { kind: 'occurrence.set_override', payload: { venue_id: 'v2', city_id: 'c2' } });
  const cls = (start: string, over: object = {}) => ({ series_item_id: 'i1', type: 'class', title: '', start_time: start, end_time: '23:00:00', level_keys: [], ...over });
  const time = step('Classes', null, { target: 'programme', payload: [cls('20:30', { end_time: '23:30', removed: false, ends_next_day: false })] });
  const save = vi.fn();
  const answers: unknown[] = [];
  function Harness({ s, before = [], w = weekly, enabled = true, at = 1 }: { s: WriteStep; before?: unknown[]; w?: EventWorkspace; enabled?: boolean; at?: number }) {
    const which = useWhichDates({ ws: w, date: w.dates[at], coming: w.dates, enabled, save, parts: { price: 'Price', venue: 'Venue' } });
    return <><button type="button" onClick={() => { void Promise.resolve(which.onSave([s], before as never, 'label')).then((r) => answers.push(r)); }}>change</button>{which.node}</>;
  }
  const ask = async (s: WriteStep, before: unknown[] = []) => { wrap(<Harness s={s} before={before} />); fireEvent.click(screen.getByText('change')); return page('Which dates?'); };
  const onwards = () => fireEvent.click(radio('Tue 13 Jan and every date after it'));
  const tapSave = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  beforeEach(() => { save.mockReset().mockResolvedValue({ ok: true, error: null }); answers.length = 0; });

  it('only this date is today\u2019s save, unchanged', async () => {
    const sheet = await ask(price, [{ passes: null }]);
    expect(sheet.textContent).toContain('Price: \u00a310 to \u00a312');
    tapSave();
    await waitFor(() => expect(answers).toEqual([{ ok: true, error: null }]));
    expect(save.mock.calls).toEqual([[[price], [{ passes: null }], 'label']]);
    expect(h.dry).not.toHaveBeenCalled();
  });
  it('from this date on: the dates that keep their own are shown first, then one command, once', async () => {
    h.dry.mockResolvedValue({ ok: true, data: { kept_dates: [{ occurrence_id: 'o3', occurrence_date: '2099-01-27' }] } });
    await ask(price, [{ passes: null }]);
    onwards();
    expect(await screen.findByText('1 later date has a different price (Tue 27 Jan).')).toBeTruthy();
    tapSave();
    fireEvent.click(screen.getByRole('button', { name: /Sav/ }));
    await waitFor(() => expect(answers).toHaveLength(1));
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0][0]).toMatchObject({ target: 'series', id: 's1', version: 3, command: { kind: 'series.set_price_forward', payload: { from_date: '2099-01-13', passes: [{ price: 12 }] } } });
    expect(save.mock.calls[0][0][0].command.payload).not.toHaveProperty('dry_run');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('a time change goes to the class of the event; a venue change to every date', async () => {
    const sheet = await ask(time, [{ payload: [cls('20:00:00')] }]);
    expect(sheet.textContent).toContain('Time: 8pm to 11pm to 8.30pm to 11.30pm');
    expect(sheet.textContent).toContain('3 people have a place.');
    onwards();
    await waitFor(() => expect(h.dry).toHaveBeenCalledTimes(1));
    await act(async () => { tapSave(); });
    expect(save.mock.calls[0][0][0].command).toEqual({ kind: 'series.set_session_forward', payload: { item_id: 'i1', from_date: '2099-01-13', patch: { start_time: '20:30', end_time: '23:30', ends_next_day: false } } });
    cleanup(); save.mockClear();
    expect((await ask(venue, [{ venue_id: null }])).textContent).toContain('Venue: Bar Salsa to The Dance Loft');
    onwards();
    await waitFor(() => expect(h.dry).toHaveBeenCalledTimes(2));
    await act(async () => { tapSave(); });
    expect(save.mock.calls[0][0]).toHaveLength(1);
    expect(save.mock.calls[0][0][0].command).toEqual({ kind: 'series.apply_forward_from', payload: { from_date: '2099-01-13', changes: { venue_id: 'v2', city_id: 'c2' } } });
  });
  it('a date with its own venue is set in the same call, and is never listed as keeping it', async () => {
    h.dry.mockResolvedValue({ ok: true, data: { kept_dates: [{ occurrence_id: 'o1', occurrence_date: '2099-01-13' }] } });
    await ask(venue, [{ venue_id: 'v3' }]);
    onwards();
    await waitFor(() => expect(h.dry).toHaveBeenCalled());
    await act(async () => { tapSave(); });
    expect(screen.queryByText(/different venue/)).toBeNull();
    expect(save.mock.calls[0][0].map((x: WriteStep) => [x.target, x.together])).toEqual([['occurrence', true], ['series', true]]);
  });
  it('no signal keeps the sheet and the choice; a refusal is said plainly', async () => {
    save.mockResolvedValueOnce({ ok: false, error: 'x', raw: { text: 'Failed to fetch', network: true } }).mockResolvedValueOnce({ ok: false, error: 'x', raw: { text: 'invalid_payload: past_date: from_date', network: false } });
    await ask(price, [{ passes: null }]);
    onwards();
    await waitFor(() => expect(h.dry).toHaveBeenCalled());
    await act(async () => { tapSave(); });
    expect(screen.getByRole('alert').textContent).toBe('Not saved. Your change is still here. Check your signal and try again.');
    await act(async () => { tapSave(); });
    expect(screen.getByRole('alert').textContent).toBe('That date has passed.');
    await act(async () => { tapSave(); });
    expect(answers).toEqual([{ ok: true, error: null }]);
  });
  it('the check has no signal: nothing is saved blind', async () => {
    h.dry.mockRejectedValue(noSignal());
    await ask(price, [{ passes: null }]);
    onwards();
    expect((await screen.findByRole('alert')).textContent).toMatch(/^Not saved\. Your change is still here/);
    await act(async () => { tapSave(); });
    expect(save).not.toHaveBeenCalled();
  });
  it('Cancel sends nothing and leaves the sheet under it as it was', async () => {
    await ask(price, [{ passes: null }]);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(answers).toEqual([{ ok: false, error: '', busy: true }]));
    expect(save).not.toHaveBeenCalled();
  });
  it('is not asked on the last date, by someone who may not, or for a course with one price', async () => {
    for (const el of [<Harness s={{ ...price, id: 'o3' }} at={3} />, <Harness s={price} enabled={false} />, <Harness s={price} w={ws({ passes: [COURSE] })} />]) {
      save.mockClear();
      wrap(el);
      await act(async () => { fireEvent.click(screen.getByText('change')); });
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(save).toHaveBeenCalledTimes(1);
      cleanup();
    }
  });
  it('any other change of one date is not asked about', () => {
    const of = (s: WriteStep, before: unknown[]) => changeOf(weekly, weekly.dates[1], [s], before, { price: 'Price', venue: 'Venue' }, () => 'x');
    expect(of(step('About', { kind: 'occurrence.set_override', payload: { venue_id: null, passes: null } }), [{}])).toBeNull();
    expect(of({ ...time, payload: [cls('20:30', { title: 'New' })] }, [{ payload: [cls('20:00:00')] }])).toBeNull();
    expect(of({ ...time, payload: [cls('20:00'), cls('21:00', { series_item_id: undefined, added_session_id: 'a' })] }, [{ payload: [cls('20:00:00')] }])).toBeNull();
    expect(of(price, [{ passes: [{ ...PASS, price: 12 }] }])).toBeNull();
    expect(bookedOn([])).toBe(0);
  });
});
