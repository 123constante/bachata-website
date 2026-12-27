import { describe, expect, it } from 'vitest';
import { quietBar, barSummary, closedWord } from '../ticketBars';
import type { PublicTicketType } from '../ticketCheckoutModel';

const NOW = new Date('2026-11-10T12:00:00Z');
const mk = (p: Partial<PublicTicketType> = {}): PublicTicketType => ({
  id: 't', name: 'Entry', pricePence: 1000, remaining: 10, status: 'active', salesOpenAt: null, salesCloseAt: null, occurrenceId: null, ...p,
} as PublicTicketType);

const cases: Array<[string, PublicTicketType[], string | null]> = [
  ['buyable -> amber, no quiet bar', [mk()], null],
  ['sold out one + buyable other -> amber', [mk({ remaining: 0 }), mk({ id: 'b' })], null],
  ['none (paused/hidden) -> unavailable', [], 'Unavailable'],
  ['all sold out', [mk({ remaining: 0 }), mk({ id: 'b', status: 'sold_out' })], 'Sold out'],
  ['not open yet', [mk({ salesOpenAt: '2026-11-12T12:00:00Z' })], 'Not yet'],
  ['closed', [mk({ salesCloseAt: '2026-11-09T12:00:00Z' })], ''],
];

describe('quiet bar x shape', () => {
  it.each(cases)('%s', (_n, list, button) => {
    expect(quietBar(list, NOW)?.button ?? null).toBe(button);
  });
  it('door ticked + all sold out -> sold out online, pay at the door', () => {
    const list = [mk({ remaining: 0 }), mk({ id: 'b', status: 'sold_out' })];
    expect(quietBar(list, NOW, { door: true })).toEqual({ title: 'Sold out online', sub: 'Pay at the door.', button: 'Sold out online' });
  });
  it('all sold out, door off or absent -> plain Sold out', () => {
    const list = [mk({ remaining: 0 })];
    expect(quietBar(list, NOW, { door: false })?.button).toBe('Sold out');
    expect(quietBar(list, NOW)?.button).toBe('Sold out');
  });
  it('door ticked leaves every other shape unchanged', () => {
    expect(quietBar([mk()], NOW, { door: true })).toBeNull();
    expect(quietBar([mk({ remaining: 0 }), mk({ id: 'b' })], NOW, { door: true })).toBeNull();
    expect(quietBar([], NOW, { door: true })?.button).toBe('Unavailable');
    expect(quietBar([mk({ salesOpenAt: '2026-11-12T12:00:00Z' })], NOW, { door: true })?.button).toBe('Not yet');
    expect(quietBar([mk({ salesCloseAt: '2026-11-09T12:00:00Z' })], NOW, { door: true })?.title).toBe('Tickets available at the door');
  });
  it('summary', () => {
    expect(barSummary(2, 'Early bird', false)).toBe('2 × Early bird');
    expect(barSummary(1, 'Free entry', true)).toBe('1 ticket');
  });
});

describe('closed by date wording (owner 2026-12-18: bare "Closed" reads as event off)', () => {
  const closed = [mk({ salesCloseAt: '2026-11-09T12:00:00Z' })];
  it('door: Tickets available at the door, no button', () => {
    expect(quietBar(closed, NOW, { door: true })).toEqual({ title: 'Tickets available at the door', sub: 'Online tickets have closed', button: '' });
  });
  it('no door: Online sales closed, no promise', () => {
    expect(quietBar(closed, NOW, { door: false })).toEqual({ title: 'Online sales closed', sub: 'Ticket sales for this date have ended.', button: '' });
    expect(quietBar(closed, NOW)?.title).toBe('Online sales closed');
  });
  it('sold out: true for a festival day ticket too', () => {
    expect(quietBar([mk({ soldOut: true })], NOW)?.sub).toBe('Every ticket for this date has gone.');
  });
  it('never the single word Closed', () => {
    for (const door of [true, false]) {
      const q = quietBar(closed, NOW, { door });
      expect([q?.title, q?.sub, q?.button]).not.toContain('Closed');
    }
  });
  it('sticky word uses the same door rule', () => {
    expect(closedWord(true)).toBe('Tickets available at the door');
    expect(closedWord(false)).toBe('Online sales closed');
  });
});
