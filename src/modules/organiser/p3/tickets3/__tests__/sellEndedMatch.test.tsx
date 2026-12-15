// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TicketListView } from '../TicketList';
import { ticketListRows } from '../ticketListModel';
import type { TicketType } from '../../../tickets/ticketModel';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

afterEach(cleanup);

const t = (over: Partial<TicketType> = {}): TicketType => ({
  id: 't1', seriesId: 's1', occurrenceId: null, name: 'Early bird', pricePence: 1000, capacity: 40,
  reserved: 0, reservedKnown: true, salesOpenAt: null, salesCloseAt: '2026-12-04T12:00:00Z', status: 'on_sale', manualSoldOut: false, ...over,
});
const rows = (shortClosed: boolean) => ticketListRows([t()], [{ id: 't1', ticketsSold: 40 }], [], { eventEnded: true, shortClosed });
const view = (on: boolean, onSeeBuyers?: () => void) => render(
  <MemoryRouter><TicketListView seriesName="Bachata Fridays" backTo="/b" readOnly state={{ kind: 'ready', rows: rows(on) }} onSeeBuyers={onSeeBuyers}
    sellEnded={on ? { hint: 'This event is over, so its tickets cannot be changed.' } : undefined} /></MemoryRouter>,
);

describe('sell-ended screen', () => {
  it('flag on: spec layout and words', () => {
    const seeBuyers = vi.fn();
    view(true, seeBuyers);
    expect(screen.getByTestId('tix3-back').textContent).toBe('‹ My events');
    expect(screen.getByTestId('tix3-se-finished').textContent).toBe('Finished');
    expect(screen.getByTestId('tix3-title').textContent).toBe('Bachata Fridays');
    expect(screen.getByTestId('tix3-sub').textContent).toBe('Tickets');
    expect(screen.getByTestId('tix3-word-t1').textContent).toBe('Ended');
    expect(screen.getByTestId('tix3-line-t1').textContent).toBe('£10 · 40 of 40 sold · sales closed Fri 4 Dec');
    expect(screen.getByTestId('tix3-card-t1').tagName).toBe('DIV');
    const hint = screen.getByTestId('tix3-state-hint');
    const btn = screen.getByTestId('tix3-see-buyers');
    expect(hint.textContent).toBe('This event is over, so its tickets cannot be changed.');
    expect(hint.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('tix3-card-t1').compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(btn);
    expect(seeBuyers).toHaveBeenCalled();
  });
  it('flag on: a missing close date drops that part', () => {
    const [r] = ticketListRows([t({ salesCloseAt: null })], [{ id: 't1', ticketsSold: 40 }], [], { eventEnded: true, shortClosed: true });
    expect(r.line).toBe('£10 · 40 of 40 sold');
  });
  it('flag off: today’s markup and long date', () => {
    view(false);
    expect(screen.getByTestId('tix3-back').textContent).toContain('Back');
    expect(screen.queryByTestId('tix3-se-finished')).toBeNull();
    expect(screen.getByTestId('tix3-line-t1').textContent).toContain('sales closed 4 December');
    expect(screen.getByTestId('tix3-reason-t1')).toBeTruthy();
  });
});

describe('sell-ended look fixes (fix-a items 1-3)', () => {
  const css = readFileSync(join(__dirname, '..', 'ticketList.css'), 'utf8');
  const rule = (sel: string) => (css.match(new RegExp(`^${sel.replace(/[.*]/g, '\\$&')} \\{([^}]*)\\}`, 'm')) ?? [])[1] ?? '';
  it('scroll sets Inter Variable itself (the inherited face has no bold) and adds no side inset', () => {
    const r = rule('.tix3-se-scroll');
    expect(r).toContain('"Inter Variable"');
    expect(r).toMatch(/padding: 10px 0 20px/);
  });
  it('title, names, tags, hint and button stay bold', () => {
    expect(rule('.tix3-se-title')).toContain('font-weight: 700');
    expect(rule('.tix3-se-name')).toContain('font-weight: 700');
    expect(rule('.tix3-se-tag')).toContain('font-weight: 700');
    expect(rule('.tix3-se-link')).toContain('font-weight: 600');
    expect(rule('.tix3-se-hint')).toContain('font-weight: 600');
    expect(rule('.tix3-se-main')).toContain('font-weight: 700');
  });
  it('fix-d: hint is 3 lines of 20.25px; tag keeps its 6px left margin', () => {
    expect(rule('.tix3-se-hint')).toContain('line-height: 20.25px');
    expect(rule('.tix3-se-tag')).toContain('margin-left: 6px');
  });
  it('fix-d: a text space separates the ticket name and the Ended tag', () => {
    const src = readFileSync(join(__dirname, '..', 'TicketList.tsx'), 'utf8');
    expect(src).toContain("{r.name}{' '}<span className=\"tix3-se-tag\"");
  });
});
