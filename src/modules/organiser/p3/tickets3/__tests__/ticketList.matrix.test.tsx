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
      expect(r.line.startsWith(price ? '£30' : 'Free')).toBe(true);
      expect(r.line).toContain('12 of 50 sold');
      expect(r.line.includes('sales open 31 Dec, close 5 Feb')).toBe(win);
      expect(r.line.includes('5 left at this price')).toBe(eb && status === 'on_sale');
    });
  }
  it('ended event reads Ended on every ticket', () => {
    const rows = ticketListRows(STATUSES.map((s, i) => mk({ id: `t${i}`, status: s })), [], [], { eventEnded: true });
    expect(rows.every((r) => r.word === 'Ended')).toBe(true);
  });
  it('unknown sold = 0, no slicing at 101 rows', () => {
    const rows = ticketListRows(Array.from({ length: 101 }, (_, i) => mk({ id: `t${i}` })), undefined);
    expect(rows).toHaveLength(101);
    expect(rows[0].line).toContain('0 of 50 sold');
  });
  it('window text variants', () => {
    expect(saleWindowText(null, null)).toBeNull();
    expect(saleWindowText('2027-12-31T12:00:00Z', null)).toBe('sales open 31 Dec');
    expect(saleWindowText(null, '2028-02-05T12:00:00Z')).toBe('sales close 5 Feb');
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
    expect(screen.getByTestId('tix3-sub').textContent).toBe('Ritmo Fridays');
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
});

describe('switch off', () => {
  it('ticketEditorV3 defaults off and the old route is still TicketsV2', async () => {
    const { flags } = await import('@/lib/featureFlags');
    expect(flags.ticketEditorV3).toBe(false);
    const src = (await import('node:fs')).readFileSync('src/modules/organiser/p3/shell/P3Routes.tsx', 'utf8');
    expect(src).toMatch(/!flags\.ticketEditorV3 && flags\.organiserEditorV2 && <Route path="events\/:seriesId\/tickets" element=\{lazyScreen\(<TicketsV2 \/>/);
  });
});
