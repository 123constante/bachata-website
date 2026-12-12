// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PastHighlights, { type PastHighlightNight } from '../PastHighlights';
import PastFullList from '../PastFullList';
import { groupPastByMonth, shortDateLabel, ticketDateParts } from '../nightsCardModel';

afterEach(cleanup);
const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

const stub = (i: number, extra: Partial<PastHighlightNight> = {}): PastHighlightNight => ({
  key: `k${i}`, href: `/event/${i}`, name: `Night ${i}`, posterUrl: null, weekday: 'Sunday', dateLabel: '6 Dec', venue: 'Casa Bachata', ...extra,
});
const props = (n: number, extra = {}) => ({
  total: n, latest: Array.from({ length: n }, (_, i) => stub(i)), showSeeAll: n > 6, listOpen: false,
  onToggleList: () => {}, onYear: () => {}, years: [{ year: '2026', count: n }], organiserName: 'Org', ...extra,
});

// Shapes from FEATURE.md: Brand new (0), Few (1, 5), Big (6, 7, 41 shown, 92 prod max, 200 server cap).
describe('PastHighlights stubs: every count shape', () => {
  it('0 past: section is gone', () => {
    wrap(<PastHighlights {...props(0)} />);
    expect(screen.queryByTestId('past-highlights-strip')).toBeNull();
  });
  it.each([[1, 1, false], [5, 5, false], [6, 6, false], [7, 6, true], [92, 6, true], [200, 6, true]])(
    '%i past: %i stubs, See all events %s', (n, stubs, seeAll) => {
      wrap(<PastHighlights {...props(n)} />);
      expect(screen.getAllByTestId('past-stub')).toHaveLength(stubs);
      expect(screen.queryByText('See all events') !== null).toBe(seeAll);
      expect(screen.queryByTestId('past-year-shortcuts') !== null).toBe(seeAll);
    });
  it.each([1, 7, 92, 200])('%i past: the count appears once, as a bare number', (n) => {
    wrap(<PastHighlights {...props(n)} />);
    const c = screen.getByTestId('past-hosted-count');
    expect(c.textContent).toBe(`${n}${n === 1 ? 'event' : 'events'} hosted`);
    expect(document.body.textContent?.match(new RegExp(`(?<!\\d)${n}(?!\\d)`, 'g'))?.length).toBe(1);
    expect(document.body.textContent).not.toMatch(/this year|nights|\(\d+\)/);
  });
  it('flyer and no-flyer stubs both carry the mockup filter', () => {
    wrap(<PastHighlights {...props(2)} latest={[stub(0, { posterUrl: 'https://example.com/p.jpg' }), stub(1)]} />);
    for (const t of screen.getAllByTestId('past-stub')) {
      expect((t.firstElementChild as HTMLElement).style.filter).toBe('saturate(0.6) brightness(0.85)');
    }
  });
  it('a stub shows weekday, date and venue, but not the event name', () => {
    wrap(<PastHighlights {...props(1, { latest: [stub(1, { name: 'Secret Name' })] })} />);
    const s = screen.getByTestId('past-stub');
    expect(within(s).getByText('Sunday')).toBeTruthy();
    expect(within(s).getByText('6 Dec')).toBeTruthy();
    expect(within(s).getByText('Casa Bachata')).toBeTruthy();
    expect(s.textContent).not.toContain('Secret Name');
    expect(s.getAttribute('href')).toBe('/event/1');
  });
  it('no venue: no empty venue line; no flyer: initials', () => {
    wrap(<PastHighlights {...props(1, { latest: [stub(1, { venue: null, name: 'Sunday Sensual' })] })} />);
    const s = screen.getByTestId('past-stub');
    expect(s.textContent).toBe('SSSunday6 Dec');
    expect(s.querySelector('img')).toBeNull();
  });
  it('flyer is lazy; long venue wraps, never truncates', () => {
    const venue = 'The Very Long Named Ballroom of the Grand Old Hotel and Spa';
    wrap(<PastHighlights {...props(1, { latest: [stub(1, { posterUrl: 'https://x.test/a.jpg', venue })] })} />);
    expect(screen.getByTestId('past-stub').querySelector('img')?.getAttribute('loading')).toBe('lazy');
    const v = screen.getByText(venue);
    expect(v.className).not.toMatch(/truncate/);
    expect(v.style.overflowWrap).toBe('anywhere');
  });
  it('year chips + toggle share one row; closed says See all events, open says Hide the full list', () => {
    const { container } = wrap(<PastHighlights {...props(8)} />);
    const chips = screen.getByTestId('past-year-shortcuts');
    expect(chips.parentElement).toBe(screen.getByText('See all events').parentElement);
    expect(within(chips).getByText('2026')).toBeTruthy();
    cleanup();
    wrap(<PastHighlights {...props(8, { listOpen: true })} />);
    expect(screen.getByText('Hide the full list')).toBeTruthy();
    expect(container).toBeTruthy();
  });
  it.each([1, 5, 6, 8])('%i past with the list open always keeps a close button', (n) => {
    wrap(<PastHighlights {...props(n, { listOpen: true })} />);
    expect(screen.getByText('Hide the full list')).toBeTruthy();
  });
  it('year chip with 1 event, two years: chips fire onYear; active chip is pressed', () => {
    const onYear = vi.fn();
    wrap(<PastHighlights {...props(8, { years: [{ year: '2026', count: 7 }, { year: '2025', count: 1 }], onYear, listOpen: true, activeYear: '2025' })} />);
    fireEvent.click(screen.getByText('2026'));
    expect(onYear).toHaveBeenCalledWith('2026');
    expect(screen.getByText('2025').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('2026').getAttribute('aria-pressed')).toBe('false');
  });
  it('toggle calls onToggleList', () => {
    const onToggleList = vi.fn();
    wrap(<PastHighlights {...props(8, { onToggleList })} />);
    fireEvent.click(screen.getByText('See all events'));
    expect(onToggleList).toHaveBeenCalledTimes(1);
  });
});

const row = (i: number, dateKey: string | null) => ({
  key: `r${i}`, href: `/event/${i}`, name: `Night ${i}`, dateKey,
  weekday: ticketDateParts(dateKey)?.weekday ?? null, dateLabel: shortDateLabel(dateKey), venue: i % 2 ? 'Casa Bachata' : null,
});

describe('groupPastByMonth + PastFullList', () => {
  it('groups by wall-clock month, newest first, across two years', () => {
    const g = groupPastByMonth([row(1, '2026-12-06'), row(2, '2026-11-27'), row(3, '2026-11-22'), row(4, '2025-12-31')]);
    expect(g.map((x) => [x.label, x.rows.length])).toEqual([['December 2026', 1], ['November 2026', 2], ['December 2025', 1]]);
  });
  it('month boundary at midnight London: 00:00 on the 1st stays in its own month', () => {
    const g = groupPastByMonth([row(1, '2026-11-01'), row(2, '2026-10-31')]);
    expect(g.map((x) => x.monthKey)).toEqual(['2026-11', '2026-10']);
  });
  it('missing or bad date goes in one last group', () => {
    const g = groupPastByMonth([row(1, '2026-11-01'), row(2, null), row(3, '2026-13-01')]);
    expect(g.map((x) => x.label)).toEqual(['November 2026', 'Date to be announced']);
    expect(g[1].rows).toHaveLength(2);
  });
  it.each([0, 1, 5, 6, 7, 92, 200])('%i rows: one row each, headers newest first, ids for the year jump', (n) => {
    const rows = Array.from({ length: n }, (_, i) => row(i, `${i < n / 2 ? 2026 : 2025}-${String(12 - (i % 12)).padStart(2, '0')}-10`));
    wrap(<PastFullList rows={rows} />);
    expect(screen.queryAllByTestId('past-full-row')).toHaveLength(n);
    if (n === 0) return expect(screen.queryByTestId('past-full-list')).toBeNull();
    for (const h of screen.getAllByTestId('past-month-header')) expect(h.id).toMatch(/^past-\d{4}-\d{2}$/);
  });
  it('rows show weekday, date, name, venue; no venue means no venue line', () => {
    wrap(<PastFullList rows={[row(1, '2026-12-06'), row(2, '2026-12-05')]} />);
    const [a, b] = screen.getAllByTestId('past-full-row');
    expect(a.textContent).toContain('Sunday');
    expect(a.textContent).toContain('6 Dec');
    expect(a.textContent).toContain('Casa Bachata');
    expect(b.textContent).not.toContain('Casa Bachata');
    expect(a.getAttribute('href')).toBe('/event/1');
  });
});
