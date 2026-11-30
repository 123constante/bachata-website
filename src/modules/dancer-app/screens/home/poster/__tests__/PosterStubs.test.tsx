// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ doorCode: true }));
vi.mock('@/modules/organiser/p3/door/doorFlags', () => ({ get ticketDoorCode() { return h.doorCode; } }));
vi.mock('@/modules/tickets/TicketQrCode', () => ({ default: () => <svg data-testid="ticket-qr" role="img" /> }));

import PosterStubs, { stubStatusAt } from '../PosterStubs';
import type { CardTicket } from '../../../tickets/model';

const mk = (n: number, o: Partial<CardTicket> = {}): CardTicket => ({
  ticketId: `t${n}`, typeName: 'General entry', qrToken: `tok${n}`, shortCode: `ABC${n}XYZ`, checkedIn: false, eventTitle: 'Night', eventDate: '2099-01-01', ...o,
} as CardTicket);
const many = (n: number) => Array.from({ length: n }, (_, i) => mk(i + 1));

describe('PosterStubs coverage matrix', () => {
  afterEach(() => { cleanup(); h.doorCode = true; });

  it('1 valid: one stub, admit one 1/1, one QR, a code', () => {
    render(<PosterStubs tickets={many(1)} />);
    expect(screen.getByText('Admit one')).toBeTruthy();
    expect(screen.getByText('for you')).toBeTruthy();
    expect(screen.getAllByTestId('ticket-qr')).toHaveLength(1);
    expect(screen.getAllByTestId('poster-stub-code')).toHaveLength(1);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('2 valid: folded, one QR, then fans and folds back', () => {
    const { container } = render(<PosterStubs tickets={many(2)} />);
    expect(screen.getByText('2 tickets')).toBeTruthy();
    expect(screen.getByText('This one is yours')).toBeTruthy();
    expect(screen.getAllByTestId('ticket-qr')).toHaveLength(1);
    const btn = screen.getByRole('button', { name: 'Show all 2 tickets' });
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(btn);
    expect(container.querySelector('[data-fanned="true"]')).toBeTruthy();
    expect(screen.getAllByTestId('ticket-qr')).toHaveLength(2);
    const back = screen.getByRole('button', { name: 'Fold back to one stub' });
    expect(back.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(back);
    expect(screen.getAllByTestId('ticket-qr')).toHaveLength(1);
  });

  it('3 valid: pile tap and Enter/Space fan out', () => {
    for (const key of ['Enter', ' ']) {
      render(<PosterStubs tickets={many(3)} />);
      fireEvent.keyDown(screen.getByRole('button', { name: '3 tickets. Tap to see each ticket' }), { key });
      expect(screen.getAllByTestId('ticket-qr')).toHaveLength(3);
      expect(screen.getAllByText('for a friend')).toHaveLength(2);
      cleanup();
    }
    render(<PosterStubs tickets={many(3)} />);
    fireEvent.click(screen.getByRole('button', { name: '3 tickets. Tap to see each ticket' }));
    expect(screen.getAllByTestId('ticket-qr')).toHaveLength(3);
    expect(screen.getAllByTestId('poster-stub-code')).toHaveLength(3);
  });

  it('2 with 1 refunded: starts fanned, refunded has no QR and no code', () => {
    const { container } = render(<PosterStubs tickets={[mk(1), mk(2, { refunded: true, qrToken: null })]} />);
    expect(container.querySelector('[data-fanned="true"]')).toBeTruthy();
    expect(screen.getAllByTestId('ticket-qr')).toHaveLength(1);
    expect(screen.getAllByTestId('poster-stub-code')).toHaveLength(1);
    expect(container.querySelector('.stub.void')).toBeTruthy();
    expect(screen.getByText('Refunded')).toBeTruthy();
    expect(screen.getByText('This ticket was refunded')).toBeTruthy();
  });

  it('1 used: used stub with the stamp', () => {
    const { container } = render(<PosterStubs tickets={[mk(1, { checkedIn: true })]} />);
    expect(container.querySelector('.stub.used')).toBeTruthy();
    expect(screen.getByText(/Used\s.*checked in/)).toBeTruthy();
    expect(screen.queryAllByTestId('ticket-qr')).toHaveLength(0);
    expect(screen.queryAllByTestId('poster-stub-code')).toHaveLength(0);
  });

  const NOW = new Date('2099-01-01T12:00:00Z');
  const none = () => {
    expect(screen.queryAllByTestId('ticket-qr')).toHaveLength(0);
    expect(screen.queryAllByTestId('poster-stub-code')).toHaveLength(0);
  };

  it('cancelled night: no QR, no code, Cancelled', () => {
    const { container } = render(<PosterStubs tickets={[mk(1, { eventCancelled: true })]} />);
    none();
    expect(screen.getByText('Cancelled')).toBeTruthy();
    expect(container.querySelector('.stub.void')).toBeTruthy();
    expect(screen.getByText('This night was cancelled')).toBeTruthy();
  });

  it('past night: no QR, no code, Past', () => {
    const { container } = render(<PosterStubs tickets={[mk(1, { eventDate: '2000-01-01' })]} />);
    none();
    expect(screen.getByText('Past')).toBeTruthy();
    expect(container.querySelector('.stub.used')).toBeTruthy();
    expect(screen.getByText('This night has passed')).toBeTruthy();
  });

  it('refunded with a token still set: no QR, no code', () => {
    render(<PosterStubs tickets={[mk(1, { refunded: true })]} />);
    none();
    expect(screen.getByText('Refunded')).toBeTruthy();
  });

  it('refunded FIRST of 2: starts fanned, the valid one shows its QR, refunded none', () => {
    const { container } = render(<PosterStubs tickets={[mk(1, { refunded: true }), mk(2)]} />);
    expect(container.querySelector('[data-fanned="true"]')).toBeTruthy();
    expect(screen.getAllByTestId('ticket-qr')).toHaveLength(1);
    expect(screen.getAllByTestId('poster-stub-code')).toHaveLength(1);
    expect(container.querySelectorAll('.stub.void')).toHaveLength(1);
  });

  it('stubStatusAt: shared rule, no token is refunded, fixed now', () => {
    expect(stubStatusAt(mk(1), NOW)).toBe('valid');
    expect(stubStatusAt(mk(1, { qrToken: null }), NOW)).toBe('refunded');
    expect(stubStatusAt(mk(1, { eventDate: '2098-12-30' }), NOW)).toBe('passed');
  });

  it('ghost: aria-hidden, no QR, no data', () => {
    const { container } = render(<PosterStubs tickets={[]} ghost />);
    expect(container.querySelector('.stubs.ghost')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryAllByTestId('ticket-qr')).toHaveLength(0);
    expect(screen.queryByText(/ABC/)).toBeNull();
  });

  it('a 53-char type name renders', () => {
    const name = 'Full weekend pass with workshops, parties and lunch!';
    render(<PosterStubs tickets={[mk(1, { typeName: name })]} />);
    expect(screen.getByText(name)).toBeTruthy();
  });

  it('door codes off shows no code line', () => {
    h.doorCode = false;
    render(<PosterStubs tickets={many(1)} />);
    expect(screen.queryByTestId('poster-stub-code')).toBeNull();
    expect(screen.getAllByTestId('ticket-qr')).toHaveLength(1);
  });

  it('never offers Send to a friend', () => {
    render(<PosterStubs tickets={many(3)} />);
    expect(screen.queryByText(/send to a friend/i)).toBeNull();
  });
});
