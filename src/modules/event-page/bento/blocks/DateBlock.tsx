import { BentoTile } from '@/modules/event-page/bento/BentoTile';
import { BLOCK_COLORS, BLOCK_TITLES } from '@/modules/event-page/bento/BentoGrid';
import { buildDateLabel, type DateLabelParts } from '@/modules/event-page/bento/utils/multiDay';
import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';
import { publicCancelReason } from '@/lib/cancelLabel';
import { keyToUtcNoon } from '@/lib/londonDate';
import { liveBackOn } from '@/modules/event-page/bento/EventPausedBanner';

/** pause-until W7: the tile parts for a paused series' back-on date ("WEDNESDAY / 20 / JANUARY"),
 *  or null unless `liveBackOn`, the banner's rule too, so they never disagree. The key is
 *  anchored at UTC noon and formatted in UTC, so neither BST nor the machine zone can shift the day. */
export const backOnDateParts = (backOn: string | null | undefined, now: Date = new Date()): DateLabelParts | null => {
  const key = liveBackOn(backOn, now);
  if (!key) return null;
  const d = new Date(keyToUtcNoon(key));
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(d);
  return {
    isMultiDay: false,
    startWeekday: fmt({ weekday: 'long' }).toUpperCase(),
    startDay: fmt({ day: 'numeric' }),
    startMonth: fmt({ month: 'long' }).toUpperCase(),
    endWeekday: null,
    endDay: null,
    endMonth: null,
  };
};

/** pause-until W7 gate, the one place it lives: the back-on date reaches the tile only with
 *  flags.pauseUntil on AND the page paused. Anything else = null = today's tile, byte for byte. */
export const tileBackOn = (pauseUntil: boolean, isPaused: boolean, backOn: string | null | undefined): string | null =>
  pauseUntil && isPaused ? backOn ?? null : null;

// The round 2 mockup's colours (screen-check.event-r2): labels #a59474, day number #d8ccb0.
const MUTED = '#a59474';

type DateBlockProps = {
  occurrence: EventPageSnapshotOccurrence | null;
  /** Series-termination arc P4: the SERIES has stopped for good. Distinct from
   *  a past date on a series that still runs, which gets no treatment here. */
  isEnded?: boolean;
  /** pause-until W7: the paused series' back-on date (YYYY-MM-DD). The caller passes it only when
   *  flags.pauseUntil is on AND the page is paused; absent, past or invalid = today's tile. */
  backOn?: string | null;
  /** A repeating event with nothing coming: the tile says so instead of "TBA". */
  noDate?: boolean;
  /** A course with nothing left says "Finished", not "No date announced yet". */
  isCourse?: boolean;
  onClick?: () => void;
};

export const DateBlock = ({ occurrence, isEnded = false, backOn = null, noDate = false, isCourse = false, onClick }: DateBlockProps) => {
  if (noDate) {
    return (
      <BentoTile title={BLOCK_TITLES.date} color={BLOCK_COLORS.date}>
        <div className="flex flex-1 items-center justify-center text-center text-[11px]" style={{ color: MUTED }} data-testid="date-none">
          {isCourse && isEnded ? 'Finished' : 'No date announced yet'}
        </div>
      </BentoTile>
    );
  }
  const isCancelled = !!occurrence?.isCancelled;
  // The ended and cancelled paths keep their own night: the back-on date only
  // replaces the plain "last past night" tile.
  const backOnParts = isCancelled || isEnded ? null : backOnDateParts(backOn);
  const label = backOnParts ?? buildDateLabel(occurrence);
  const cancelReason = isCancelled ? publicCancelReason(occurrence?.cancellationReasonLabel) : null;
  // Both states dim the date; only a cancellation strikes it through. An ended
  // series' final night DID happen -- striking it out would say it did not.
  //
  // Which night this is changed with P4c: occurrence_effective for an ended
  // series now resolves from the stored ended_on (the LAST night), where it used
  // to fall through to the future-first featured helper and land on the
  // FIRST-ever night. So this tile is the closing date, and the record card
  // above carries the full run.
  // Dimmed by COLOUR, not opacity: the weekday and month already sit on
  // --bento-fg-muted, the contrast floor (see src/index.css), so the day number
  // drops to it too and nothing goes under AA.
  const dim = isCancelled || isEnded;
  const dateText = isCancelled ? 'line-through' : '';

  return (
    <BentoTile title={BLOCK_TITLES.date} color={BLOCK_COLORS.date} onClick={onClick}>
      {label ? (
        <div
          className="flex h-full w-full flex-1 flex-col items-center justify-center text-center"
          // Desaturate rather than recolour: the tile keeps its own accent token,
          // so this stays correct if BLOCK_COLORS.date ever changes.
          style={isEnded ? { filter: 'saturate(0.35)' } : undefined}
          data-testid={isEnded ? 'date-ended' : undefined}
        >
          {/* Full weekday name on its own line so long names like "WEDNESDAY"
              don't overflow when paired with the day number. */}
          <div
            className={`text-[9px] font-bold uppercase leading-[1.35] tracking-[0.08em] ${dateText}`}
            style={{ color: MUTED }}
          >
            {label.startWeekday}
          </div>
          {/* Day number is now the prominent element — matches the universal
              calendar-icon pattern (weekday top, big day, month bottom). */}
          <div
            className={`text-[24px] font-extrabold leading-[1.1] ${dateText}`}
            style={{ color: dim ? MUTED : '#d8ccb0' }}
          >
            {label.startDay}
          </div>
          <div
            className={`text-[9px] font-bold uppercase leading-[1.35] tracking-[0.08em] ${dateText}`}
            style={{ color: MUTED }}
          >
            {label.startMonth}
          </div>
          {label.isMultiDay && label.endDay && !isCancelled && (
            <div
              className="mt-[3px] font-mono text-[8px] uppercase leading-[1.2] tracking-[0.12em]"
              style={{ color: MUTED }}
            >
              → {label.endWeekday} {label.endDay}
              {label.endMonth && label.endMonth !== label.startMonth ? ` ${label.endMonth}` : ''}
            </div>
          )}
          {/* Caps stack in the same order the banners do: ENDED above CANCELLED.
              A series can finish its run with its final night called off, and the
              cancelled cap is the only place the reason is shown. */}
          {(isEnded || isCancelled) && (
            <div className="mt-2 flex flex-col items-center gap-1">
              {isEnded && (
                <div
                  className="rounded-sm bg-slate-600 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-white"
                  data-testid="date-ended-badge"
                >
                  Ended
                </div>
              )}
              {isCancelled && (
                <div
                  className="rounded-sm bg-red-600 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-white"
                  data-testid="date-cancelled-badge"
                >
                  Cancelled
                </div>
              )}
              {cancelReason && (
                <div
                  className="text-[8px] font-semibold uppercase tracking-[0.1em]"
                  style={{ color: MUTED }}
                  data-testid="date-cancelled-reason"
                >
                  {cancelReason}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div
          className="flex flex-1 items-center justify-center text-[11px]"
          style={{ color: MUTED }}
        >
          TBA
        </div>
      )}
    </BentoTile>
  );
};
