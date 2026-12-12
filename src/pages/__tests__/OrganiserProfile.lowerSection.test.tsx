// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
afterEach(() => cleanup());
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SeriesDatesSheet, { type SeriesSheetDate } from '@/components/events/SeriesDatesSheet';
import { monthDividerLabel, upcomingWording } from '@/modules/profile/nightsCardModel';

const dates = (n: number): SeriesSheetDate[] =>
  Array.from({ length: n }, (_, i) => ({ key: `k${i}`, href: `/event/e1?occurrenceId=o${i}`, weekday: 'Friday', dateLabel: `${i + 1} December`, chipText: i === 0 ? 'Tomorrow' : null, chipSoon: i === 0 }));

const renderSheet = (n: number, onOpenChange = vi.fn()) =>
  render(
    <MemoryRouter>
      <SeriesDatesSheet open onOpenChange={onOpenChange} seriesName="Friday Social" posterUrl={null} initials="FS" venue="Casa Bachata" dates={dates(n)} />
    </MemoryRouter>,
  );

describe('month dividers (wall-clock keys, never new Date)', () => {
  it.each([
    ['2026-12-13', 'December 2026'],
    ['2027-01-01', 'January 2027'],
    ['2026-12-31', 'December 2026'],
    [null, null],
    ['2026-13-01', null],
  ])('%s -> %s', (k, label) => expect(monthDividerLabel(k as string | null)).toBe(label));
});

describe('events wording', () => {
  it.each([[20, 'Showing the next 20 events'], [13, null]])('%i dates', (n, line) => {
    const w = upcomingWording(n, 5);
    expect(w.capLine).toBe(line);
    expect(w.showMoreLabel).toBe('Show more events');
  });
});

describe('series dates sheet', () => {
  it.each([1, 6, 8, 20])('%i dates: count, rows, View event links, close', (n) => {
    const onOpenChange = vi.fn();
    renderSheet(n, onOpenChange);
    expect(screen.getByTestId('series-sheet-count').textContent).toBe(n === 1 ? '1 date' : `${n} dates`);
    expect(screen.getByText('Friday Social')).toBeTruthy();
    expect(screen.getByText('Casa Bachata')).toBeTruthy();
    const rows = screen.getAllByTestId('series-sheet-row');
    expect(rows).toHaveLength(n);
    expect(rows[0].getAttribute('href')).toBe('/event/e1?occurrenceId=o0');
    expect(rows[0].textContent).toContain('View event');
    expect(rows[0].textContent).toContain('Tomorrow');
    expect(screen.getByTestId('series-sheet-dates').className).toContain('overflow-y-auto');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
