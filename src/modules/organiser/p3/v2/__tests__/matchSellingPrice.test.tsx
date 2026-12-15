// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { eventLock } from '../../../shared/eventState';
import { PriceSheet, shortNightDate, type PriceSheetProps } from '../PriceSheet';

const base = (o: Partial<PriceSheetProps> = {}): PriceSheetProps => ({
  state: 'tickets', weekly: true, long: 'Fri 18 Dec', day: 'Friday', doorPrice: null, link: null, ticketsKnown: true,
  tickets: [
    { id: 'a', name: 'Standard', pence: 1200, nightPence: null, canChange: true },
    { id: 'b', name: 'Early bird', pence: 800, nightPence: null, canChange: true, earlyBird: true },
  ],
  changed: false, onSaveDoor: vi.fn(), onBack: vi.fn(), onGoTickets: vi.fn(), onLink: vi.fn(), onClose: vi.fn(),
  onSaveTickets: vi.fn().mockResolvedValue({ ok: true, error: null }), ...o,
});
afterEach(cleanup);

describe('match selling price pop-up', () => {
  it('flag on: Tickets title, bold date, new words, Publish change, early bird disabled with a reason', async () => {
    const p = base({ matchSelling: true });
    render(<PriceSheet {...p} />);
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Tickets');
    expect(screen.getByTestId('price-date').textContent).toBe('Fri 18 Dec');
    expect(screen.getByText('This changes the price for this event only. Other events keep the usual price.')).toBeTruthy();
    expect((screen.getByLabelText('Early bird (£)') as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByTestId('price-early-b')).toBeTruthy();
    fireEvent.click(screen.getByText('Publish change'));
    expect(p.onClose).toHaveBeenCalled(); // untouched: no command
    expect(p.onSaveTickets).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Standard (£)'), { target: { value: '15' } });
    fireEvent.click(screen.getByText('Publish change'));
    await waitFor(() => expect(p.onSaveTickets).toHaveBeenCalledWith([{ id: 'a', pence: 1500 }]));
  });

  it('flag on: spec look (text Close, no grab handle or round x, left "Change the usual price"), one-off too', () => {
    for (const weekly of [true, false]) {
      const p = base({ matchSelling: true, weekly });
      render(<PriceSheet {...p} />);
      expect(document.querySelector('.ev2-sheet.pm-sheet.tk-sheet')).not.toBeNull();
      expect(document.querySelector('.ev2-sheet-grab')).toBeNull();
      expect(document.querySelector('.ev2-sheet-x')).toBeNull();
      fireEvent.click(screen.getByText('Close'));
      expect(p.onClose).toHaveBeenCalled();
      expect(screen.queryByText('All ticket settings')).toBeNull();
      fireEvent.click(screen.getByText('Change the usual price'));
      expect(p.onGoTickets).toHaveBeenCalled(); // routing unchanged
      cleanup();
    }
  });

  it('flag on: loading frame already has the matched chrome; flag off keeps the old look', () => {
    render(<PriceSheet {...base({ state: 'loading', matchSelling: true })} />);
    expect(document.querySelector('.ev2-sheet.pm-sheet.tk-sheet')).not.toBeNull();
    expect(document.querySelector('.ev2-sheet-x')).toBeNull();
    expect(screen.getByText('Close')).toBeTruthy();
    cleanup();
    render(<PriceSheet {...base({ state: 'loading' })} />);
    expect(document.querySelector('.tk-sheet')).toBeNull();
    expect(document.querySelector('.ev2-sheet-x')).not.toBeNull();
  });

  it('short date line reads "Fri 18 Dec"', () => {
    expect(shortNightDate('2026-12-18', 'Friday 18 December')).toBe('Fri 18 Dec');
    expect(shortNightDate(undefined, 'Friday 18 December')).toBe('Friday 18 December');
  });

  it('a September date reads "Sep", never "Sept"', () => {
    expect(shortNightDate('2026-09-18', 'x')).toBe('Fri 18 Sep');
    expect(shortNightDate('2026-09-18', 'x')).not.toMatch(/Sept/);
  });

  it('flag off: old look and words kept', () => {
    render(<PriceSheet {...base({ weekly: false })} />);
    expect(document.querySelector('.tk-sheet')).toBeNull();
    expect(document.querySelector('.ev2-sheet-x')).not.toBeNull();
    expect(screen.getByText('All ticket settings')).toBeTruthy();
  });

  it('flag on: a failed save keeps the typed price', async () => {
    const p = base({ matchSelling: true, onSaveTickets: vi.fn().mockResolvedValue({ ok: false, error: 'Not saved. Try again.' }) });
    render(<PriceSheet {...p} />);
    fireEvent.change(screen.getByLabelText('Standard (£)'), { target: { value: '15' } });
    fireEvent.click(screen.getByText('Publish change'));
    await screen.findByTestId('price-err');
    expect((screen.getByLabelText('Standard (£)') as HTMLInputElement).value).toBe('15');
  });

  it('flag off: exactly as today', () => {
    render(<PriceSheet {...base({ tickets: [{ id: 'a', name: 'Standard', pence: 1200, nightPence: null, canChange: true }] })} />);
    expect(screen.getByRole('dialog').getAttribute('aria-label')).not.toBe('Tickets');
    expect(screen.getByText(/this night only/)).toBeTruthy();
    expect(screen.queryByText('Publish change')).toBeNull();
    expect(screen.getByTestId('price-done')).toBeTruthy();
  });
});

const OVER = 'This night is over, so its price cannot be changed.';
/** The same predicate NightPriceSheetInner uses: matchSelling and eventLock(lifecycle) !== null. */
const overFor = (flagOn: boolean, lifecycle: string) => flagOn && eventLock(lifecycle) !== null;

describe('match selling price pop-up on an ended event', () => {
  const cases: Array<[string, boolean, boolean]> = [
    ['live', true, false], ['ended', true, true], ['archived', true, true],
    ['live', false, false], ['ended', false, false], ['archived', false, false],
  ];
  for (const [life, flagOn, view] of cases) {
    it(`${life}, flag ${flagOn ? 'on' : 'off'}: ${view ? 'view-only' : 'editable'}`, () => {
      expect(overFor(flagOn, life)).toBe(view);
      render(<PriceSheet {...base({ weekly: false, matchSelling: flagOn, readOnlyOver: overFor(flagOn, life) || undefined })} />);
      const std = screen.getByLabelText('Standard (£)') as HTMLInputElement;
      if (view) {
        expect(screen.queryByTestId('price-done')).toBeNull();
        expect(screen.queryByTestId('price-back')).toBeNull();
        expect(screen.queryByTestId('price-usual-link')).toBeNull();
        expect(screen.queryByText('Publish change')).toBeNull();
        expect(screen.getByText(OVER)).toBeTruthy();
        expect(std.readOnly).toBe(true);
        expect(std.value).toBe('12');
        expect(screen.getByText('Close')).toBeTruthy();
      } else {
        expect(screen.getByTestId('price-done')).toBeTruthy();
        expect(screen.queryByText(OVER)).toBeNull();
        expect(std.readOnly).toBe(false);
        if (flagOn) expect(screen.getByText('Publish change')).toBeTruthy();
      }
    });
  }

  it('flag on, ended, door mode: price shown read-only, only Close', () => {
    render(<PriceSheet {...base({ state: 'door', weekly: false, doorPrice: 8, tickets: [], matchSelling: true, readOnlyOver: true })} />);
    expect(screen.getByText(OVER)).toBeTruthy();
    expect((screen.getByLabelText(/./, { selector: '#p-door' }) as HTMLInputElement).readOnly).toBe(true);
    expect(screen.queryByTestId('price-done')).toBeNull();
    expect(screen.queryByTestId('price-back')).toBeNull();
    expect(screen.queryByTestId('price-usual-link')).toBeNull();
    expect(screen.getByText('Close')).toBeTruthy();
  });
});
