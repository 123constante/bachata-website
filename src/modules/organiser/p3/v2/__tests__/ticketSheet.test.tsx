// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

const h = vi.hoisted(() => ({
  upsert: vi.fn(), status: vi.fn(), setStep: vi.fn(), delStep: vi.fn(), manage: vi.fn(),
  stripeState: 'connected' as string | null,
  types: { data: [] as unknown[] }, summary: { data: { ok: true, types: [] as unknown[] } as unknown },
  managed: { types: [] as unknown[] }, ws: null as unknown,
}));
vi.mock('../../../shared/runCommands', () => ({
  eventWorkspaceQueryKey: (id: string) => ['ws', id],
  useSendOnce: () => () => Promise.resolve({ ok: true, new_version: 8 }),
}));
vi.mock('../../../shared/selfServeApi', () => ({
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(),
}));
vi.mock('@/modules/organiser/shared/publicCache', () => ({ invalidatePublicEventCaches: () => undefined }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-11-22' }));
vi.mock('../../tickets/data', () => ({
  useStripe: () => ({ state: h.stripeState, query: { refetch: vi.fn() } }),
  useSeriesTypes: () => h.types,
  useSummary: () => ({ ...h.summary, refetch: vi.fn() }),
  useManagedTypes: () => ({ data: h.managed }),
  useStartOnboarding: () => ({ go: vi.fn(), busy: false, note: null, switchedOff: false }),
}));
vi.mock('../../screens/EventPage', () => ({ WorkspaceGate: ({ children }: { children: (w: unknown) => React.ReactNode }) => <>{children(h.ws)}</> }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({
  ...((await orig()) as object),
  setTicketStatus: (id: string, s: string) => h.status(id, s),
  upsertTicketType: (d: unknown) => h.upsert(d),
  setPriceStep: (c: unknown) => h.setStep(c),
  removePriceStep: (id: string) => h.delStep(id),
  fetchManagedTypes: () => h.manage(),
}));
import { TicketsV2 } from '../TicketsV2';
import { EarlyBirds, birdProblem, birdToInstant, formOfStored, instantToBird, instantToUntil, untilToInstant, wantedOf, type Bird } from '../EarlyBirds';
import { writeTicket } from '../TicketSheetV2';

const mk = (format = 'recurring') => ({
  series: { id: 's1', version: 7, format, lifecycle_status: 'live', name: 'Thursdays', default_ticket_url: null, passes: null },
  organiserIds: ['o1'], dates: [{ id: 'd1', occurrence_date: '2026-11-26', lifecycle_status: 'scheduled', version: 1 }],
}) as unknown as EventWorkspace;
const ty = (o: Record<string, unknown> = {}) => ({ id: 't1', name: 'Class and party', status: 'on_sale', pricePence: 1200, capacity: 40, occurrenceId: null, salesOpenAt: null, salesCloseAt: null, ...o });
const seed = (type: unknown, sold = 0, steps: unknown[] = [], base = 1200) => {
  h.types.data = type ? [type] : [];
  h.summary.data = { ok: true, types: type ? [{ id: 't1', ticketsSold: sold, grossPence: sold * 1200 }] : [] };
  h.managed = { types: type ? [{ id: 't1', basePricePence: base, steps }] : [] };
};
const mount = (format = 'recurring') => { h.ws = mk(format); return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TicketsV2 /></MemoryRouter></QueryClientProvider>); };
const tap = (id: string) => fireEvent.click(screen.getByTestId(id));
const q = (id: string) => screen.queryByTestId(id);
const type = (id: string, v: string) => fireEvent.change(screen.getByTestId(id), { target: { value: v } });
const toast = () => q('v2-toast')?.textContent ?? '';

beforeEach(() => {
  localStorage.clear();
  h.upsert.mockReset().mockResolvedValue({ ok: true, reason: null, id: 'new1' });
  h.status.mockReset().mockResolvedValue({ ok: true, reason: null });
  h.setStep.mockReset().mockResolvedValue({ ok: true, reason: null });
  h.delStep.mockReset().mockResolvedValue({ ok: true, reason: null });
  h.manage.mockReset().mockResolvedValue({ ok: true, types: [{ id: 't1', basePricePence: 1200, steps: [] }] });
  h.stripeState = 'connected';
  seed(ty());
});
afterEach(() => cleanup());

describe('loading gate', () => {
  it('does not show Connect while the Stripe state is still loading', () => {
    h.stripeState = null; mount();
    expect(q('tk-stripe')).toBeNull();
    expect(q('tk-loading')).toBeTruthy();
  });
  it('shows Connect once it is known not connected', () => {
    h.stripeState = 'none'; mount();
    expect(q('tk-stripe')).toBeTruthy();
  });
});

describe('taps 91 / 92 open the sheet', () => {
  it('91 ticket card opens "Ticket" filled in; 92 opens "Add a ticket" empty', () => {
    mount();
    tap('tk-ticket-t1');
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Ticket');
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('Class and party');
    expect((screen.getByTestId('t-price') as HTMLInputElement).value).toBe('12.00');
    expect(q('t-sold')?.textContent).toBe('0 sold across all dates, £0');
    tap('v2-sheet-close');
    tap('tk-new');
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Add a ticket');
    expect((screen.getByTestId('t-name') as HTMLInputElement).value).toBe('');
    expect(q('t-remove')).toBeNull();
    expect(q('t-sold')).toBeNull();
  });
});

describe('102 free switch', () => {
  it('hides the price and early birds, shows the hint; back on restores them', () => {
    mount(); tap('tk-ticket-t1');
    tap('t-free');
    expect(q('t-price')).toBeNull(); expect(q('eb')).toBeNull();
    expect(q('t-free-hint')?.textContent).toBe('Sales stay open until the night ends.');
    tap('t-free');
    expect(q('t-price')).toBeTruthy(); expect(q('eb')).toBeTruthy();
  });
});

describe('103 / 104 early birds', () => {
  it('adds and removes rows; label, hint and warning follow', () => {
    mount(); tap('tk-ticket-t1');
    expect(q('eb-hint')?.textContent).toBe('One fixed price, \u00a312. Add an early bird price to charge less at first.');
    tap('eb-add');
    expect(screen.getByText('Price after early bird (£)')).toBeTruthy();
    expect((screen.getByTestId('e-price-0') as HTMLInputElement).value).toBe('10');
    expect(q('eb-hint')).toBeNull();
    expect(q('eb-warn-0')).toBeNull();
    expect((screen.getByTestId('e-time-0') as HTMLInputElement).value).toBe('23:59');
    expect(q('eb-err-0')?.textContent).toBe('Give this price a date.');
    expect((screen.getByTestId('t-done') as HTMLButtonElement).disabled).toBe(true);
    type('e-price-0', '12');
    expect(q('eb-warn-0')?.textContent).toBe('Check the price: early bird prices usually stay below \u00a312.');
    expect(screen.getByLabelText('Remove early bird price 1')).toBeTruthy();
    tap('eb-del-0');
    expect(q('eb-row-0')).toBeNull(); expect(q('eb-warn-0')).toBeNull();
  });
  it('weekly shows the same-date hint, one-off does not', () => {
    mount(); tap('tk-ticket-t1');
    expect(q('eb-same')?.textContent).toBe('Early bird prices end at the same date and time for every night.');
    cleanup(); mount('one_off'); tap('tk-ticket-t1');
    expect(q('eb-same')).toBeNull();
  });
  it('stops at 3', () => {
    mount(); tap('tk-ticket-t1');
    tap('eb-add'); tap('eb-add'); tap('eb-add');
    expect((screen.getByTestId('eb-add') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('105 Done', () => {
  it('below the busiest-night sold count: error line, nothing saved, sheet stays', async () => {
    seed(ty(), 30);
    mount(); tap('tk-ticket-t1');
    expect(q('t-busiest')?.textContent).toBe('30 already sold on the busiest night');
    type('t-qty', '10'); tap('t-done');
    expect(q('t-err')?.textContent).toBe('How many available cannot be lower than 30, the number already sold.');
    await Promise.resolve();
    expect(h.upsert).not.toHaveBeenCalled();
    expect(q('ticket-sheet')).toBeTruthy();
  });
  it('an untouched ticket sends no command and just closes', async () => {
    mount(); tap('tk-ticket-t1'); tap('t-done');
    await waitFor(() => expect(q('ticket-sheet')).toBeNull());
    expect(h.upsert).not.toHaveBeenCalled(); expect(h.setStep).not.toHaveBeenCalled(); expect(h.delStep).not.toHaveBeenCalled();
    expect(toast()).toBe('');
  });
  it('a new ticket: upsert, put on sale, toast Saved; Undo closes it', async () => {
    mount(); tap('tk-new');
    type('t-name', 'Party'); type('t-price', '8'); type('t-qty', '60'); tap('t-done');
    await waitFor(() => expect(toast()).toContain('Saved'));
    expect(h.upsert.mock.calls[0][0]).toMatchObject({ id: null, organiserId: 'o1', seriesId: 's1', name: 'Party', pricePence: 800, capacity: 60 });
    expect(h.status).toHaveBeenCalledWith('new1', 'on_sale');
    fireEvent.click(screen.getByRole('button', { name: /undo/i }));
    await waitFor(() => expect(h.status).toHaveBeenCalledWith('new1', 'closed'));
    await waitFor(() => expect(toast()).toContain('Undone'));
  });
  it('early birds are written as base + steps (last step = main price)', async () => {
    mount(); tap('tk-ticket-t1');
    tap('eb-add'); type('e-price-0', '9'); type('e-until-0', '2099-12-01'); tap('t-done');
    await waitFor(() => expect(toast()).toContain('Saved'));
    expect(h.upsert.mock.calls[0][0]).toMatchObject({ id: 't1', pricePence: 900 });
    expect(h.setStep).toHaveBeenCalledWith({ p_ticket_type_id: 't1', p_step_id: null, p_effective_from: '2099-12-02T00:00:00.000Z', p_price_pence: 1200 });
  });
  it('a refused write shows the words, no Saved toast, no Undo', async () => {
    h.upsert.mockResolvedValue({ ok: false, reason: 'has_orders' });
    mount(); tap('tk-ticket-t1'); type('t-price', '15'); tap('t-done');
    await waitFor(() => expect(q('t-err')).toBeTruthy());
    expect(toast()).not.toContain('Saved');
    expect((screen.getByTestId('t-done') as HTMLButtonElement).disabled).toBe(false);
  });
  it('a failed step write puts the ticket back and says not saved', async () => {
    h.setStep.mockResolvedValue({ ok: false, reason: 'unknown' });
    h.manage.mockResolvedValue({ ok: true, types: [{ id: 't1', basePricePence: 900, steps: [] }] }); // what the server holds after the first write
    mount(); tap('tk-ticket-t1');
    tap('eb-add'); type('e-price-0', '9'); type('e-until-0', '2099-12-01'); tap('t-done');
    await waitFor(() => expect(q('t-err')).toBeTruthy());
    expect(h.upsert.mock.calls.length).toBe(2); // the change, then the restore
    expect(h.upsert.mock.calls[1][0]).toMatchObject({ id: 't1', pricePence: 1200 });
  });
  it('a double tap sends one write', async () => {
    mount(); tap('tk-ticket-t1'); type('t-qty', '45');
    tap('t-done'); tap('t-done');
    await waitFor(() => expect(toast()).toContain('Saved'));
    expect(h.upsert).toHaveBeenCalledTimes(1);
  });
  it('a live early bird cannot be changed: refused before any write', async () => {
    seed(ty(), 0, [{ id: 'st1', effectiveFrom: '2026-11-01T00:00:00.000Z', pricePence: 1200, isLive: true }], 900);
    mount(); tap('tk-ticket-t1');
    expect((screen.getByTestId('t-price') as HTMLInputElement).value).toBe('12.00');
    // a started tier is locked: no Remove, fields off, no card error (it is history)
    expect(q('eb-del-0')).toBeNull();
    expect((screen.getByTestId('e-until-0') as HTMLInputElement).disabled).toBe(true);
    expect(q('eb-err-0')).toBeNull();
    tap('t-done');
    await waitFor(() => expect(h.delStep).not.toHaveBeenCalled());
    expect(h.delStep).not.toHaveBeenCalled(); expect(h.setStep).not.toHaveBeenCalled(); expect(h.upsert).not.toHaveBeenCalled();
  });
});

describe('106 Remove', () => {
  it('closes the ticket, toast Ticket removed, Undo puts the status back', async () => {
    mount(); tap('tk-ticket-t1'); tap('t-remove');
    await waitFor(() => expect(toast()).toContain('Ticket removed'));
    expect(h.status).toHaveBeenCalledWith('t1', 'closed');
    fireEvent.click(screen.getByRole('button', { name: /undo/i }));
    await waitFor(() => expect(h.status).toHaveBeenCalledWith('t1', 'on_sale'));
  });
  it('disabled with the hint when anything is sold', () => {
    seed(ty(), 3); mount(); tap('tk-ticket-t1');
    expect((screen.getByTestId('t-remove') as HTMLButtonElement).disabled).toBe(true);
    expect(q('t-remove-hint')?.textContent).toBe('Tickets are already sold, so this ticket cannot be removed.');
    expect(q('t-sold')?.textContent).toBe('3 sold across all dates, £36');
  });
});

describe('early bird mapping', () => {
  const st = (iso: string, p: number, live = false) => ({ id: iso, effectiveFrom: iso, pricePence: p, isLive: live });
  it('round trips base + steps', () => {
    const steps = [st('2026-12-02T00:00:00.000Z', 1000), st('2026-12-09T00:00:00.000Z', 1200)];
    const f = formOfStored(800, steps);
    expect(f).toEqual({ price: '12.00', birds: [{ price: '8.00', until: '2026-12-01', time: '23:59' }, { price: '10.00', until: '2026-12-08', time: '23:59' }] });
    const w = wantedOf(false, f.price, f.birds);
    expect(w).toEqual({ basePence: 800, steps: [{ at: steps[0].effectiveFrom, pence: 1000 }, { at: steps[1].effectiveFrom, pence: 1200 }] });
  });
  it('no steps = one fixed price; free = nothing', () => {
    expect(formOfStored(1200, [])).toEqual({ price: '12.00', birds: [] });
    expect(wantedOf(true, '', [])).toEqual({ basePence: 0, steps: [] });
  });
  it('refuses a bad price or a bird with no date', () => {
    expect('error' in wantedOf(false, '', [])).toBe(true);
    expect('error' in wantedOf(false, '12', [{ price: '9', until: '', time: '23:59' }])).toBe(true);
  });
  it('the day after the Until date, London midnight (summer and winter)', () => {
    expect(untilToInstant('2026-12-01')).toBe('2026-12-02T00:00:00.000Z');
    expect(untilToInstant('2026-07-01')).toBe('2026-07-01T23:00:00.000Z');
    expect(instantToUntil('2026-07-01T23:00:00.000Z')).toBe('2026-07-01');
  });
});

describe('early bird time of day (price-tier-time)', () => {
  const bird = (until: string, time = '23:59', price = '8'): Bird => ({ price, until, time });
  it('23:59 = the same instant as the whole day; other times = that London minute', () => {
    expect(birdToInstant('2027-03-20', '23:59')).toBe(untilToInstant('2027-03-20'));
    expect(birdToInstant('2027-03-20', '')).toBe(untilToInstant('2027-03-20'));
    expect(birdToInstant('2027-03-20', '18:00')).toBe('2027-03-20T18:00:00.000Z');
    expect(birdToInstant('2027-07-20', '18:00')).toBe('2027-07-20T17:00:00.000Z');
    expect(birdToInstant('2027-07-20', '00:00')).toBe('2027-07-19T23:00:00.000Z');
    expect(birdToInstant('', '18:00')).toBeNull();
  });
  it('stored instants come back as date + time; a legacy London 00:00 is 23:59 the day before', () => {
    expect(instantToBird('2027-03-21T00:00:00.000Z')).toEqual({ until: '2027-03-20', time: '23:59' });
    expect(instantToBird('2027-07-20T23:00:00.000Z')).toEqual({ until: '2027-07-20', time: '23:59' });
    expect(instantToBird('2027-03-20T18:00:00.000Z')).toEqual({ until: '2027-03-20', time: '18:00' });
    for (const iso of ['2027-03-21T00:00:00.000Z', '2027-07-20T17:00:00.000Z']) {
      const b = instantToBird(iso);
      expect(birdToInstant(b.until, b.time)).toBe(iso);
    }
  });
  it('March clock-change gap is refused; October overlap gives one instant', () => {
    expect(birdToInstant('2027-03-28', '01:30')).toBeNull();
    expect(birdProblem([bird('2027-03-28', '01:30')], 0, Date.parse('2027-01-01'))).toBe('That time does not exist in the UK, the clocks go forward. Pick another time.');
    const o = birdToInstant('2027-10-31', '01:30');
    expect(o).not.toBeNull();
    expect(instantToBird(o as string)).toEqual({ until: '2027-10-31', time: '01:30' });
  });
  it('card problems: no date, passed, same moment; none for a good tier', () => {
    const now = Date.parse('2027-03-01T12:00:00Z');
    expect(birdProblem([bird('')], 0, now)).toBe('Give this price a date.');
    expect(birdProblem([bird('2027-02-20', '18:00')], 0, now)).toBe('That time has already passed.');
    // 23:59 on the 20th and 00:00 on the 21st are one moment
    const same = [bird('2027-03-20'), bird('2027-03-21', '00:00')];
    expect(birdProblem(same, 0, now)).toBe('Two early bird prices end at the same moment. Pick a different time.');
    expect(birdProblem([bird('2027-03-20'), bird('2027-03-20', '23:00')], 0, now)).toBe('');
    expect(birdProblem([bird('2027-03-20', '18:00')], 0, now)).toBe('');
  });
  it('wantedOf sorts by instant (same day, earlier time first) and refuses two tiers at one moment', () => {
    const w = wantedOf(false, '15', [bird('2027-03-20', '23:59', '9'), bird('2027-03-20', '18:00', '7')]);
    expect(w).toEqual({ basePence: 700, steps: [{ at: '2027-03-20T18:00:00.000Z', pence: 900 }, { at: '2027-03-21T00:00:00.000Z', pence: 1500 }] });
    expect(wantedOf(false, '15', [bird('2027-03-20', '18:00', '7'), bird('2027-03-20', '18:00', '9')])).toEqual({ error: 'Two early bird prices end at the same moment. Pick a different time.' });
  });
  it('an empty time defaults to 23:59 and a 4th tier is refused', () => {
    expect(wantedOf(false, '15', [bird('2027-03-20', '')])).toEqual({ basePence: 800, steps: [{ at: '2027-03-21T00:00:00.000Z', pence: 1500 }] });
    expect(wantedOf(false, '15', [bird('2027-03-01'), bird('2027-03-02'), bird('2027-03-03'), bird('2027-03-04')])).toEqual({ error: '3 early bird prices is the most.' });
  });
});

describe('writeTicket with timed tiers', () => {
  const type = { id: 't1', name: 'Class', capacity: 40, occurrenceId: null, salesOpenAt: null, salesCloseAt: null, pricePence: 800 };
  const legacy = { id: 's1', effectiveFrom: '2027-03-21T00:00:00.000Z', pricePence: 1500, isLive: false };
  const timed = { id: 's2', effectiveFrom: '2027-03-20T18:00:00.000Z', pricePence: 1500, isLive: false };
  const run = (steps: typeof legacy[], birds: Bird[], sold = 0) => writeTicket({ organiserId: 'o1', seriesId: 'x', seriesLive: true, type, basePence: 800, steps, sold, form: { name: 'Class', free: false, price: '15', qty: 40, birds } });
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-18T12:00:00Z')); h.setStep.mockReset().mockResolvedValue({ ok: true }); h.upsert.mockReset(); h.delStep.mockReset(); });
  afterEach(() => { vi.useRealTimers(); });
  it('removing a live (started) step is refused, nothing is deleted', async () => {
    const r = await run([{ ...legacy, effectiveFrom: '2026-12-01T00:00:00.000Z', isLive: true }], []);
    expect(r).toEqual({ ok: false, error: 'An early bird price has already started, so it cannot be changed.' });
    expect(h.delStep).not.toHaveBeenCalled();
    expect(h.setStep).not.toHaveBeenCalled();
    expect(h.upsert).not.toHaveBeenCalled();
  });
  it('an untouched legacy 00:00 tier and an untouched timed tier send nothing', async () => {
    for (const st of [legacy, timed]) {
      const r = await run([st], formOfStored(800, [st]).birds);
      expect(r).toEqual({ ok: true, id: 't1', changed: false });
    }
    expect(h.setStep).not.toHaveBeenCalled();
    expect(h.upsert).not.toHaveBeenCalled();
  });
  it('a time-only edit sends exactly one step change at the new minute', async () => {
    const r = await run([legacy], [{ price: '8.00', until: '2027-03-20', time: '20:00' }]);
    expect(r.ok).toBe(true);
    expect(h.setStep).toHaveBeenCalledTimes(1);
    expect(h.setStep).toHaveBeenCalledWith({ p_ticket_type_id: 't1', p_step_id: 's1', p_effective_from: '2027-03-20T20:00:00.000Z', p_price_pence: 1500 });
  });
  it('a started tier cannot move', async () => {
    const r = await run([{ ...legacy, effectiveFrom: '2026-01-02T00:00:00.000Z', isLive: true }], [{ price: '8.00', until: '2026-01-01', time: '20:00' }]);
    expect(r).toEqual({ ok: false, error: 'An early bird price has already started, so it cannot be changed.' });
    expect(h.setStep).not.toHaveBeenCalled();
  });
  it('a moved tier in the past is refused before any write', async () => {
    const r = await run([], [{ price: '8', until: '2026-01-01', time: '20:00' }]);
    expect(r).toEqual({ ok: false, error: 'That time has already passed.' });
    expect(h.setStep).not.toHaveBeenCalled();
  });
});

describe('EarlyBirds cards', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-18T12:00:00Z')); });
  afterEach(() => { vi.useRealTimers(); });
  const show = (birds: Bird[], o: Partial<Parameters<typeof EarlyBirds>[0]> = {}) => render(<EarlyBirds price="15" birds={birds} oneOff={false} onChange={vi.fn()} {...o} />);
  it('no tiers: the one-fixed-price line and the recurring hint', () => {
    show([]);
    expect(screen.getByTestId('eb-hint').textContent).toBe('One fixed price, \u00a315. Add an early bird price to charge less at first.');
    expect(screen.getByTestId('eb-same').textContent).toBe('Early bird prices end at the same date and time for every night.');
    expect(screen.queryByTestId('eb-ladder')).toBeNull();
  });
  it('one tier at 23:59: whole-day line and the ladder', () => {
    show([{ price: '8', until: '2027-03-20', time: '23:59' }]);
    expect(screen.getByTestId('eb-whole-0').textContent).toBe('The whole of Sat 20 Mar counts.');
    expect(screen.getByTestId('eb-ladder').textContent).toBe('What buyers pay\u00a38until Sat 20 Mar, 11:59pm\u00a315after that');
  });
  it('mistakes keep the typed values and show the line under the card; price >= main warns', () => {
    show([{ price: '16', until: '2027-03-10', time: '20:00' }, { price: '9', until: '', time: '23:59' }]);
    expect(screen.getByTestId('eb-warn-0').textContent).toBe('Check the price: early bird prices usually stay below \u00a315.');
    expect(screen.getByTestId('eb-err-1').textContent).toBe('Give this price a date.');
    expect((screen.getByTestId('e-price-1') as HTMLInputElement).value).toBe('9');
  });
  it('a started tier is locked with the Running now tag and no Remove', () => {
    show([{ price: '6', until: '2026-01-05', time: '23:59' }, { price: '10', until: '2027-03-20', time: '20:00' }], { locked: [true, false], running: [true, false] });
    expect(screen.getByTestId('eb-tag-0').textContent).toBe('Running now');
    expect(screen.queryByTestId('eb-del-0')).toBeNull();
    expect((screen.getByTestId('e-time-0') as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByTestId('eb-err-0')).toBeNull();
    expect(screen.getByTestId('eb-del-1')).toBeTruthy();
  });
  it('three tiers: add is off with the most line', () => {
    show([{ price: '6', until: '2027-03-06', time: '23:59' }, { price: '9', until: '2027-03-13', time: '18:00' }, { price: '12', until: '2027-03-20', time: '23:59' }]);
    expect((screen.getByTestId('eb-add') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('3 early bird prices is the most.')).toBeTruthy();
  });
});
