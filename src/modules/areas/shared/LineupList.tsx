import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { shareSeries } from './teacherShare';
import { londonTodayKey } from '@/lib/londonDate';
import { eventHref } from '@/lib/seo/eventHref';
import { Card, EmptyState, GhostButton, ErrorState, SectionLabel, SkeletonRows, londonDateParts } from '@/modules/organiser/ui';
import type { LineupAppearance } from './areaApi';

const LINEUP_HEADING = "Where you're on the line-up";
export const LINEUP_EMPTY_TITLE = 'No line-ups yet';
export const LINEUP_EMPTY_BODY = 'When an organiser adds you to a line-up, it shows here.';
/** Series shown before "Show all N" (D32). */
const LINEUP_FIRST = 10;

export interface LineupSeries {
  seriesId: string;
  eventName: string;
  slug: string | null;
  /** The series' first row in server order: its soonest date. */
  next: LineupAppearance;
  moreDates: number;
}

/** One entry per series, in the order the server first names it (D32); never re-sorted. */
export function groupLineup(rows: LineupAppearance[]): LineupSeries[] {
  const bySeries = new Map<string, { g: LineupSeries; dates: Set<string> }>();
  for (const r of rows) {
    const s = bySeries.get(r.seriesId);
    if (s) s.dates.add(r.date);
    else bySeries.set(r.seriesId, { g: { seriesId: r.seriesId, eventName: r.eventName, slug: r.slug, next: r, moreDates: 0 }, dates: new Set([r.date]) });
  }
  // Two sessions on one date are one date.
  return [...bySeries.values()].map(({ g, dates }) => ({ ...g, moreDates: dates.size - 1 }));
}

function moreDatesLine(n: number): string {
  return n === 0 ? '' : n === 1 ? 'and 1 more date' : `and ${n} more dates`;
}

/** flags.facePhoto hold: the event link stays in place but does not leave (React 18 has no `inert` prop). Off: no attributes, as main. */
function holdProps(hold: boolean) {
  return hold ? { 'aria-disabled': true as const, tabIndex: -1, onClick: (e: MouseEvent) => e.preventDefault() } : {};
}

function SeriesRow({ g, today, shareable, hold }: { g: LineupSeries; today: string; shareable: boolean; hold: boolean }) {
  const inner = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{g.eventName}</span>
        <span className="block text-[13px] text-[var(--mut)]">
          {londonDateParts(g.next.date, today).label}
          {g.next.sessionTitle ? `, ${g.next.sessionTitle}` : ''}
        </span>
        {g.moreDates > 0 && <span className="block text-[13px] text-[var(--mut)]">{moreDatesLine(g.moreDates)}</span>}
      </span>
      {g.slug && !shareable && <ChevronRight aria-hidden="true" className="h-[20px] w-[20px] shrink-0 text-[var(--mut)]" />}
    </>
  );
  const cls = 'flex min-h-[56px] items-center gap-[12px] px-[16px] py-[10px]';
  // No slug: the series id is not a public event id, so a link would not open (D33).
  if (g.slug && shareable) {
    return (
      <div className="flex items-center pr-[4px]">
        <Link to={eventHref({ slug: g.slug, event_id: g.seriesId })} className="flex min-h-[56px] flex-1 min-w-0 items-center gap-[12px] py-[10px] pl-[16px]" data-testid="lineup-row" {...holdProps(hold)}>{inner}</Link>
        <button type="button" data-testid="lineup-share" aria-label={`Share ${g.eventName}`} onClick={() => shareSeries(g)} className="grid h-[44px] w-[44px] shrink-0 place-items-center text-[20px] text-[var(--ink)]">&#8599;</button>
      </div>
    );
  }
  return g.slug ? (
    <Link to={eventHref({ slug: g.slug, event_id: g.seriesId })} className={cls} data-testid="lineup-row" {...holdProps(hold)}>{inner}</Link>
  ) : (
    <div className={cls} data-testid="lineup-row">{inner}</div>
  );
}

export interface LineupListProps {
  status: 'pending' | 'error' | 'success';
  rows: LineupAppearance[] | undefined;
  onRetry(): void;
  retrying?: boolean;
  today?: string;
  /** Teacher share (flag teacherShare): a share icon beside each row that has a public link. */
  shareable?: boolean;
  /** flags.facePhoto: a photo on the same page is being checked or uploaded; the event links wait. */
  hold?: boolean;
}

/** Upcoming events that name this person in the programme, in server order (soonest first). */
export function LineupList({ status, rows, onRetry, retrying, today = londonTodayKey(), shareable = false, hold = false }: LineupListProps) {
  const [showAll, setShowAll] = useState(false);
  let body;
  if (status === 'pending') body = <SkeletonRows count={3} label="Loading your line-ups" />;
  else if (status === 'error') body = <ErrorState quiet onRetry={onRetry} retrying={retrying} testId="lineup-error" />;
  else if (!rows || rows.length === 0) body = <EmptyState testId="lineup-empty" title={LINEUP_EMPTY_TITLE} body={LINEUP_EMPTY_BODY} />;
  else {
    const series = groupLineup(rows);
    const shown = showAll ? series : series.slice(0, LINEUP_FIRST);
    body = (
      <div className="space-y-[8px]">
        <Card testId="lineup-list">
          {shown.map((g) => <SeriesRow key={g.seriesId} g={g} today={today} shareable={shareable} hold={hold} />)}
        </Card>
        {shown.length < series.length && (
          <GhostButton size="sm" testId="lineup-show-all" onClick={() => setShowAll(true)}>{`Show all ${series.length}`}</GhostButton>
        )}
      </div>
    );
  }
  return (
    <section aria-label={LINEUP_HEADING}>
      <SectionLabel>{LINEUP_HEADING}</SectionLabel>
      {body}
    </section>
  );
}
