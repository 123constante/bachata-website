// Festival Map -- shared "Calendar" panel: a month grid with category dots.
// Tap a day to open the DayDetailModal (same rich view as the /parties page).
// New UI (not the exempt DayDetailModal) so density rules apply. Used by both the
// home shell's Calendar tab (HomeMapShell), lazily -- see the note there.

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { focusRing } from './controls';
import type { UseMapListResult } from '../useMapList';
import { buildMonthCells, formatDayLabel } from '../mapListDerivations';
import { isRemoteRow } from '../mapTypes';

import { CategoryDot, EventRow, EmptyState, RemoteFestivalRow } from './cards';
import { loadFailure } from './RetryNotice';
import { DayDetailModal } from '@/components/calendar/DayDetailModal';
import { useCalendarEvents } from '@/hooks/useCalendarEventsRpc';
import { transformCalendarEvents } from '@/components/calendar/calendarUtils';
import { useCity } from '@/contexts/CityContext';
import { londonMonthRangeUtc } from '@/lib/londonDate';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CalendarPanel({ state }: { state: UseMapListResult }) {
  // The London day, pinned to the server's for the first render (see useMapList).
  const today = state.today;
  const { citySlug } = useCity();
  const [modalOpen, setModalOpen] = useState(false);

  // GRID FIRST, on desktop too. This used to seed the soonest day with events
  // and OPEN THE DAY MODAL on mount, on desktop only, because the tall rail
  // looked empty with no day picked (audit #14). That rail is gone -- desktop
  // now stacks exactly as mobile does -- so the argument for it has gone with
  // it, and what remains is a modal that opens itself before anyone asks for
  // anything. Tapping the Calendar tab now lands on the month grid at every
  // viewport, and a day modal only ever opens because someone picked a day.
  //
  // DayDetailModal itself is NOT touched: it is on CLAUDE.md's
  // density-exclusion list. This deletes the auto-open, not the modal.

  // View month: seed from the selected day, else the current month.
  const [view, setView] = useState(() => {
    const seed = state.day ?? today;
    const m = /^(\d{4})-(\d{2})/.exec(seed);
    return m ? { y: Number(m[1]), m: Number(m[2]) - 1 } : { y: 2026, m: 0 };
  });

  const step = (delta: number) => {
    setView((v) => {
      const d = new Date(v.y, v.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };

  const grid = buildMonthCells(view.y, view.m, state.calendarDays, today, state.day);

  // Fetch rich event data for the displayed month (powers DayDetailModal).
  // London month bounds (see londonMonthRangeUtc): a browser-local 23:59:59 end
  // dropped the month's last day from the day sheet. The end is padded one day
  // because get_calendar_events_v2 cuts range_end at a DATE in the city's (or
  // festival's) own timezone: west of London, the London month end is still the
  // last day there, and it would be excluded again. The sheet filters by day, so
  // the extra day's rows are never shown in this month.
  const { rangeStart, rangeEnd } = useMemo(() => {
    const { start, end } = londonMonthRangeUtc(view.y, view.m);
    return { rangeStart: start, rangeEnd: new Date(end.getTime() + 86_400_000) };
  }, [view.y, view.m]);
  const eventsQuery = useCalendarEvents({
    rangeStart,
    rangeEnd,
    citySlug,
    // Load-bearing: the shared Rpc hook fetches ALL cities on a null city; the
    // guard keeps a city-scoped panel from rendering the whole country.
    enabled: Boolean(citySlug),
    // Interactive UI -- keep the 5-min freshness the deleted hook had, not the
    // shared hook's 1h ISR default.
    staleTime: 1000 * 60 * 5,
  });
  const { data: rawEvents = [], isLoading: eventsLoading } = eventsQuery;
  const allItems = transformCalendarEvents(rawEvents);

  // Day number extracted from "YYYY-MM-DD" for DayDetailModal (view tracks month/year).
  const modalDay: number | null = (() => { if (!state.day) return null; const d = parseInt(state.day.slice(8, 10), 10); return d >= 1 ? d : null; })();

  const handleDateClick = (date: string, isSelected: boolean) => {
    if (isSelected) {
      setModalOpen(false);
      state.setDay(null);
    } else {
      state.setDay(date);
      setModalOpen(true);
    }
  };

  const handleClose = () => {
    setModalOpen(false);
    state.setDay(null);
  };

  // Keep view month in sync when modal's prev/next nav crosses a month boundary.
  const handleChangeDate = (newDate: Date) => {
    // newDate is a LOCAL-calendar Date (new Date(y, m, d) from DayDetailModal);
    // key it from its local parts. toISOString() reads the UTC calendar, which
    // is the PREVIOUS day for local-midnight Dates during BST — "next day"
    // used to re-select the same day all summer.
    const key = `${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, '0')}-${String(newDate.getDate()).padStart(2, '0')}`;
    state.setDay(key);
    setView({ y: newDate.getFullYear(), m: newDate.getMonth() });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="Previous month"
          className={cn('rounded-lg p-2 text-muted-foreground hover:text-foreground', focusRing)}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="text-sm font-bold">{grid.label}</span>
        <button
          type="button"
          onClick={() => step(1)}
          aria-label="Next month"
          className={cn('rounded-lg p-2 text-muted-foreground hover:text-foreground', focusRing)}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {DOW.map((d) => (
          <span key={d} className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            {d}
          </span>
        ))}
        {grid.weeks.flat().map((cell, i) =>
          cell.date == null ? (
            <span key={`b${i}`} aria-hidden="true" />
          ) : cell.isPast && cell.cats.length === 0 ? (
            <span
              key={cell.date}
              aria-hidden="true"
              className="flex aspect-square items-center justify-center rounded-lg text-xs font-bold text-muted-foreground/40"
            >
              {cell.day}
            </span>
          ) : (
            <button
              key={cell.date}
              type="button"
              onClick={() => handleDateClick(cell.date!, cell.isSelected)}
              aria-label={`${formatDayLabel(cell.date)}${cell.cats.length ? ', has events' : ''}${cell.isToday ? ', today' : ''}`}
              aria-pressed={cell.isSelected}
              className={cn(
                'relative flex aspect-square flex-col items-center justify-center rounded-lg text-xs',
                focusRing,
                cell.isSelected
                  ? 'bg-primary text-white'
                  : cell.cats.length
                    ? 'bg-muted/50 hover:bg-muted'
                    : 'text-muted-foreground',
                cell.isToday && !cell.isSelected ? 'ring-1 ring-primary' : '',
              )}
            >
              <span className="font-bold">{cell.day}</span>
              {cell.cats.length > 0 && (
                <span className="mt-0.5 flex gap-0.5">
                  {cell.cats.slice(0, 3).map((c) => (
                    <CategoryDot key={c} category={c} className="h-1 w-1" />
                  ))}
                </span>
              )}
            </button>
          ),
        )}
      </div>

      {state.day && !modalOpen ? (
        <div className="space-y-1">
          <div className="flex items-center justify-between px-1 pt-1">
            <span className="text-sm font-bold">{formatDayLabel(state.day)}</span>
            <button
              type="button"
              onClick={handleClose}
              className="text-xs font-bold text-primary"
            >
              Clear
            </button>
          </div>
          {state.listEvents.length === 0 ? (
            <EmptyState>Nothing listed for this day yet.</EmptyState>
          ) : (
            state.listEvents.map((e) =>
              isRemoteRow(e) ? (
                <RemoteFestivalRow key={e.occurrence_id} event={e} />
              ) : (
                <EventRow
                  key={e.occurrence_id}
                  event={e}
                  selected={state.selected === e.occurrence_id}
                  onSelect={state.fromCard}
                  onHover={state.setHovered}
                  today={today}
                />
              )
            )
          )}
        </div>
      ) : !state.day ? (
        <p className="px-1 pt-1 text-center text-sm text-primary">
          Tap a date to see what&rsquo;s on &middot; the map updates too.
        </p>
      ) : null}

      <DayDetailModal
        selectedDay={modalOpen && modalDay !== null ? modalDay : null}
        currentMonth={view.m}
        currentYear={view.y}
        parentCategory="all"
        events={allItems}
        onClose={handleClose}
        onChangeDate={handleChangeDate}
        eventsLoading={eventsLoading}
        eventsFailed={loadFailure(eventsQuery)}
        onRetry={() => void eventsQuery.refetch()}
      />
    </div>
  );
}
