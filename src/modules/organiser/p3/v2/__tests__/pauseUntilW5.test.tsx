// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-15' }));
import { longDay, pausedEveryLine, pausePicks } from '../eventStatusModel';
import { PauseUntilSheet } from '../EventStatusSheets';
import { PausedCard } from '../PausedCard';
import { EventPausedBanner, backOnLongLabel } from '@/modules/event-page/bento/EventPausedBanner';

/** pause-until W5: the ONE year rule and every place a pause date is printed (mockup v4). */
afterEach(cleanup);
const TODAY = '2026-12-15';

describe('longDay year rule', () => {
  it.each([
    ['same year, a week on: no year', '2026-12-22', TODAY, 'Tue 22 Dec'],
    ['today: no year', TODAY, TODAY, 'Tue 15 Dec'],
    ['next year, five weeks on: year', '2027-01-20', TODAY, 'Wed 20 Jan 2027'],
    ['Dec 31 to Jan 1: year', '2027-01-01', '2026-12-31', 'Fri 1 Jan 2027'],
    ['same year, exactly 183 days on: no year', '2026-07-03', '2026-01-01', 'Fri 3 Jul'],
    ['same year, 184 days on: year', '2026-07-04', '2026-01-01', 'Sat 4 Jul 2026'],
    ['leap day, near: no year', '2028-02-29', '2028-02-01', 'Tue 29 Feb'],
    ['leap day counts as a day: 183 on is no year', '2028-08-01', '2028-01-31', 'Tue 1 Aug'],
    ['leap day counts as a day: 184 on is year', '2028-08-02', '2028-01-31', 'Wed 2 Aug 2028'],
    ['a past year prints its year', '2025-12-01', TODAY, 'Mon 1 Dec 2025'],
  ])('%s', (_n, key, today, want) => expect(longDay(key, today)).toBe(want));
});

describe('public banner', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-15T12:00:00Z')); });
  afterEach(() => { vi.useRealTimers(); });
  const OLD = 'Check back later or follow the organiser for updates.';
  const banner = () => screen.getByTestId('event-paused-banner').textContent;

  it('flag OFF: words and chip unchanged, no year', () => {
    render(<EventPausedBanner backOn="2027-01-20" />);
    expect(banner()).toBe('On hiatus — no upcoming datesBack on Wed 20 Jan.PAUSED');
  });
  it('flag ON with a date: one bold line, no chip, year by the rule', () => {
    render(<EventPausedBanner backOn="2027-01-20" pauseUntil />);
    expect(banner()).toBe('On hiatus · PAUSEDBack on Wed 20 Jan 2027.');
  });
  it('flag ON same year: no year', () => {
    render(<EventPausedBanner backOn="2026-12-23" pauseUntil />);
    expect(banner()).toBe('On hiatus · PAUSEDBack on Wed 23 Dec.');
  });
  it('flag ON null and past: old second line', () => {
    render(<EventPausedBanner backOn={null} pauseUntil />);
    render(<EventPausedBanner backOn="2026-12-14" pauseUntil />);
    expect(screen.getAllByText(OLD)).toHaveLength(2);
    expect(backOnLongLabel('2026-12-14', new Date('2026-12-15T12:00:00Z'))).toBeNull();
  });
});

const NIGHTS = ['2026-12-16', '2026-12-23', '2026-12-30', '2027-01-06', '2027-01-13', '2027-01-20'];
const mkWs = (rule: unknown) => ({
  series: { id: 's1', name: 'Coco Loco', version: 4, lifecycle_status: 'paused', removed_dates: [], format: 'recurring', recurrence_rule: rule },
  dates: NIGHTS.map((d, i) => ({ id: `o${i}`, occurrence_date: d, lifecycle_status: 'scheduled' })),
  backOn: '2027-01-20',
}) as unknown as EventWorkspace;
const RULE = { mode: 'weekly', weekdays: [3], interval: 1 };

describe('paused card header', () => {
  const mount = (rule: unknown) => render(<QueryClientProvider client={new QueryClient()}>
    <PausedCard ws={mkWs(rule)} saveNow={vi.fn() as never} onResume={vi.fn()} /></QueryClientProvider>);
  it('name, then Every <weekday> · Paused from the weekly rule', () => {
    mount(RULE);
    expect(screen.getByTestId('paused-header').textContent).toBe('Coco LocoEvery Wednesday \u00b7 Paused');
    expect(pausedEveryLine(mkWs(RULE).series)).toBe('Every Wednesday \u00b7 Paused');
    expect(screen.getByTestId('paused-head').textContent).toBe('Paused, back Wed 20 Jan 2027');
  });
  it('no weekly rule: just Paused', () => {
    mount(null);
    expect(screen.getByTestId('paused-every').textContent).toBe('Paused');
  });
});

describe('sheet labels', () => {
  it('quick picks: same-year subs without a year, 1 month with one (mockup back-on.json)', () => {
    render(<PauseUntilSheet name="Coco Loco" nights={NIGHTS} today={TODAY} busy={false} failure={null} onClose={vi.fn()} onConfirm={vi.fn()} onClearFailure={vi.fn()} />);
    const subs = screen.getAllByTestId('evs-quick').map((b) => b.textContent);
    expect(subs).toEqual(['1 weekWed 23 Dec', '2 weeksWed 30 Dec', '1 monthWed 20 Jan 2027']);
    expect(pausePicks(NIGHTS, TODAY).map((p) => p.date)).toEqual(['2026-12-23', '2026-12-30', '2027-01-20']);
    fireEvent.click(screen.getAllByTestId('evs-quick')[2]);
    expect(screen.getByTestId('evs-back-on-box').textContent).toContain('Back on Wed 20 Jan 2027');
  });
  it('blocked list and title carry the year by the same rule', () => {
    const { rerender } = render(<PauseUntilSheet name="C" nights={NIGHTS} today={TODAY} busy={false} failure={null} onClose={vi.fn()} onConfirm={vi.fn()} onClearFailure={vi.fn()} />);
    fireEvent.click(screen.getAllByTestId('evs-quick')[2]);
    fireEvent.click(screen.getByTestId('evs-confirm'));
    rerender(<PauseUntilSheet name="C" nights={NIGHTS} today={TODAY} busy={false} failure={{ text: 'pause_blocked_by_bookings [{"date":"2026-12-16","occurrence_id":"a"},{"date":"2027-01-13","occurrence_id":"b"}]', network: false }} onClose={vi.fn()} onConfirm={vi.fn()} onClearFailure={vi.fn()} />);
    expect(screen.getByTestId('evs-blocked-head').textContent).toBe('2 dates before 20 Jan 2027 have people booked');
    expect([...screen.getByTestId('evs-blocked-nights').querySelectorAll('li')].map((l) => l.textContent)).toEqual(['Wed 16 Dec', 'Wed 13 Jan 2027']);
  });
});
