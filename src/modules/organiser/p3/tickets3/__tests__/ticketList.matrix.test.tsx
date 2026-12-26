// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ticketListRows, saleWindowText } from '../ticketListModel';
import { TicketListView } from '../TicketList';
import { ticketStatusWord } from '../../../tickets/ticketStatus';
import type { TicketType } from '../../../tickets/ticketModel';
import type { ManagedType } from '../../../tickets/priceSteps';

afterEach(cleanup);

const mk = (over: Partial<TicketType> = {}): TicketType => ({
  id: 't1', seriesId: 's1', occurrenceId: null, name: 'General', pricePence: 3000, capacity: 50,
  reserved: 0, reservedKnown: true, salesOpenAt: null, salesCloseAt: null, status: 'on_sale', manualSoldOut: false, ...over,
});
const managed = (over: Partial<ManagedType> = {}): ManagedType => ({
  id: 't1', basePricePence: 3000, effectivePricePence: 800, hasOrders: false, hasPriceSteps: false, steps: [],
  earlyPricePence: 800, earlyCapacity: 10, earlyTaken: 5, earlyLeft: 5, earlyOpen: true, regularPricePence: 3000, ...over,
});

const STATUSES = ['draft', 'paused', 'on_sale', 'sold_out', 'closed'] as const;

describe('ticketListRows matrix', () => {
  for (const status of STATUSES) for (const price of [0, 3000]) for (const win of [false, true]) for (const eb of [false, true]) {
    it(`${status} ${price ? 'paid' : 'free'} window=${win} early=${eb}`, () => {
      const t = mk({ status, pricePence: price, salesOpenAt: win ? '2027-12-31T12:00:00Z' : null, salesCloseAt: win ? '2028-02-05T12:00:00Z' : null });
      const [r] = ticketListRows([t], [{ id: 't1', ticketsSold: 12 }], eb ? [managed()] : [], { earlyFlag: true });
      const w = ticketStatusWord(status);
      expect(r.word).toBe(w.label);
      expect(r.reason).toBe(w.reason);
      expect(r.line.startsWith(price ? (eb && status === 'on_sale' ? '£8' : '£30') : 'Free')).toBe(true);
      expect(r.line).toContain(price ? '12 of 50 sold' : '12 of 50 reserved');
      expect(r.line.includes('sales open 31 December, close 5 February')).toBe(win && status !== 'closed');
      expect(r.line.includes('sales closed 5 February')).toBe(win && status === 'closed');
      expect(r.line.includes('5 left at this price')).toBe(eb && status === 'on_sale' && price > 0);
    });
  }
  it('ended event reads Ended on every ticket', () => {
    const rows = ticketListRows(STATUSES.map((s, i) => mk({ id: `t${i}`, status: s })), [], [], { eventEnded: true });
    expect(rows.every((r) => r.word === 'Ended')).toBe(true);
  });
  it('unknown sales (summary failed): "M tickets", never "0 of M sold"; no slicing at 101 rows', () => {
    const rows = ticketListRows(Array.from({ length: 101 }, (_, i) => mk({ id: `t${i}` })), undefined);
    expect(rows).toHaveLength(101);
    expect(rows[0].line).toBe('£30 \u00b7 50 tickets');
    expect(rows[0].line).not.toMatch(/ of 50/);
  });
  it('known sales with no row for the ticket = 0 sold', () => {
    expect(ticketListRows([mk()], [])[0].line).toBe('£30 \u00b7 0 of 50 sold');
  });
  it('early tier open: the price part is the EARLY price; closed or 0 left: the base price', () => {
    const on = ticketListRows([mk()], [{ id: 't1', ticketsSold: 5 }], [managed()], { earlyFlag: true })[0];
    expect(on.line.split(' \u00b7 ')[0]).toBe('£8');
    expect(on.line).toContain('5 left at this price');
    const shut = ticketListRows([mk()], [{ id: 't1', ticketsSold: 5 }], [managed({ earlyOpen: false })], { earlyFlag: true })[0];
    expect(shut.line.split(' \u00b7 ')[0]).toBe('£30');
    const none = ticketListRows([mk()], [{ id: 't1', ticketsSold: 5 }], [managed({ earlyLeft: 0 })], { earlyFlag: true })[0];
    expect(none.line.split(' \u00b7 ')[0]).toBe('£30');
    expect(none.line).not.toContain('left at this price');
  });
  it('Ended: "sales closed <date>" replaces the window', () => {
    const r = ticketListRows([mk({ status: 'closed', salesOpenAt: '2027-12-31T12:00:00Z', salesCloseAt: '2028-02-05T12:00:00Z' })], [{ id: 't1', ticketsSold: 1 }])[0];
    expect(r.line).toContain('sales closed 5 February');
    expect(r.line).not.toContain('sales open');
  });
  it('free ticket says reserved', () => {
    expect(ticketListRows([mk({ pricePence: 0, capacity: 5 })], [{ id: 't1', ticketsSold: 0 }])[0].line).toBe('Free \u00b7 0 of 5 reserved');
  });
  it('recurring: two General rows differ by date', () => {
    const dates = [{ id: 'o1', occurrence_date: '2027-01-08', lifecycle_status: 'live' }, { id: 'o2', occurrence_date: '2027-01-15', lifecycle_status: 'live' }];
    const rows = ticketListRows([mk({ id: 'a', occurrenceId: 'o1' }), mk({ id: 'b', occurrenceId: 'o2' })], [], [], { dates });
    expect(rows[0].line).toContain('for 8 January');
    expect(rows[1].line).toContain('for 15 January');
    expect(rows[0].line).not.toBe(rows[1].line);
  });
  it('a date that is cancelled reads Ended (the shared map word), also for a one-off whose only date is cancelled', () => {
    const ended = ticketStatusWord('closed');
    const dates = [{ id: 'o1', occurrence_date: '2027-01-08', lifecycle_status: 'cancelled' }];
    const tied = ticketListRows([mk({ occurrenceId: 'o1' })], [], [], { dates })[0];
    expect(tied.word).toBe(ended.label);
    expect(tied.reason).toBe(ended.reason);
    const oneOff = ticketListRows([mk()], [], [], { dates })[0];
    expect(oneOff.word).toBe(ended.label);
    const mixed = ticketListRows([mk()], [], [], { dates: [...dates, { id: 'o2', occurrence_date: '2027-01-15', lifecycle_status: 'live' }] })[0];
    expect(mixed.word).toBe('On sale');
  });
  it('window text variants', () => {
    expect(saleWindowText(null, null)).toBeNull();
    expect(saleWindowText('2027-12-31T12:00:00Z', null)).toBe('sales open 31 December');
    expect(saleWindowText(null, '2028-02-05T12:00:00Z')).toBe('sales close 5 February');
    expect(saleWindowText('nonsense', null)).toBeNull();
  });
});

const view = (state: Parameters<typeof TicketListView>[0]['state'], extra: Partial<Parameters<typeof TicketListView>[0]> = {}) =>
  render(<MemoryRouter><TicketListView seriesName="Ritmo Fridays" backTo="/x" state={state} {...extra} /></MemoryRouter>);

describe('TicketListView states', () => {
  it('empty: one sentence and the big button', () => {
    const onAdd = vi.fn();
    view({ kind: 'ready', rows: [] }, { onAdd });
    expect(screen.getByTestId('tix3-empty')).toBeTruthy();
    fireEvent.click(screen.getByTestId('tix3-add'));
    expect(onAdd).toHaveBeenCalled();
  });
  it('loading skeleton', () => { view({ kind: 'loading' }); expect(screen.getByTestId('tix3-loading')).toBeTruthy(); });
  it('error with Retry', () => {
    const onRetry = vi.fn();
    view({ kind: 'error', onRetry });
    fireEvent.click(screen.getByTestId('tix3-retry'));
    expect(onRetry).toHaveBeenCalled();
  });
  it('101 cards, tap opens, shows title and series name, no revenue', () => {
    const onOpen = vi.fn();
    const rows = ticketListRows(Array.from({ length: 101 }, (_, i) => mk({ id: `t${i}` })), [{ id: 't0', ticketsSold: 3 }]);
    view({ kind: 'ready', rows }, { onOpen });
    expect(screen.getAllByTestId(/^tix3-card-/)).toHaveLength(101);
    expect(screen.getByText('Ritmo Fridays').className).toBe('evs-l2');
    fireEvent.click(screen.getByTestId('tix3-card-t0'));
    expect(onOpen).toHaveBeenCalledWith('t0');
    expect(document.body.textContent).not.toMatch(/revenue|earned/i);
  });
  it('past event: read-only cards, no Add button', () => {
    const rows = ticketListRows([mk()], [], [], { eventEnded: true });
    view({ kind: 'ready', rows }, { readOnly: true });
    expect(screen.queryByTestId('tix3-add')).toBeNull();
    expect(screen.getByTestId('tix3-word-t1').textContent).toBe('Ended');
    expect(screen.getByTestId('tix3-card-t1').tagName).toBe('DIV');
  });
  it('a word other than On sale shows its reason as a visible line; On sale does not', () => {
    const rows = ticketListRows([mk({ id: 'a', status: 'paused' }), mk({ id: 'b' })], []);
    view({ kind: 'ready', rows });
    expect(screen.getByTestId('tix3-reason-a').textContent).toBe(ticketStatusWord('paused').reason);
    expect(screen.queryByTestId('tix3-reason-b')).toBeNull();
  });
  it('the status word sits on the line under the bold name, after a dot', () => {
    view({ kind: 'ready', rows: ticketListRows([mk()], []) });
    const word = screen.getByTestId('tix3-word-t1');
    expect(word.parentElement?.tagName).toBe('SMALL');
    expect(word.parentElement?.textContent).toContain(' \u00b7 On sale');
    expect(screen.getByTestId('tix3-card-t1').querySelector('b')!.textContent).toBe('General');
  });
});

describe('TicketListView empty line (P468)', () => {
  const refunds = <div data-testid="refunds-stub" />;
  const cases: Array<[string, Record<string, unknown>, string | null, boolean]> = [
    ['plain', {}, 'No tickets yet. Add your first one and people can buy it.', true],
    ['refunds', { refunds }, null, true],
    ['allCancelled', { allCancelled: true }, null, false],
    ['readOnly', { readOnly: true }, 'This event had no tickets.', false],
    ['readOnly + refunds', { readOnly: true, refunds }, 'This event had no tickets.', false],
  ];
  it.each(cases)('rows empty x %s', (_n, extra, text, hasAdd) => {
    view({ kind: 'ready', rows: [] }, extra);
    if (text) expect(screen.getByTestId('tix3-empty').textContent).toBe(text);
    else expect(screen.queryByTestId('tix3-empty')).toBeNull();
    expect(!!screen.queryByTestId('tix3-add')).toBe(hasAdd);
  });
});
