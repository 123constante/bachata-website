// @vitest-environment jsdom
/**
 * B4 / B5: "could not load" is not "nothing on".
 * Every calendar-events list runs its REAL query here; only the network read is mocked.
 */
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ city: 'london-gb', events: vi.fn() }));
vi.mock('@/integrations/supabase/eventRpcs', async (orig) => ({ ...(await orig<object>()), getCalendarEvents: h.events }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: h.city }) }));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-10-01' }));
vi.mock('@/components/listing/LazyEmptyCityNote', () => ({ default: () => <p>Coming soon</p> }));

import { EventCalendar } from '@/components/EventCalendar';
import { DayDetailModal } from '@/components/calendar/DayDetailModal';
import { CalendarPanel } from '@/modules/home-map/cards/CalendarPanel';
import { loadFailure } from '@/modules/home-map/cards/RetryNotice';
import type { UseMapListResult } from '@/modules/home-map/useMapList';
import LiveEventsSection from '@/components/seo/LiveEventsSection';
import ClassesTwoDoors from '@/components/seo/classes/ClassesTwoDoors';

let qc: QueryClient;
const show = (ui: ReactNode) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
const FALSE_EMPTY = /no (events|parties|classes|beginners slot|bachata)|nothing listed|none (yet|is listed)|coming soon|clear filters|\b0 (events|classes) (this|by)/i;
const text = () => document.body.textContent ?? '';
const retry = () => screen.findAllByRole('button', { name: 'Try again' });

const row = (over: object = {}) => ({
  event_id: 'c1', name: 'Tuesday Class', instance_date: '2026-10-14', occurrence_starts_at: '2026-10-14T19:00:00+00:00',
  has_class: true, has_party: false, class_start: '2026-10-14T19:00:00+00:00', location: 'Soho', key_times: { classes: { active: true, start: '19:00', end: '20:00' } }, ...over,
});
const panelState = {
  today: '2026-10-01', day: '2026-10-14', calendarDays: new Map(), listEvents: [], selected: null,
  setDay: () => {}, fromCard: () => {}, setHovered: () => {},
} as unknown as UseMapListResult;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-01T12:00:00Z') });
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  h.city = 'london-gb';
  h.events.mockReset().mockRejectedValue(new Error('Failed to fetch'));
});
afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
  vi.useRealTimers();
  window.localStorage.clear();
});

type Screen = { name: string; city?: string; view?: string; ui: () => ReactNode; open?: () => void };
const screens: Screen[] = [
  { name: 'Parties calendar, grid', ui: () => <EventCalendar citySlug="london-gb" defaultCategory="parties" /> },
  { name: 'Classes calendar, list', view: 'list', ui: () => <EventCalendar citySlug="london-gb" defaultCategory="classes" /> },
  { name: 'non-London calendar, list, All', view: 'list', city: 'bristol-gb', ui: () => <EventCalendar citySlug="bristol-gb" /> },
  {
    name: 'home Calendar tab day sheet', ui: () => <CalendarPanel state={panelState} />,
    open: () => fireEvent.click(screen.getByRole('button', { name: /15 Oct/ })),
  },
  { name: 'this-week section', ui: () => <LiveEventsSection heading="This week" serverTodayKey="2026-10-01" updatedLine={(n) => `${n} events this week`} /> },
  { name: 'classes two doors', ui: () => <ClassesTwoDoors serverTodayKey="2026-10-01" calendar={null} /> },
];

describe('B4: a failed calendar read says so, with Try again', () => {
  for (const offline of [false, true]) {
    it.each(screens)(`$name, ${offline ? 'no signal' : 'rejected'}`, async (s) => {
      if (offline) onlineManager.setOnline(false);
      if (s.city) h.city = s.city;
      if (s.view) window.localStorage.setItem('bachata-calendar-view', s.view);
      show(s.ui());
      s.open?.();
      await retry();
      expect(text()).not.toMatch(FALSE_EMPTY);
      expect(text()).toMatch(offline ? /No signal/ : /couldn\u2019t load events/);
    });
  }

  it('Try again reads again and draws the month', async () => {
    window.localStorage.setItem('bachata-calendar-view', 'list');
    show(<EventCalendar citySlug="london-gb" />);
    const [button] = await retry();
    h.events.mockResolvedValue([row()]);
    fireEvent.click(button);
    expect(await screen.findByText('Tuesday Class')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('a successful empty month still reads as empty', async () => {
    window.localStorage.setItem('bachata-calendar-view', 'list');
    h.events.mockResolvedValue([]);
    show(<EventCalendar citySlug="london-gb" />);
    expect(await screen.findByText(/No events found for/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('a failed refetch keeps the events on screen', async () => {
    window.localStorage.setItem('bachata-calendar-view', 'list');
    h.events.mockResolvedValue([row()]);
    show(<EventCalendar citySlug="london-gb" />);
    await screen.findByText('Tuesday Class');
    h.events.mockRejectedValue(new Error('Failed to fetch'));
    await act(async () => { await qc.refetchQueries(); });
    expect(qc.getQueryCache().getAll()[0].state.status).toBe('error');
    expect(screen.getByText('Tuesday Class')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });
});

describe('loadFailure (every list, and the home feed, ask this)', () => {
  it.each([
    ['loading', { fetchStatus: 'fetching' }, null],
    ['no city yet (read switched off)', { fetchStatus: 'idle' }, null],
    ['empty answer', { data: [], fetchStatus: 'idle' }, null],
    ['failed', { isError: true, fetchStatus: 'idle' }, 'error'],
    ['paused, no signal', { fetchStatus: 'paused' }, 'offline'],
    ['failed refetch over rows', { data: [1], isError: true, fetchStatus: 'idle' }, null],
    ['paused refetch over rows', { data: [1], fetchStatus: 'paused' }, null],
  ])('%s', (_n, q, want) => { expect(loadFailure(q)).toBe(want); });
});

describe('B5: the day sheet opens on the calendar tab', () => {
  const activeTab = () => within(screen.getByRole('dialog')).getAllByRole('tab').find((t) => t.getAttribute('aria-selected') === 'true')?.textContent;
  const sheet = (day: number | null, cat: 'all' | 'parties' | 'classes') => (
    <MemoryRouter>
      <DayDetailModal selectedDay={day} currentMonth={9} currentYear={2026} parentCategory={cat} events={[]} onClose={() => {}} onChangeDate={() => {}} />
    </MemoryRouter>
  );

  it('follows the calendar tab, keeps a tab picked inside while stepping days, and forgets it on close', () => {
    const { rerender } = render(sheet(null, 'parties'));
    rerender(sheet(null, 'classes'));
    rerender(sheet(14, 'classes'));
    expect(activeTab()).toMatch(/^Classes/);
    fireEvent.click(screen.getByRole('tab', { name: /^All/ }));
    rerender(sheet(15, 'classes'));
    expect(activeTab()).toMatch(/^All/);
    rerender(sheet(null, 'classes'));
    rerender(sheet(16, 'classes'));
    expect(activeTab()).toMatch(/^Classes/);
  });

  it('on /parties, Classes then a class day shows the class', async () => {
    h.events.mockResolvedValue([row()]);
    show(<EventCalendar citySlug="london-gb" defaultCategory="parties" />);
    fireEvent.click(await screen.findByRole('button', { name: /Classes/ }));
    fireEvent.click(await screen.findByRole('button', { name: '14 October 2026, view events' }));
    expect(within(screen.getByRole('dialog')).getByText('Tuesday Class')).toBeTruthy();
  });
});
