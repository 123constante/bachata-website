// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
import type { WorkspaceDate } from '../../../shared/seriesModel';

const h = vi.hoisted(() => ({
  detail: {} as Record<string, Record<string, unknown>>, sessions: {} as Record<string, unknown[]>, people: {} as Record<string, unknown[]>,
  prices: {} as Record<string, unknown>, setPrices: vi.fn(), hold: false, keepVenue: false, venueError: null as string | null, readError: null as unknown,
}));
vi.mock('../VenueChange', async (orig) => ({
  ...(await orig<object>()), useHiddenFlyer: () => null,
  useVenueChange: () => ({ ask: async () => (h.keepVenue ? { go: false, error: h.venueError, kept: true } : { go: true, move: [] }), offerFlyer: vi.fn(), node: null }),
}));
vi.mock('../../../dates/venueOverride', () => ({ venueOverridePatch: async (id: string | null) => ({ venue_id: id, city_id: id ? 'c9' : null }) }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({ ...(await orig<object>()), fetchNightPrices: async (id: string) => { if (h.readError) throw h.readError; return h.prices[id] ?? { ok: false, reason: 'not_allowed', nightOpen: false, tickets: [] }; } }));
vi.mock('../../../tickets/ticketsBatch', async (orig) => ({ ...(await orig<object>()), setNightPrices: h.setPrices }));
const none = { version: 3, cancelled: false, venueOverride: null, descriptionOverride: null, coverImageOverride: null, ticketUrlOverride: null, titleOverride: null, galleryOverride: null, passesOverride: null, venueId: 'v1', noDoor: false };
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...(await orig<object>()),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  fetchDateDetail: (id: string) => (h.hold ? new Promise(() => undefined) : Promise.resolve({ ...none, date: id === 'a' ? '2026-12-11' : '2026-12-18', ...h.detail[id] })),
  fetchOccurrenceProgramme: async (id: string) => ({ occurrenceId: id, seriesId: 's1', occurrenceDate: '', version: 3, editable: true, notEditableReason: null, sessions: h.sessions[id] ?? [usual], sessionPeople: h.people[id] ?? [] }),
}));
vi.mock('../ClassInvites', async (orig) => ({ ...(await orig<object>()), fetchUnclaimedTeachers: async () => [], listClassInvites: async () => [] }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Demo Hall' }, { id: 'v9', name: 'The Demo Loft' }] }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<object>()), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'organiserMatchEventPage' ? true : t[k as string]) }) };
});
import { NightBody } from '../NightBody';
import { RemoveExtraProvider, removeExtraFor } from '../RemoveExtra';
import { rowsLike } from '../copyDate';
import { buildPayload, toDraft, type WireSession } from '../../../shared/programmeModel';

const usual = { series_item_id: 'i1', type: 'class', title: 'Beginners', start_time: '20:00:00', end_time: '21:00:00', level_keys: ['beginner'], removed: false, ends_next_day: false };
const extra = { added_session_id: 'x1', type: 'party', title: 'Extra party', start_time: '22:00:00', end_time: '23:00:00', level_keys: [], removed: false, ends_next_day: false };
const PROGRAM = [{ day: { id: 'd1' }, sections: [{ section: { id: 's1', kind: 'class' }, items: [{ item: { id: 'i1', type: 'class', title: 'Beginners', start_time: '20:00', end_time: '21:00', level_keys: ['beginner'] }, people: [] }] }] }];
const row = (o: Partial<WorkspaceDate> = {}) => ({ id: 'a', occurrence_date: '2026-12-11', lifecycle_status: 'scheduled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 3, tickets_sold: 0, going: 0, guest_list: 0, ...o }) as WorkspaceDate;
const other = row({ id: 'b', occurrence_date: '2026-12-18' });
const ws = (format = 'recurring', status = 'live') => ({ series: { id: 's1', version: 7, format, name: 'Fridays', lifecycle_status: status, default_venue_id: 'v1', payment_methods: null }, program: PROGRAM, dates: [row(), other] }) as unknown as EventWorkspace;

type Reply = { ok: boolean; error: string | null; landed?: number; raw?: { text: string; network: boolean } };
const OK: Reply = { ok: true, error: null };
const OFFLINE: Reply = { ok: false, error: 'offline words', raw: { text: 'Failed to fetch', network: true } };
const NOT_SENT = 'Not saved. Your choices are still here.';
const mount = (date = row(), replies: Reply[] = [], w = ws(), byHand = false) => {
  const onSave = vi.fn(async (..._a: unknown[]) => replies.shift() ?? OK);
  const cancel = vi.fn(async () => OK); const back = vi.fn(async () => OK);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = (d: WorkspaceDate) => (
    <QueryClientProvider client={qc}><MemoryRouter>
      <RemoveExtraProvider value={byHand ? removeExtraFor('s1', 'live', { ...d, added_by_hand: true, removable: true }, '2026-12-01', onSave as never) : null}>
        <NightBody ws={w} date={d} onSave={onSave as never} onBack={vi.fn()} onCancelNight={cancel} onBringBack={back} />
      </RemoveExtraProvider>
    </MemoryRouter></QueryClientProvider>);
  const r = render(tree(date));
  return { onSave, cancel, back, again: (d: WorkspaceDate) => r.rerender(tree(d)) };
};
const stepsOf = (m: { onSave: { mock: { calls: unknown[][] } } }, n = 0) => m.onSave.mock.calls[n][0] as { target: string; version: number; command: { kind: string; payload: Record<string, unknown> } | null; payload?: Record<string, unknown>[] }[];
const tap = async (id: string) => { const b = await screen.findByTestId(id); await waitFor(() => expect((b as HTMLButtonElement).disabled).toBe(false)); fireEvent.click(b); };
beforeEach(() => { h.setPrices.mockImplementation(async (_id: string, p: { id: string }[]) => p.map((x) => ({ id: x.id, ok: true, saved: true, lost: false, reason: null, error: null }))); });
afterEach(() => { cleanup(); vi.clearAllMocks(); Object.assign(h, { detail: {}, sessions: {}, people: {}, prices: {}, hold: false, keepVenue: false, venueError: null, readError: null }); });

describe('what the card says', () => {
  it.each([
    ['nobody', row(), 'Nobody booked yet'],
    ['all three', row({ tickets_sold: 1, going: 7, guest_list: 3 }), '1 ticket sold \u00b7 7 going \u00b7 3 on the guest list'],
  ])('booked numbers: %s', async (_n, d, text) => { mount(d); expect((await screen.findByTestId('dc-numbers')).textContent).toBe(text); });
  it('numbers the server did not send are not claimed to be nobody', async () => {
    mount(row({ tickets_sold: undefined, going: undefined, guest_list: undefined }));
    await screen.findByTestId('dc-card');
    expect(screen.queryByTestId('dc-numbers')).toBeNull();
  });
  it('not loaded: the loading line, and Move and Copy are off', async () => {
    h.hold = true; mount();
    expect((await screen.findByTestId('dc-line')).textContent).toContain('Loading this date');
    expect((screen.getByTestId('dc-move') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('dc-copy') as HTMLButtonElement).disabled).toBe(true);
  });
  it.each([['one_off', false], ['festival', false], ['course', true], ['recurring', true]])('%s: card %s', async (format, shown) => {
    mount(row(), [], ws(format)); await screen.findByTestId('night-body');
    expect(!!screen.queryByTestId('dc-card')).toBe(shown);
  });
  it.each([['cancelled', row({ lifecycle_status: 'cancelled' }), 'live'], ['past', row({ occurrence_date: '2026-11-20' }), 'live'], ['ended event', row(), 'ended']])('%s: no Move, Copy or Back to usual', async (_n, d, status) => {
    mount({ ...d, override_keys: ['venue_id'] }, [], ws('recurring', status)); await screen.findByTestId('dc-card');
    for (const id of ['dc-move', 'dc-copy', 'dc-back']) expect(screen.queryByTestId(id)).toBeNull();
  });
});

describe('the page\u2019s own Cancel, put back and Remove sit in the card, once each', () => {
  it.each([['Cancel', row(), false, 'cancel-open'], ['put back', row({ lifecycle_status: 'cancelled' }), false, 'bring-open'], ['Remove', row(), true, 'remove-extra-open']])('%s', async (_n, d, byHand, id) => {
    const m = mount(d, [], ws(), byHand);
    expect((await screen.findAllByTestId(id)).length).toBe(1);
    const b = within(screen.getByTestId('dc-card')).getByTestId(id);
    fireEvent.click(b);
    if (id === 'bring-open') await waitFor(() => expect(m.back).toHaveBeenCalledTimes(1));
    else expect(await screen.findByRole('dialog')).toBeTruthy();
  });
});

describe('Move', () => {
  const pick = async (day = '2026-12-12') => { await tap('dc-move'); fireEvent.change(screen.getByTestId('md-day'), { target: { value: day } }); fireEvent.click(screen.getByTestId('md-go')); };
  it('nobody booked: one move, without acknowledge, and the sheet closes', async () => {
    const m = mount(); await pick();
    await waitFor(() => expect(m.onSave).toHaveBeenCalledTimes(1));
    expect(stepsOf(m)[0]).toMatchObject({ target: 'occurrence', id: 'a', version: 3, command: { kind: 'occurrence.move_date', payload: { to_date: '2026-12-12' } } });
    expect(stepsOf(m)[0].command?.payload).not.toHaveProperty('acknowledge_people');
    await waitFor(() => expect(screen.queryByTestId('md-sheet')).toBeNull());
  });
  it('people booked: the count and the email line come first, and only the second tap sends, with acknowledge', async () => {
    const m = mount(row({ tickets_sold: 2, going: 1 })); await pick();
    expect((await screen.findByTestId('md-people-title')).textContent).toBe('3 people are on this date');
    expect(screen.getByTestId('md-people-tell').textContent).toContain('get an email about the new day');
    expect(m.onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('md-anyway'));
    await waitFor(() => expect(m.onSave).toHaveBeenCalledTimes(1));
    expect(stepsOf(m)[0].command?.payload).toEqual({ to_date: '2026-12-12', acknowledge_people: true });
  });
  it('the server finds people the page did not know of: the same question, with its numbers', async () => {
    mount(row(), [{ ok: false, error: 'Some people are on this date. Open the date and confirm the move to go ahead.', raw: { text: 'date_has_people: 3 guest-list, 4 going, 2 tickets on 2026-12-11', network: false } }]);
    await pick();
    expect((await screen.findByTestId('md-people-title')).textContent).toBe('9 people are on this date');
  });
  it.each([['no signal', OFFLINE, NOT_SENT], ['a refusal', { ok: false, error: 'Plain refusal.' }, 'Plain refusal.']])('%s: the words show and the day stays', async (_n, reply, words) => {
    mount(row(), [reply as Reply]); await pick();
    expect((await screen.findByTestId('md-error')).textContent).toBe(words);
    expect((screen.getByTestId('md-day') as HTMLInputElement).value).toBe('2026-12-12');
  });
});

describe('Back to usual', () => {
  const both = row({ override_keys: ['venue_id', 'city_id'], session_overrides_count: 1 });
  beforeEach(() => { h.detail.a = { venueOverride: 'v9', venueId: 'v9' }; h.sessions.a = [{ ...usual, start_time: '21:00:00', end_time: '22:00:00' }]; });
  const lines = () => screen.queryAllByTestId('dc-change').map((l) => l.querySelector('span')?.textContent);
  const VENUE = 'Venue: The Demo Loft was Demo Hall'; const TIMES = 'Times: 21:00-22:00 was 20:00-21:00';
  it('each line sends its own reset, and goes only when its save is in', async () => {
    const m = mount(both, [OFFLINE, OK, OK]);
    await waitFor(() => expect(lines()).toEqual([VENUE, TIMES]));
    const press = async (i: number) => { await waitFor(() => expect((screen.getAllByTestId('dc-back')[i] as HTMLButtonElement).disabled).toBe(false)); fireEvent.click(screen.getAllByTestId('dc-back')[i]); };
    await press(0);
    expect((await screen.findByTestId('nb-problem')).textContent).toBe(NOT_SENT);
    expect(lines()).toEqual([VENUE, TIMES]);
    await press(0);
    await waitFor(() => expect(m.onSave).toHaveBeenCalledTimes(2));
    expect(stepsOf(m, 1)).toMatchObject([{ version: 3, command: { kind: 'occurrence.set_override', payload: { venue_id: null, city_id: null } } }]);
    h.detail.a = {}; m.again({ ...both, override_keys: [], version: 4 });
    await waitFor(() => expect(lines()).toEqual([TIMES]));
    await press(0);
    await waitFor(() => expect(m.onSave).toHaveBeenCalledTimes(3));
    expect(stepsOf(m, 2)).toMatchObject([{ version: 4, command: { kind: 'occurrence.set_time', payload: { reset: true } } }]);
    h.sessions.a = [usual]; m.again(row({ version: 5 }));
    await waitFor(() => expect(lines()).toEqual([]));
  });
  it('there is no Put all back button, and a kept venue sends nothing', async () => {
    h.keepVenue = true; const m = mount(both);
    await waitFor(() => expect(lines().length).toBe(2));
    expect(screen.queryByText(/put all back/i)).toBeNull();
    await waitFor(() => expect((screen.getAllByTestId('dc-back')[0] as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getAllByTestId('dc-back')[0]);
    await new Promise((r) => { setTimeout(r, 20); });
    expect(m.onSave).not.toHaveBeenCalled();
  });
  it('a venue check that failed says so', async () => {
    Object.assign(h, { keepVenue: true, venueError: 'Could not check who is coming.' }); mount(both);
    await waitFor(() => expect((screen.getAllByTestId('dc-back')[0] as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getAllByTestId('dc-back')[0]);
    expect((await screen.findByTestId('nb-problem')).textContent).toBe('Could not check who is coming.');
  });
  it('price and ticket link are two lines, and each takes only its own off', async () => {
    h.detail.a = { ticketUrlOverride: 'https://t.example', passesOverride: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Entry', price: 12 }] }; h.sessions = {};
    const m = mount(row({ override_keys: ['passes', 'ticket_url'] }));
    await waitFor(() => expect(lines()).toEqual(['Price: \u00a312 was not set', 'Ticket link: its own was the usual one']));
    await waitFor(() => expect((screen.getAllByTestId('dc-back')[0] as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getAllByTestId('dc-back')[0]);
    await waitFor(() => expect(m.onSave).toHaveBeenCalledTimes(1));
    expect(stepsOf(m)[0].command?.payload).toEqual({ passes: null });
  });
});

describe('Copy from a date', () => {
  const passes = [{ id: '11111111-1111-4111-8111-111111111111', name: 'Entry', price: 12 }];
  const price = (nightPence: number | null, canChange = true) => ({ ok: true, reason: null, nightOpen: true, tickets: [{ ticketTypeId: 't1', name: 'Entry', usualPence: 1000, nightPence, canChange }] });
  beforeEach(() => {
    h.detail.b = { venueOverride: 'v9', descriptionOverride: 'Special', coverImageOverride: 'f.jpg', ticketUrlOverride: 'https://t.example', passesOverride: passes };
    h.sessions.b = [{ ...usual, title: 'Improvers', start_time: '19:00:00', end_time: '20:00:00' }, extra];
    h.people.b = [{ series_item_id: 'i1', people: [{ profile_id: 'ana', display_name: 'Ana', role: 'teaching' }] }];
    h.prices = { a: price(null), b: price(1500) };
  });
  const choose = async () => { await tap('dc-copy'); await tap('dc-from'); };
  const copy = async () => { await choose(); await tap('dc-copy-go'); };
  const nothingSent = (m: { onSave: unknown }) => { expect(m.onSave).not.toHaveBeenCalled(); expect(h.setPrices).not.toHaveBeenCalled(); };
  const words = () => screen.getAllByTestId('dc-words').flatMap((u) => [...u.querySelectorAll('li')].map((l) => l.textContent));
  it('picking a date only reads: it lists what will change and sends nothing; Back returns to the dates', async () => {
    const m = mount(); await choose(); await screen.findByTestId('dc-copy-go');
    expect(words()).toEqual(['Ticket prices', 'Venue', 'Price', 'Flyer', 'Description', 'Ticket link', 'Classes and times']);
    nothingSent(m);
    fireEvent.click(screen.getByTestId('dc-copy-back'));
    expect(screen.getByTestId('dc-from')).toBeTruthy(); expect(screen.queryByTestId('dc-copy-go')).toBeNull();
    nothingSent(m);
  });
  it('the other date changed since: the new list is shown and nothing is sent until it is confirmed', async () => {
    const m = mount(); await choose(); await screen.findByTestId('dc-copy-go');
    h.detail.b = { descriptionOverride: 'Special' }; h.prices = {};
    await tap('dc-copy-go');
    expect((await screen.findByTestId('dc-copy-problem')).textContent).toContain('different now');
    expect(words()).toEqual(['Description', 'Classes and times']);
    nothingSent(m);
    await tap('dc-copy-go');
    await waitFor(() => expect(m.onSave).toHaveBeenCalledTimes(1));
    expect(stepsOf(m)[0].command?.payload).toEqual({ description: 'Special' });
  });
  it('the dates became the same meanwhile: says so, with no copy button', async () => {
    const m = mount(); await choose(); await screen.findByTestId('dc-copy-go');
    Object.assign(h, { detail: {}, sessions: {}, people: {}, prices: {} });
    await tap('dc-copy-go');
    expect((await screen.findByTestId('dc-copy-problem')).textContent).toContain('already the same');
    expect(screen.queryByTestId('dc-copy-go')).toBeNull(); nothingSent(m);
  });
  it('sends every field the sheet promises', async () => {
    const m = mount(); await copy();
    await waitFor(() => expect(m.onSave).toHaveBeenCalledTimes(1));
    const [facts, classes] = stepsOf(m);
    expect(facts).toMatchObject({ target: 'occurrence', version: 3, command: { kind: 'occurrence.set_override' } });
    expect(facts.command?.payload).toEqual({ venue_id: 'v9', city_id: 'c9', description: 'Special', cover_image_url: 'f.jpg', ticket_url: 'https://t.example', passes });
    expect(classes).toMatchObject({ target: 'programme', payload: [
      { series_item_id: 'i1', title: 'Improvers', start_time: '19:00', end_time: '20:00', people_add: [{ profile_id: 'ana', role: 'teaching' }] },
      { new: true, type: 'party', title: 'Extra party', start_time: '22:00', end_time: '23:00' }] });
    expect(h.setPrices).toHaveBeenCalledWith('a', [{ id: 't1', pence: 1500 }]);
    expect((await screen.findByTestId('dc-note')).textContent).toBe('Copied from Fri 18 Dec: ticket prices, venue, price, flyer, description, ticket link, classes and times.');
    expect(screen.queryByTestId('dc-from')).toBeNull();
  });
  it('a part-done copy says what was and was not copied, and the sheet stays', async () => {
    mount(row(), [{ ...OFFLINE, landed: 1 }]); await copy();
    expect((await screen.findByTestId('dc-copy-problem')).textContent).toBe(`Copied: ticket prices, venue, price, flyer, description, ticket link. Not copied: classes and times. ${NOT_SENT}`);
    expect(screen.getByTestId('dc-copy-go')).toBeTruthy();
  });
  it('a refusal before anything landed shows the plain words only', async () => {
    h.prices = {}; mount(row(), [{ ok: false, error: 'Plain refusal.', landed: 0 }]); await copy();
    expect((await screen.findByTestId('dc-copy-problem')).textContent).toBe('Plain refusal.');
  });
  it('ticket prices this person cannot change: nothing at all is sent', async () => {
    h.prices.a = price(null, false); const m = mount(); await choose();
    expect((await screen.findByTestId('dc-copy-problem')).textContent).toContain('Only the owner');
    expect(m.onSave).not.toHaveBeenCalled(); expect(h.setPrices).not.toHaveBeenCalled();
  });
  it('a date with nothing of its own: this date goes back to usual, the venue too', async () => {
    h.detail = { a: h.detail.b }; h.sessions = {}; h.people = {}; h.prices = {};
    const m = mount(); await copy();
    await waitFor(() => expect(m.onSave).toHaveBeenCalledTimes(1));
    expect(stepsOf(m).length).toBe(1);
    expect(stepsOf(m)[0].command?.payload).toEqual({ venue_id: null, city_id: null, description: null, cover_image_url: null, ticket_url: null, passes: null });
  });
  it('a venue that is not in the list stops the copy before anything is sent (its city would be lost)', async () => {
    h.detail.b = { venueOverride: 'gone' }; const m = mount(); await choose();
    expect((await screen.findByTestId('dc-copy-problem')).textContent).toContain('Could not read the venue');
    expect(m.onSave).not.toHaveBeenCalled(); expect(h.setPrices).not.toHaveBeenCalled();
  });
  it('two dates that are already the same send nothing', async () => {
    h.detail = {}; h.sessions = {}; h.people = {}; h.prices = {};
    const m = mount(); await choose();
    expect((await screen.findByTestId('dc-copy-problem')).textContent).toContain('already the same');
    expect(screen.queryByTestId('dc-copy-go')).toBeNull();
    expect(m.onSave).not.toHaveBeenCalled();
  });
  it.each([['no signal', new TypeError('Failed to fetch'), NOT_SENT], ['signed out', { message: 'permission_denied: authentication_required', code: 'P0001' }, /sign in/i]])('%s while reading the two dates: the words show, nothing is sent', async (_n, e, words) => {
    h.readError = e; const m = mount(); await choose();
    expect((await screen.findByTestId('dc-copy-problem')).textContent).toMatch(words);
    expect(m.onSave).not.toHaveBeenCalled(); expect(h.setPrices).not.toHaveBeenCalled();
  });
  it('a second tap while it sends does nothing', async () => {
    const m = mount(); await choose();
    const b = await screen.findByTestId('dc-copy-go'); await waitFor(() => expect((b as HTMLButtonElement).disabled).toBe(false)); fireEvent.click(b); fireEvent.click(b);
    await screen.findByTestId('dc-note');
    expect(m.onSave).toHaveBeenCalledTimes(1);
  });
});

describe('rowsLike', () => {
  const d = (s: unknown[]) => toDraft(s as WireSession[]);
  it('copying twice adds a date-only class once, and one the other date lacks comes off', () => {
    const again = rowsLike(d([usual, extra]), d([usual, { ...extra, added_session_id: 'x2' }]));
    expect(buildPayload(again)).toEqual(buildPayload(d([usual, { ...extra, added_session_id: 'x2' }])));
    expect(buildPayload(rowsLike(d([usual]), d([usual, extra])))[1]).toMatchObject({ added_session_id: 'x1', removed: true });
  });
  it('one person is never both taken off and added: another role here is kept, someone taken off is not doubled', () => {
    const who = (role: string) => [{ series_item_id: 'i1', people: [{ profile_id: 'ana', display_name: 'Ana', role }] }] as WireSession[];
    const to = toDraft([usual] as WireSession[], who('djing'));
    expect(rowsLike(toDraft([usual] as WireSession[], who('teaching')), to)[0].people).toEqual([expect.objectContaining({ id: 'ana', role: 'djing', origin: 'stored', removed: false })]);
    const off = to.map((r) => ({ ...r, people: r.people?.map((p) => ({ ...p, removed: true })) }));
    expect(rowsLike(toDraft([usual] as WireSession[], who('djing')), off)[0].people?.length).toBe(1);
  });
  it('a class skipped there is skipped here, and one that runs there comes back here', () => {
    expect(rowsLike(d([{ ...usual, removed: true }]), d([usual]))[0].removed).toBe(true);
    expect(rowsLike(d([usual]), d([{ ...usual, removed: true }]))[0].removed).toBe(false);
  });
});
