// @vitest-environment jsdom
/**
 * calendarNoGoing: the calendar list shows no going number and asks for none
 * (owner decision 2026-12-18). Live, cancelled and past nights render as before.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { CalendarEventItem } from '../calendarUtils';

vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-10-01' }));
const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

import { CalendarListView } from '../CalendarListView';

const ev = (over: Partial<CalendarEventItem> = {}): CalendarEventItem => ({
  id: 'e1', date: 14, month: 9, year: 2026,
  startDate: new Date(2026, 9, 14, 20), endDate: new Date(2026, 9, 14, 23),
  instanceDateIso: '2026-10-14', type: 'parties', isFestival: false, hasParty: true, hasClass: false,
  title: 'Friday Social', startTime: '20:00', endTime: '23:00', venueName: 'The Venue',
  eventLink: '/event/e1', coverImageUrl: null, isCancelled: false, cancellationReasonLabel: null,
  timeTbc: false, ...over,
});

beforeEach(() => {
  rpc.mockReset();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-01T12:00:00Z') });
});
afterEach(cleanup);

describe('calendarNoGoing', () => {
  it.each([
    ['live', { }],
    ['cancelled', { isCancelled: true }],
    ['past', { startDate: new Date(2026, 8, 3, 20), endDate: new Date(2026, 8, 3, 23), month: 8, date: 3, instanceDateIso: '2026-09-03' }],
  ])('%s night renders with no going chip and no going request', (_n, over) => {
    // Even a stale goingCount on the row must not render.
    const e = { ...ev(over as Partial<CalendarEventItem>), goingCount: 7 } as CalendarEventItem;
    const { container } = render(
      <MemoryRouter>
        <CalendarListView currentMonth={(over as { month?: number }).month ?? 9} currentYear={2026}
          selectedCategory="all" events={[e]} onClearFilters={() => {}} citySlug="london" />
      </MemoryRouter>,
    );
    expect(screen.getByText('Friday Social')).toBeTruthy();
    expect(container.textContent).not.toMatch(/\bgoing\b/i);
    expect(rpc).not.toHaveBeenCalled();
  });
});
