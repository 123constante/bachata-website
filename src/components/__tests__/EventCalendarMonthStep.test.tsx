// @vitest-environment jsdom
/**
 * P673: the month buttons move exactly one month, whatever day of the month the
 * calendar is holding. Drives the real EventCalendar; only its data is mocked.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const data = vi.hoisted(() => ({ rows: [] as Array<Record<string, unknown>> }));
vi.mock('@/hooks/useCalendarEventsRpc', () => ({
  useCalendarEvents: () => ({ data: data.rows, isLoading: false }),
}));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london' }) }));

import { EventCalendar } from '../EventCalendar';

const open = (today: string, eventDays: string[] = []) => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${today}T12:00:00`) });
  data.rows = eventDays.map((day, i) => ({ event_id: `e${i}`, instance_date: day, name: 'Social' }));
  render(<MemoryRouter><EventCalendar citySlug="london-gb" /></MemoryRouter>);
};
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const next = () => tap('Next month');
const prev = () => tap('Previous month');
const title = () => screen.getByRole('heading', { level: 3 }).textContent;
const prevDisabled = () =>
  (screen.getByRole('button', { name: 'Previous month' }) as HTMLButtonElement).disabled;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.localStorage.clear();
});

describe('EventCalendar month step', () => {
  it.each([
    ['2026-01-31', 'February 2026'],
    ['2028-01-31', 'February 2028'],
  ])('on %s, Next shows %s', (today, month) => {
    open(today);
    next();
    expect(title()).toBe(month);
  });

  it('crosses the year forwards and back', () => {
    open('2026-12-31');
    next();
    expect(title()).toBe('January 2027');
    prev();
    expect(title()).toBe('December 2026');
  });

  it('Next twice then Previous once lands on the month just before', () => {
    open('2026-01-31');
    next();
    next();
    prev();
    expect(title()).toBe('February 2026');
  });

  it('disables Previous on the current month only', () => {
    open('2026-01-31');
    expect(prevDisabled()).toBe(true);
    next();
    expect(prevDisabled()).toBe(false);
  });

  it('Next is one month after the day sheet reached the 31st', () => {
    open('2026-01-15', ['2026-01-30']);
    tap('30 January 2026, view events');
    tap(/^Next day,/);
    fireEvent.click(screen.getByLabelText('Close'));
    expect(title()).toBe('January 2026');
    next();
    expect(title()).toBe('February 2026');
  });

  it('Previous is one month after the day sheet reached the 31st', () => {
    open('2026-01-15', ['2026-03-30']);
    next();
    next();
    tap('30 March 2026, view events');
    tap(/^Next day,/);
    fireEvent.click(screen.getByLabelText('Close'));
    expect(title()).toBe('March 2026');
    prev();
    expect(title()).toBe('February 2026');
  });
});
