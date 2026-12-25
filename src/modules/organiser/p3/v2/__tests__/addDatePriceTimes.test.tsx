// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const net = vi.hoisted(() => ({ rpc: vi.fn(), pend: [] as (() => void)[], money: true }));
vi.mock('../../tickets/data', () => ({ useStripe: () => ({ state: net.money ? 'connected' : 'started' }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => net.rpc(...a), from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }) } }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Studio' }], isLoading: false }), venueName: (v: { id: string; name: string }[] | undefined, id: string | null) => v?.find((x) => x.id === id)?.name ?? null }));
vi.mock('../../../dates/venueOverride', () => ({ venueOverridePatch: (id: string | null) => new Promise((r) => { net.pend.push(() => r({ venue_id: id, city_id: 'c1' })); }) }));
vi.mock('../WhereSheet', () => ({
  savedLabel: () => '', venueListFor: () => undefined,
}));
// the venue sheet of this form is the "Find it by" search
vi.mock('../VenueFind', () => ({
  VenueFind: (p: { onSave: (id: string) => void }) => <button data-testid="sh-venue-pick" onClick={() => p.onSave('v2')}>pick</button>,
}));
vi.mock('../AboutSheet', () => ({ AboutSheet: (p: { onSave: (v: string | null) => void }) => <button data-testid="sh-about-empty" onClick={() => p.onSave('')}>empty</button> }));
vi.mock('../FlyerSheet', () => ({ FlyerSheet: () => null }));
const ses = vi.hoisted(() => ({ count: [] as number[] }));
vi.mock('../SessionSheetV2', () => ({
  SessionSheetV2: (p: { row: { key: string; start: string; end: string; title: string; people?: unknown[] }; count: number; onDone: (r: unknown) => void; onRemove: (r: unknown) => void; onClose: () => void }) => {
    ses.count.push(p.count);
    return (
      <div><button data-testid="ses-move" onClick={() => p.onDone({ ...p.row, start: '20:00', end: p.row.end })}>move</button>
        <button data-testid="ses-same" onClick={() => p.onDone({ ...p.row })}>same</button>
        <button data-testid="ses-title" onClick={() => p.onDone({ ...p.row, title: 'Renamed' })}>title</button>
        <button data-testid="ses-dj" onClick={() => p.onDone({ ...p.row, people: [...(p.row.people ?? []), { id: 'dj9', name: 'DJ Nine', role: 'djing', origin: 'added', removed: false }] })}>dj</button>
        <button data-testid="ses-remove" disabled={p.count <= 1} onClick={() => p.onRemove(p.row)}>remove</button>
        <button data-testid="ses-x" onClick={p.onClose}>x</button></div>);
  },
}));
vi.mock('../../data/sessions', () => ({
  seriesTree: () => ({}),
  peopleOfItem: (it: { people?: { profileId: string; name: string; role: string }[] }) => (it.people ?? []).map((p) => ({ id: p.profileId, name: p.name, role: p.role, origin: 'stored', removed: false })),
}));
const extraItems = vi.hoisted(() => ({ list: [] as Record<string, unknown>[] }));
vi.mock('../../../events/programmeSeriesModel', () => ({
  allItems: () => [
    { key: 'i:ia', type: 'class', title: 'Bachata Class', start: '19:00:00', end: '21:00:00', levels: [], people: [] },
    { key: 'i:ib', type: 'party', title: 'Bachata Party', start: '21:00:00', end: '02:00:00', levels: [], people: [] },
    ...extraItems.list,
  ],
}));
import { AddDateForm } from '../AddDateForm';
import { addDaysToKey, londonTodayKey } from '@/lib/londonDate';
import { parsePence, addDateRequest, addDateProblem } from '../../../shared/addDate';
import type { EventWorkspace } from '../../../events/eventModel';
import { MemoryRouter } from 'react-router-dom';

const tomorrow = addDaysToKey(londonTodayKey(), 1);
const T1 = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const T2 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const passes = [{ id: '11111111-2222-3333-4444-555555555555', name: 'Entry', price: 10 }];
const ws = { series: { id: 's1', name: 'Fridays', format: 'weekly', lifecycle_status: 'live', version: 7, recurrence_rule: { freq: 'weekly' }, default_venue_id: 'v1', default_description: 'Words', passes, removed_dates: [] }, dates: [], organiserIds: ['o1'] } as unknown as EventWorkspace;
const ok = { data: { ok: true, occurrence_id: 'n1', new_version: 8, occurrence_version: 1, idempotent_replay: false }, error: null };
const one = [{ pricePence: 800, id: T1, name: 'Online', occurrenceId: null }];
const two = [...one, { pricePence: 1200, id: T2, name: 'VIP', occurrenceId: null }];
const mount = (types = one, money = true) => {
  net.money = money;
  const p = { onClose: vi.fn(), onAdded: vi.fn(), onOpenNight: vi.fn(), onBringBack: vi.fn(async () => ({ ok: true, error: null as string | null })), goSignIn: vi.fn() };
  const el = (key: number) => <QueryClientProvider client={new QueryClient()}><MemoryRouter><AddDateForm key={key} ws={ws} onSaleTypes={types} {...p} /></MemoryRouter></QueryClientProvider>;
  const r = render(el(0));
  return { p, remount: () => r.rerender(el(1)) };
};
const tap = (id: string) => fireEvent.click(screen.getByTestId(id));
const tapFirst = (id: string | RegExp) => fireEvent.click(screen.getAllByTestId(id)[0]);
const type = (id: string, v: string) => fireEvent.change(screen.getByTestId(id), { target: { value: v } });
const args = (i = 0) => net.rpc.mock.calls[i][1] as { p_envelope: { idempotency_key?: string; key?: string }; p_date_commands: { kind: string; payload: Record<string, unknown> }[] };
const setPrice = (door: string, online?: string) => { tap('adf-price'); type('adp-door', door); if (online !== undefined) type(`adp-${T1}`, online); tap('adp-done'); };

const CLASS = { series_item_id: 'ia', type: 'class', removed: false, title: 'Bachata Class', start_time: '19:00', end_time: '21:00', ends_next_day: false, level_keys: [] };
const PARTY = { series_item_id: 'ib', type: 'party', removed: false, title: 'Bachata Party', start_time: '21:00', end_time: '02:00', ends_next_day: true, level_keys: [] };
const progCmd = (a: ReturnType<typeof args>) => a.p_date_commands.filter((c) => c.kind === 'occurrence.set_programme');
beforeEach(() => { extraItems.list = []; ses.count = []; net.rpc.mockReset(); net.pend = []; sessionStorage.clear(); });
afterEach(cleanup);

describe('parsePence', () => {
  it.each([['8', 800], ['8.5', 850], ['8.50', 850], ['0.07', 7], ['19.99', 1999], ['10000', 1000000], ['£8', 800]])('%s -> %s', (t, n) => expect(parsePence(t)).toEqual({ ok: true, pence: n }));
  it.each(['', ' ', '0', '0.00', 'abc', '8.555', '-3', '1e3', '10000.01', '8,50'])('refuses %j', (t) => expect(parsePence(t).ok).toBe(false));
});

describe('request arguments', () => {
  it.each([
    ['untouched', () => {}, []],
    ['door changed', () => setPrice('12'), [{ kind: 'occurrence.set_override', payload: { passes: [{ id: '11111111-2222-3333-4444-555555555555', name: 'Entry', price: 12 }] } }]],
    ['door back to usual value', () => setPrice('10'), []],
    ['online changed', () => setPrice('10', '9.99'), [{ kind: 'ticket.night_price', payload: { ticket_type_id: T1, price_pence: 999 } }]],
    ['online equal to usual', () => setPrice('10', '8'), []],
    ['time edit equal to usual', () => { tapFirst(/^nn-block-\d+$/); tap('ses-same'); }, []],
  ])('%s', async (_n, act, cmds) => {
    net.rpc.mockResolvedValue(ok);
    mount();
    act();
    tap('adf-main');
    await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(1));
    expect(args().p_date_commands).toEqual(cmds);
  });
  it('request builder sends at most 10 price items', () => {
    const prices = Array.from({ length: 12 }, (_, i) => ({ ticketTypeId: `t${i}`, pence: 100 + i }));
    expect(addDateRequest({ seriesId: 's', date: tomorrow, version: 1, key: 'k', prices }).p_date_commands).toHaveLength(10);
  });
  it('two paid online tickets get one labelled field each', () => {
    mount(two);
    tap('adf-price');
    expect(screen.getByLabelText('Online (£)')).toBeTruthy();
    expect(screen.getByLabelText('VIP (£)')).toBeTruthy();
  });
  it('no online field without money or without a paid ticket', () => {
    mount(one, false); tap('adf-price');
    expect(screen.queryByTestId(`adp-${T1}`)).toBeNull();
    cleanup(); mount([{ pricePence: 0, id: T1, name: 'Free', occurrenceId: null }]); tap('adf-price');
    expect(screen.queryByTestId(`adp-${T1}`)).toBeNull();
  });
});

describe('typed money', () => {
  it.each([['', 'Enter a price'], ['0', 'more than'], ['abc', 'numbers only'], ['8.555', '2 decimal']])('%j shows a message and keeps the sheet', (v, line) => {
    mount(); tap('adf-price'); type('adp-door', v); tap('adp-done');
    expect(screen.getByTestId('adp-err-door').textContent).toContain(line);
    expect((screen.getByTestId('adp-door') as HTMLInputElement).value).toBe(v);
  });
});

describe('refusals, replay, survival', () => {
  it.each(['not_owner_or_admin', 'wrong_night', 'not_night_ticket', 'night_past', 'not_paid_ticket', 'invalid_price', 'not_found', 'invalid_payload'])('%s: plain sentence, not added, values kept', async (code) => {
    net.rpc.mockResolvedValue({ data: null, error: { message: `${code}: ticket.night_price ${T1}` } });
    const { p } = mount();
    setPrice('10', '9');
    tap('adf-main');
    await waitFor(() => expect(screen.getByTestId('adf-problem').textContent).toMatch(/^Not added\./));
    expect(addDateProblem({ message: `${code}: ticket.night_price x` }, tomorrow).line).toBe(screen.getByTestId('adf-problem').textContent);
    expect(p.onAdded).not.toHaveBeenCalled();
    expect(screen.getByTestId('adf-now').textContent).toContain('£9 online');
  });
  it('a failed send then a remount keeps price and times; the key changes after a change', async () => {
    net.rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    const { remount } = mount();
    setPrice('12', '9'); tapFirst(/^nn-block-\d+$/); tap('ses-move');
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(1));
    await waitFor(() => expect((screen.getByTestId('adf-main') as HTMLButtonElement).disabled).toBe(false));
    remount();
    expect(screen.getByTestId('adf-now').textContent).toContain('£9 online');
    expect(screen.getAllByTestId(/^nn-block-\d+$/)[0].textContent).toContain('to 9pm');
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(2));
    expect(args(1).p_date_commands).toEqual(args(0).p_date_commands);
    await waitFor(() => expect((screen.getByTestId('adf-main') as HTMLButtonElement).disabled).toBe(false));
    setPrice('13');
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(3));
    expect(args(2).p_envelope).not.toEqual(args(1).p_envelope);
  });
  it('replay passes idempotent_replay on and makes no price claim of its own', async () => {
    net.rpc.mockResolvedValue({ data: { ...ok.data, idempotent_replay: true }, error: null });
    const { p } = mount();
    setPrice('10', '9'); tap('adf-main');
    await waitFor(() => expect(p.onAdded).toHaveBeenCalledWith('n1', { replay: true }));
    expect(document.body.textContent).not.toMatch(/price (was|is) set/i);
  });
  it('back to the usual price removes the changes', async () => {
    net.rpc.mockResolvedValue(ok);
    mount(); setPrice('12', '9');
    tap('adf-price'); tap('adp-back');
    expect(screen.getByTestId('adf-price').textContent).not.toContain('changed');
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalled());
    expect(args().p_date_commands).toEqual([]);
  });
});

describe('review fixes', () => {
  it('N1: an emptied description removes the override and reads unchanged', async () => {
    net.rpc.mockResolvedValue(ok);
    mount(); tap('adf-about'); tap('sh-about-empty');
    expect(screen.getByTestId('adf-about').textContent).toBe('Description');
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalled());
    expect(args().p_date_commands).toEqual([]);
  });
  it('N2: a venue save that lands after Back does not apply', async () => {
    mount(); tap('adf-venue'); tap('sh-venue-pick');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await waitFor(() => expect(screen.queryByTestId('sh-venue-pick')).toBeNull());
    net.pend.forEach((f) => f());
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId('adf-venue').textContent).not.toContain('changed');
  });
});

describe('S3c fix round 2: sessions go as one set_programme with the complete set', () => {
  const sent = async () => { tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(1)); return args(); };
  it('(a) class start moved: the party still ends 02:00', async () => {
    net.rpc.mockResolvedValue(ok); mount();
    tapFirst(/^nn-block-\d+$/); tap('ses-move');
    const a = await sent();
    expect(a.p_date_commands.map((c) => c.kind)).toEqual(['occurrence.set_programme']);
    expect(a.p_date_commands[0].payload).toEqual({ sessions: [{ ...CLASS, start_time: '20:00' }, PARTY] });
  });
  it('(b) only the party start changed: the command carries it', async () => {
    net.rpc.mockResolvedValue(ok); mount();
    fireEvent.click(screen.getAllByTestId(/^nn-block-\d+$/)[1]); tap('ses-move');
    expect(screen.getAllByTestId(/^nn-block-\d+$/)[1].textContent).toContain('changed');
    const a = await sent();
    expect(a.p_date_commands[0].payload).toEqual({ sessions: [CLASS, { ...PARTY, start_time: '20:00', ends_next_day: true }] });
  });
  it('(c) a new title shows changed and is sent', async () => {
    net.rpc.mockResolvedValue(ok); mount();
    tapFirst(/^nn-block-\d+$/); tap('ses-title');
    expect(screen.getAllByTestId(/^nn-block-\d+$/)[0].textContent).toContain('changed');
    const a = await sent();
    expect(a.p_date_commands[0].payload).toEqual({ sessions: [{ ...CLASS, title: 'Renamed' }, PARTY] });
  });
  it('(c) an added DJ shows changed and is sent as people_add', async () => {
    net.rpc.mockResolvedValue(ok); mount();
    fireEvent.click(screen.getAllByTestId(/^nn-block-\d+$/)[1]); tap('ses-dj');
    expect(screen.getAllByTestId(/^nn-block-\d+$/)[1].textContent).toContain('changed');
    const a = await sent();
    expect((a.p_date_commands[0].payload as { sessions: Record<string, unknown>[] }).sessions[1].people_add).toEqual([{ profile_id: 'dj9', role: 'djing' }]);
  });
  it('(d) untouched form sends no commands; opening and saving a block unchanged also sends none', async () => {
    net.rpc.mockResolvedValue(ok); mount();
    tapFirst(/^nn-block-\d+$/); tap('ses-same');
    expect(progCmd(await sent())).toEqual([]);
    expect(args().p_date_commands).toEqual([]);
  });
  it('(e) Back to the usual times restores everything and sends nothing', async () => {
    net.rpc.mockResolvedValue(ok); mount();
    tapFirst(/^nn-block-\d+$/); tap('ses-move');
    fireEvent.click(screen.getAllByTestId(/^nn-block-\d+$/)[1]); tap('ses-remove');
    tap('adf-times-back');
    expect(screen.getAllByTestId(/^nn-block-\d+$/)).toHaveLength(2);
    expect(screen.queryByTestId('adf-times-back')).toBeNull();
    expect((await sent()).p_date_commands).toEqual([]);
  });
  it('Remove hides that block for this date, is sent as removed, and Back to the usual times brings it back', async () => {
    net.rpc.mockResolvedValue(ok); mount();
    fireEvent.click(screen.getAllByTestId(/^nn-block-\d+$/)[1]);
    expect(ses.count.at(-1)).toBe(2);
    tap('ses-remove');
    expect(screen.getAllByTestId(/^nn-block-\d+$/)).toHaveLength(1);
    expect(screen.queryByTestId('ses-remove')).toBeNull();
    const a = await sent();
    expect(a.p_date_commands[0].payload).toEqual({ sessions: [CLASS, { ...PARTY, removed: true }] });
  });
  it('with one session left Remove is disabled', () => {
    mount();
    fireEvent.click(screen.getAllByTestId(/^nn-block-\d+$/)[1]); tap('ses-remove');
    tapFirst(/^nn-block-\d+$/);
    expect(ses.count.at(-1)).toBe(1);
    expect((screen.getByTestId('ses-remove') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('S3c fix round 2: phone Back with the time editor open', () => {
  it('closes only the editor; the form, typed changes and stored keys stay', async () => {
    const { p } = mount();
    setPrice('12'); await new Promise((r) => setTimeout(r, 30));
    tapFirst(/^nn-block-\d+$/); tap('ses-move'); await new Promise((r) => setTimeout(r, 30));
    tapFirst(/^nn-block-\d+$/);
    expect(screen.getByTestId('ses-move')).toBeTruthy();
    window.dispatchEvent(new PopStateEvent('popstate'));
    await waitFor(() => expect(screen.queryByTestId('ses-move')).toBeNull());
    expect(p.onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('adf-form')).toBeTruthy();
    expect(screen.getByTestId('adf-price').textContent).toContain('changed');
    expect(sessionStorage.getItem('addDateEx:s1')).not.toBeNull();
    expect(sessionStorage.getItem('addDate:s1')).not.toBeNull();
  });
  it('X and Done leave the history balanced (one entry for the form only)', () => {
    const base = vi.spyOn(window.history, 'back');
    const push = vi.spyOn(window.history, 'pushState');
    mount();
    const pushed = push.mock.calls.length;
    tapFirst(/^nn-block-\d+$/); tap('ses-x');
    tapFirst(/^nn-block-\d+$/); tap('ses-same');
    expect(push.mock.calls.length - pushed).toBe(2);
    expect(base.mock.calls.length).toBe(2);
  });
});

describe('S3c fix round 2: small ones', () => {
  it('price box shows door AND online when either changed', () => {
    mount(); setPrice('10', '9');
    expect(screen.getByTestId('adf-now').textContent).toContain('\u00a310 door');
    expect(screen.getByTestId('adf-now').textContent).toContain('\u00a39 online');
  });
  it('online field only for kind night', () => {
    mount([{ ...one[0], kind: 'course' } as never, { pricePence: 900, id: T2, name: 'Night', occurrenceId: null, kind: 'night' } as never]);
    tap('adf-price');
    expect(screen.queryByTestId(`adp-${T1}`)).toBeNull();
    expect(screen.getByTestId(`adp-${T2}`)).toBeTruthy();
  });
  it.each([
    ['night_cancelled: ticket.night_price x'], ['command_failed: ticket.night_price x'],
    ['invalid_payload: owner_add_date_v1 ticket.night_price payload bad'],
  ])('%s has its own plain sentence', (m) => {
    const line = addDateProblem({ message: m }, tomorrow).line;
    expect(line).toMatch(/^Not added\./);
    expect(line).not.toBe(addDateProblem({ message: 'boom' }, tomorrow).line);
  });
  it('price sheet is the mockup: own markup, Close text button, px sizes', () => {
    mount(); tap('adf-price');
    const d = screen.getByRole('dialog', { name: /price/i });
    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByTestId('adp-close').textContent).toBe('Close');
    expect(screen.getByTestId('adp-done').className).toContain('adp-done');
    expect(screen.getByLabelText('Price at the door (\u00a3)')).toBeTruthy();
    expect(screen.getByLabelText('Online ticket (\u00a3)')).toBeTruthy();
    fireEvent.click(screen.getByTestId('adp-scrim'));
    expect(screen.queryByTestId('adp-sheet')).toBeNull();
  });
});

describe('S3c fix 3: untimed sessions and refusals with no retry', () => {
  const sent = async () => { tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(1)); return args(); };
  const IC = { series_item_id: 'ic', type: 'performance', removed: false, title: '', ends_next_day: false, level_keys: [] };
  it('a session with no time is sent with null times when another session is edited', async () => {
    extraItems.list = [{ key: 'i:ic', type: 'performance', title: '', start: '', end: '', levels: [], people: [] }];
    net.rpc.mockResolvedValue(ok); mount();
    fireEvent.click(screen.getAllByTestId(/^nn-block-\d+$/)[1]); tap('ses-move');
    const a = await sent();
    const list = (a.p_date_commands[0].payload as { sessions: Record<string, unknown>[] }).sessions;
    expect(list.find((x) => x.series_item_id === 'ic')).toEqual({ ...IC, start_time: null, end_time: null });
    expect(list.find((x) => x.series_item_id === 'ib')).toMatchObject({ start_time: '20:00', end_time: '02:00' });
  });
  it('a session with only one time stored is sent as stored', async () => {
    extraItems.list = [{ key: 'i:ic', type: 'performance', title: '', start: '22:00:00', end: '', levels: [], people: [] }];
    net.rpc.mockResolvedValue(ok); mount();
    tapFirst(/^nn-block-\d+$/); tap('ses-move');
    const a = await sent();
    const list = (a.p_date_commands[0].payload as { sessions: Record<string, unknown>[] }).sessions;
    expect(list.find((x) => x.series_item_id === 'ic')).toMatchObject({ start_time: '22:00', end_time: null });
  });
  it.each([
    'invalid_payload: session 2 start_time and end_time must each be a HH:MM time or null',
    'programme_incomplete',
    'permission_denied: programme edit on an ended series',
  ])('%s: plain sentence, add, no retry', async (msg) => {
    net.rpc.mockResolvedValue({ data: null, error: { message: msg } });
    mount();
    tapFirst(/^nn-block-\d+$/); tap('ses-move');
    tap('adf-main');
    const line = 'Not added. These session changes can\u2019t be saved. Tap Back to the usual times, then Add. Your changes are kept.';
    await waitFor(() => expect(screen.getByTestId('adf-problem').textContent).toBe(line));
    expect(addDateProblem({ message: msg }, tomorrow)).toEqual({ line, action: 'add' });
  });
});
