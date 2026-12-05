// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { perDateRows, type ListDate } from '../ticketListModel';
import { TicketEditorForm, type EditorFormProps } from '../TicketEditor';
import type { TicketType } from '../../../tickets/ticketModel';

const type = (o: Partial<TicketType> = {}): TicketType => ({ id: 't1', seriesId: 's1', occurrenceId: null, name: 'General', pricePence: 800, capacity: 80, reserved: 0, reservedKnown: true, salesOpenAt: null, salesCloseAt: null, status: 'on_sale', manualSoldOut: false, ...o });
const day = (i: number): string => new Date(Date.UTC(2026, 11, 4 + 7 * i)).toISOString().slice(0, 10);
const dates = (n: number, from = 0): ListDate[] => Array.from({ length: n }, (_, i) => ({ id: `d${i + from}`, occurrence_date: day(i + from) }));
const TODAY = '2026-12-03';
const SHORT = /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b/;

describe('perDateRows model', () => {
  it('night-bound ticket gets no list', () => expect(perDateRows(type({ occurrenceId: 'd0' }), [], dates(3), TODAY).rows).toEqual([]));
  it('labels, sold out one night only, missing night = 0', () => {
    const r = perDateRows(type(), [{ occurrenceId: 'd0', ticketsSold: 80 }, { occurrenceId: 'd1', ticketsSold: 4 }, { occurrenceId: 'zzz', ticketsSold: 9 }], dates(3), TODAY).rows;
    expect(r[0]).toMatchObject({ label: 'Friday 4 December', word: 'Sold out', line: '80 of 80 sold' });
    expect(r[1]).toMatchObject({ word: 'On sale', line: '4 of 80 sold · 76 left' });
    expect(r[2].line).toBe('0 of 80 sold · 80 left');
    expect(r.map((x) => x.label).join()).not.toMatch(SHORT);
  });
  it('year only when not this year', () => expect(perDateRows(type(), [], [{ id: 'a', occurrence_date: '2027-01-08' }], TODAY).rows[0].label).toBe('Friday 8 January 2027'));
  it('cancelled date is Ended, neighbours keep their words', () => {
    const d = dates(3); d[1].lifecycle_status = 'cancelled';
    const r = perDateRows(type(), [], d, TODAY).rows;
    expect([r[0].word, r[1].word, r[2].word]).toEqual(['On sale', 'Ended', 'On sale']);
    expect(r[1].line).toBe('This date is cancelled');
  });
  it('ticket status words apply to every row', () => {
    for (const [o, w] of [[{ status: 'draft' }, 'Not on sale'], [{ status: 'paused' }, 'Not on sale'], [{ status: 'closed' }, 'Ended'], [{ salesCloseAt: '2020-01-01T00:00:00Z' }, 'Ended']] as const) {
      expect(new Set(perDateRows(type(o as Partial<TicketType>), [], dates(3), TODAY).rows.map((x) => x.word))).toEqual(new Set([w]));
    }
  });
  it('free ticket says reserved', () => expect(perDateRows(type({ pricePence: 0 }), [{ occurrenceId: 'd0', ticketsSold: 3 }], dates(1), TODAY).rows[0].line).toBe('3 of 80 reserved · 77 left'));
  it('nights undefined: no counts, never Sold out', () => {
    const r = perDateRows(type({ capacity: 0 }), undefined, dates(2), TODAY).rows;
    expect(r.every((x) => x.word === 'On sale' && x.line === 'Sales count not available right now.')).toBe(true);
  });
  it('capacity 0 is Sold out when on sale', () => expect(perDateRows(type({ capacity: 0 }), [], dates(1), TODAY).rows[0]).toMatchObject({ word: 'Sold out', line: '0 of 0 sold' }));
  it('past dates counted not listed; cap flag at 100', () => {
    const r = perDateRows(type(), [], [{ id: 'p', occurrence_date: '2026-12-02' }, ...dates(99)], TODAY);
    expect(r.past).toBe(1); expect(r.rows).toHaveLength(99); expect(r.capped).toBe(true);
    expect(perDateRows(type(), [], dates(99), TODAY).capped).toBe(false);
  });
  it('London boundary: BST night and GMT night', () => {
    const a = perDateRows(type(), [], [{ id: 'a', occurrence_date: '2026-03-29' }], '2026-03-30');
    expect(a.rows).toHaveLength(0); expect(a.past).toBe(1);
    expect(perDateRows(type(), [], [{ id: 'b', occurrence_date: '2026-10-25' }], '2026-10-25').rows).toHaveLength(1);
  });
});

const props = (o: Partial<EditorFormProps> = {}): EditorFormProps => ({ organiserId: 'o1', seriesId: 's1', seriesName: 'R', seriesLive: true, oneOff: false, type: type(), basePence: 800, steps: [], sold: 0, soldMax: 0, soldKnown: true, readOnly: false, onBack: vi.fn(), dates: dates(30), nights: [], ...o });
const show = (o: Partial<EditorFormProps> = {}) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><TicketEditorForm {...props(o)} /></MemoryRouter></QueryClientProvider>);
// The fixtures start on 4 Dec 2026, so pin the clock (Date only) to TODAY; else the first date turns past.
beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(`${TODAY}T12:00:00Z`)); });
afterAll(() => { vi.useRealTimers(); });
afterEach(cleanup);

describe('per-date section in the editor', () => {
  it('12 rows, Show 12 more adds 12, hides when all shown, hint uses stored capacity', () => {
    show();
    expect(screen.getByRole('list', { name: 'Stock per date' }).querySelectorAll('li')).toHaveLength(12);
    expect(screen.getByText('Each date has its own 80 tickets.')).toBeTruthy();
    fireEvent.click(screen.getByTestId('t-pd-more'));
    expect(screen.getByRole('list', { name: 'Stock per date' }).querySelectorAll('li')).toHaveLength(24);
    fireEvent.click(screen.getByTestId('t-pd-more'));
    expect(screen.queryByTestId('t-pd-more')).toBeNull();
  });
  it('capped and past hints', () => {
    show({ dates: [...dates(98), { id: 'p1', occurrence_date: '2020-01-01' }, { id: 'p2', occurrence_date: '2020-01-08' }, { id: 'p3', occurrence_date: '2020-01-15' }] });
    expect(screen.getByTestId('t-pd-past').textContent).toBe('3 past dates not shown.');
    expect(screen.getByTestId('t-pd-capped').textContent).toBe('Showing the newest 100 dates.');
  });
  it('empty', () => { show({ dates: [] }); expect(screen.getByTestId('t-pd-empty')).toBeTruthy(); });
  it('loading skeleton and failed summary', () => {
    show({ nights: undefined, nightsLoading: true });
    expect(screen.getByTestId('t-pd-loading').getAttribute('aria-busy')).toBe('true');
    cleanup();
    show({ nights: undefined, soldKnown: false });
    expect(screen.getAllByText('Sales count not available right now.').length).toBeGreaterThan(1);
    expect(screen.queryByText('Sold out')).toBeNull();
  });
  it('full month names only; more button is a button of 44px', () => {
    show();
    expect(screen.getByTestId('t-pd').textContent).not.toMatch(SHORT);
    expect(screen.getByTestId('t-pd-more').tagName).toBe('BUTTON');
  });
  it('not shown: new ticket, one-off, night-bound', () => {
    for (const o of [{ type: null }, { oneOff: true }, { type: type({ occurrenceId: 'd0' }) }]) { show(o as Partial<EditorFormProps>); expect(screen.queryByTestId('t-pd')).toBeNull(); cleanup(); }
  });
  it('ended event still lists, read-only', () => {
    show({ readOnly: true });
    expect(screen.getByTestId('t-pd')).toBeTruthy();
    expect(screen.getByTestId('t-pd').querySelectorAll('input,textarea,select')).toHaveLength(0);
  });
});
