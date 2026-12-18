// @vitest-environment jsdom
// pause-until W7: on a paused series the hero date tile shows the back-on date the banner names.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DateBlock, backOnDateParts, tileBackOn } from '@/modules/event-page/bento/blocks/DateBlock';
import { backOnLongLabel, shareDateLabel } from '@/modules/event-page/bento/EventPausedBanner';
import { asWallClock } from '@/lib/time/wallClock';
import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';

// Prod shape: paused series, the page resolves to its LAST PAST night (Wed 9 Dec 2026).
const lastNight = (o: Partial<EventPageSnapshotOccurrence> = {}): EventPageSnapshotOccurrence => ({
  occurrenceId: 'occ-last',
  startsAt: asWallClock('2026-12-09T19:00:00Z'),
  endsAt: asWallClock('2026-12-09T23:00:00Z'),
  localDate: asWallClock('2026-12-09T19:00:00Z'),
  timezone: 'Europe/London',
  isCancelled: false,
  cancellationReasonLabel: null,
  isLive: false,
  isPast: true,
  isUpcoming: false,
  lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
  ...o,
});

const tile = () => screen.getByText(/^\d{1,2}$/).parentElement!.textContent;

const renderPage = (pauseUntil: boolean, isPaused: boolean, backOn: string | null, occ = lastNight(), isEnded = false) =>
  render(<DateBlock occurrence={occ} isEnded={isEnded} backOn={tileBackOn(pauseUntil, isPaused, backOn)} />);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-16T12:00:00Z'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('hero date tile on a paused page', () => {
  it('flag ON, paused, back-on date: shows WEDNESDAY / 20 / JANUARY', () => {
    renderPage(true, true, '2027-01-20');
    expect(tile()).toBe('WEDNESDAY20JANUARY');
  });
  it('flag OFF: the last past night, exactly as today', () => {
    renderPage(false, true, '2027-01-20');
    expect(tile()).toBe('WEDNESDAY9DECEMBER');
  });
  it('flag ON, paused with no back-on date: the last night', () => {
    renderPage(true, true, null);
    expect(tile()).toBe('WEDNESDAY9DECEMBER');
  });
  it('flag ON, back-on in the past: the last night, not dimmed or struck', () => {
    const { container } = renderPage(true, true, '2026-12-15');
    expect(tile()).toBe('WEDNESDAY9DECEMBER');
    expect(container.querySelector('.line-through')).toBeNull();
    // Not dimmed: the day keeps the mockup's #d8ccb0, never the muted #a59474.
    expect(screen.getByText('9').getAttribute('style')).toContain('rgb(216, 204, 176)');
  });
  it('back-on today counts (London)', () => {
    renderPage(true, true, '2026-12-16');
    expect(tile()).toBe('WEDNESDAY16DECEMBER');
  });
  it('not paused: a stray backOn never reaches the tile', () => {
    renderPage(true, false, '2027-01-20');
    expect(tile()).toBe('WEDNESDAY9DECEMBER');
  });
  it('cancelled and ended paths keep their own night', () => {
    renderPage(true, true, '2027-01-20', lastNight({ isCancelled: true }));
    expect(screen.getByTestId('date-cancelled-badge')).toBeTruthy();
    expect(tile()).toBe('WEDNESDAY9DECEMBERCancelled');
    cleanup();
    renderPage(true, true, '2027-01-20', lastNight(), true);
    expect(screen.getByTestId('date-ended-badge')).toBeTruthy();
    expect(tile()).toBe('WEDNESDAY9DECEMBEREnded');
  });
  it('same three lines and sizes as today', () => {
    renderPage(true, true, '2027-01-20');
    expect(screen.getByText('WEDNESDAY').className).toContain('text-[9px]');
    expect(screen.getByText('20').className).toContain('text-[24px]');
    expect(screen.getByText('JANUARY').className).toContain('text-[9px]');
  });
  it('invalid strings fall back to the last night', () => {
    for (const v of ['', 'soon', '2027-02-30', '2027-01-20T00:00:00Z']) {
      renderPage(true, true, v);
      expect(tile()).toBe('WEDNESDAY9DECEMBER');
      cleanup();
    }
  });
});

describe('backOnDateParts: London date, no day shift', () => {
  it('BST: 2026-07-01 stays Wednesday 1 July (now in BST, late evening)', () => {
    const now = new Date('2026-06-30T23:30:00Z'); // 00:30 BST on 1 July in London
    const p = backOnDateParts('2026-07-01', now)!;
    expect([p.startWeekday, p.startDay, p.startMonth]).toEqual(['WEDNESDAY', '1', 'JULY']);
  });
  it('winter: 2027-01-20 is Wednesday 20 January', () => {
    const p = backOnDateParts('2027-01-20', new Date('2026-12-16T23:59:00Z'))!;
    expect([p.startWeekday, p.startDay, p.startMonth]).toEqual(['WEDNESDAY', '20', 'JANUARY']);
    expect(p.isMultiDay).toBe(false);
  });
  it('today is the London day: 00:30 BST on 1 July already counts 1 July as today', () => {
    expect(backOnDateParts('2026-06-30', new Date('2026-06-30T23:30:00Z'))).toBeNull();
  });
});

describe('backOnLongLabel BST', () => {
  it('2026-07-01 reads Wed 1 Jul with no shift', () => {
    expect(backOnLongLabel('2026-07-01', new Date('2026-06-30T23:30:00Z'))).toMatch(/^Wed 1 Jul/);
  });
  it('the tile and the banner name the same day', () => {
    const now = new Date('2026-12-16T12:00:00Z');
    const p = backOnDateParts('2027-01-20', now)!;
    expect(backOnLongLabel('2027-01-20', now)).toBe('Wed 20 Jan 2027');
    expect(`${p.startWeekday.slice(0, 3)} ${p.startDay} ${p.startMonth.slice(0, 3)}`).toBe('WED 20 JAN');
  });
});

describe('shareDateLabel (what a paused page shares)', () => {
  const now = new Date('2026-12-16T12:00:00Z');
  const last = 'Wed 9 Dec';
  it.each([
    [true, true, '2027-01-27', 'Back on Wed 27 Jan 2027'],
    [true, true, null, null],
    [true, true, '2026-12-01', null],
    [true, false, '2027-01-27', last],
    [false, true, '2027-01-27', last],
  ] as const)('flag %s paused %s backOn %s', (flag, paused, backOn, want) => {
    expect(shareDateLabel(flag, paused, backOn, last, now)).toBe(want);
  });
});
