import { Fragment, useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { optimizedImageUrl, srcWidthFor } from '@/lib/imageCdn';
import { emitProfileView } from '@/lib/profileViewEmit';
import { BentoTile } from '@/modules/event-page/bento/BentoTile';
import { wallClockDateKey } from '@/lib/time/wallClock';
import { useNoPage } from '@/modules/event-page/personHasPage';
import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';
import { courseLadderModel, type CourseLadderRow } from '@/modules/event-page/bento/blocks/courseLadderModel';
import type { CourseBookingView } from './courseBooking';
import { CourseBookingFacts } from './CourseBookingFacts';
import { NextCourseBox } from '@/modules/organiser/p3/new/course/nextrun/NextCourseBox';
import {
  formatDateLabel,
  formatTime,
  formatDuration,
  isOccurrenceToday,
} from '@/modules/event-page/bento/blocks/occurrenceFormat';

// Approach A -- Weeks Ladder. Renders a course's occurrences as a vertical
// Week 1..N progression: a connecting spine, numbered nodes, the next session
// pulsing, and past weeks dimmed. Used in place of the flat DatesBlock when
// event.type === 'course'.
//
// The arithmetic lives in courseLadderModel, not here: a cancelled night is
// unnumbered and does not count, so a four-date course with one night called
// off is a three-week course whose remaining weeks renumber. Deriving that from
// the array index -- which is what this file used to do -- got both answers
// wrong the moment anything was cancelled. Ordering is the snapshot RPC's.
//
// A cancelled row therefore shows a dot instead of a numbered node and reads
// "Cancelled" where the week number would be. It carries no Cancelled badge:
// the row already says so, in the slot the reader is looking at.
//
// Add next month: once a course carries a second block (blockNo >= 2 on any
// date) the rows read "Class n of N" per block, every upcoming class of every
// block stays listed in date order, and the past folds into one "Past classes
// (k)" button that opens dimmed rows. A course with one block (every blockNo
// missing/null/1) renders exactly as before: "Week n", no fold.

export type CourseTeacher = {
  id: string;
  name: string;
  avatarUrl: string | null;
  /** null = no public page to open. */
  href: string | null;
  profileType: string | null;
};

export type CourseSessionRow = {
  id: string;
  /** null = a default title ("Class", "Class 2"): only the teacher line shows. */
  title: string | null;
  teachers: CourseTeacher[];
};

/** A link to the teacher's page, or `plain` for someone without one. */
function TeacherPage({ t, eventId, className, label, plain, children }: { t: CourseTeacher; eventId: string | null; className: string; label?: string; plain: ReactNode; children: ReactNode }) {
  const noPage = useNoPage(t);
  return t.href && !noPage ? <Link to={t.href} onClick={() => openProfile(t, eventId)} aria-label={label} className={className}>{children}</Link> : <>{plain}</>;
}

const openProfile = (t: CourseTeacher, eventId: string | null) => {
  if (t.profileType === 'teacher' || t.profileType === 'dj' || t.profileType === 'dancer') {
    emitProfileView({ personId: t.id, profileType: t.profileType, context: 'course-card', eventId });
  }
};

/** "A", "A and B", "A, B and C". */
const joinWord = (i: number, n: number) => (i === 0 ? '' : i === n - 1 ? ' and ' : ', ');

type WeeksLadderBlockProps = {
  occurrences: EventPageSnapshotOccurrence[];
  currentOccurrenceId: string | null;
  level?: string | null;
  /** The next class's sessions (CourseCard builds them). None = no row. */
  sessions?: CourseSessionRow[];
  /** The server says the course is over. */
  courseFinished?: boolean;
  /** Prices and the joining line (courseBooking.ts decides them); absent = nothing typed. */
  booking?: Pick<CourseBookingView, 'prices' | 'join' | 'pay' | 'nextCourse'>;
  /** For profile-view tracking. */
  eventId?: string | null;
  /** Local dates (YYYY-MM-DD) of classes added to replace a cancelled one. */
  extraDates?: Set<string>;
};

const NO_DATES: Set<string> = new Set();

export const WeeksLadderBlock = ({
  occurrences,
  currentOccurrenceId,
  level,
  sessions = [],
  extraDates = NO_DATES,
  courseFinished = false,
  booking,
  eventId = null,
}: WeeksLadderBlockProps) => {
  const model = courseLadderModel(occurrences);
  const { rows, multiBlock } = model;
  const finished = model.finished || courseFinished;
  const going = rows.filter((r) => !r.isCancelled);
  const next = going.find((r) => r.isNext);
  // Per run: an earlier run's classes do not mean this one has started.
  const started = !!next && going.some((r) => r.isPast && r.blockNo === next.blockNo);
  const shortDate = (r: CourseLadderRow) =>
    new Date(`${wallClockDateKey(r.occurrence.localDate)}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  // One day-and-time line only when every class shares both; else each row shows its own.
  const weekdayOf = (r: CourseLadderRow) =>
    new Date(`${wallClockDateKey(r.occurrence.localDate)}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
  // "8 to 9:30 PM": drop ":00", and the first AM/PM when both match.
  const short = (t: string) => t.replace(':00', '');
  const hoursOf = (r: CourseLadderRow) => {
    if (r.occurrence.hasTimedSession === false) return '';
    const from = short(formatTime(r.occurrence.startsAt) ?? '');
    const to = r.occurrence.endsAt ? short(formatTime(r.occurrence.endsAt) ?? '') : '';
    return to ? `${from.slice(-2) === to.slice(-2) ? from.slice(0, -3) : from} to ${to}` : from;
  };
  const dayLine = going[0] ? `${weekdayOf(going[0])}s ${hoursOf(going[0])}`.trim() : '';
  const sameEveryClass = !!going[0] && going.every((r) => weekdayOf(r) === weekdayOf(going[0]) && hoursOf(r) === hoursOf(going[0]));
  const headline = rows.length > 0 && !going.length ? 'This course is cancelled' : finished || !next
    ? 'This course has finished'
    : started
      ? `Class ${next.weekNumber} of ${next.blockSize} is ${shortDate(next)}`
      : `Starts ${shortDate(next)}`;
  const pastRows = multiBlock ? rows.filter((r) => r.isPast) : [];
  const shownRows = multiBlock ? rows.filter((r) => !r.isPast) : rows;
  const pastId = useId();
  // A link straight to a past date opens the fold, so the highlighted row is on screen.
  const [pastOpen, setPastOpen] = useState(() =>
    pastRows.some((r) => r.occurrence.occurrenceId === currentOccurrenceId),
  );

  const renderRow = ({ occurrence: occ, weekNumber, blockSize, isNext, isPast, isCancelled }: CourseLadderRow) => {
    const isActive = occ.occurrenceId === currentOccurrenceId;
    const dimmed = isPast && !isActive;
    const dateLabel = formatDateLabel(occ);
    const time = formatTime(occ.startsAt);
    const duration = formatDuration(occ.startsAt, occ.endsAt);
    const today = isOccurrenceToday(occ);

    return (
      <Link
        key={occ.occurrenceId}
        to={`?occurrenceId=${occ.occurrenceId}`}
        replace // Back leaves the course for the list it came from, not the row tapped before.
        className="relative flex items-center gap-3 py-[9px]"
      >
        {/* Node -- numbered when the session is going ahead, a dot when not. */}
        <span className="relative z-[2] flex h-7 w-7 flex-none items-center justify-center">
          {isNext && (
            <span
              className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
              style={{ background: 'hsl(var(--bento-accent))' }}
              aria-hidden="true"
            />
          )}
          {isCancelled ? (
            <span
              className="relative flex h-7 w-7 items-center justify-center"
              aria-hidden="true"
            >
              <span
                className="h-[7px] w-[7px] rounded-full"
                style={{ background: 'hsl(var(--bento-fg-muted) / 0.55)' }}
              />
            </span>
          ) : (
            <span
              className="relative flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-extrabold"
              style={
                isNext
                  ? { background: 'hsl(var(--bento-accent))', color: 'hsl(var(--bento-surface))' }
                  : {
                      background: 'hsl(var(--bento-surface))',
                      // A past session fades its ring (non-text); its
                      // text stays on --bento-fg-muted, the contrast floor.
                      border: `2px ${dimmed ? 'dashed' : 'solid'} hsl(var(--bento-accent) / ${dimmed ? 0.1 : 0.18})`,
                      color: 'hsl(var(--bento-fg-muted))',
                    }
              }
            >
              {weekNumber}
            </span>
          )}
        </span>

        {/* Label */}
        <div className="flex flex-1 flex-col gap-[1px]">
          <span
            className="text-[12px] font-extrabold leading-none"
            style={{
              color: isCancelled
                ? 'rgba(248,113,113,0.7)'
                : isNext
                  ? 'hsl(var(--bento-fg))'
                  : 'hsl(var(--bento-fg-muted))',
            }}
          >
            {isCancelled ? 'Cancelled' : `Class ${weekNumber} of ${blockSize}`}
          </span>
          <span className="text-[9.5px] font-semibold" style={{ color: 'hsl(var(--bento-fg-muted))', textDecoration: isCancelled ? 'line-through' : 'none' }}>
            {dateLabel}
          </span>
          {extraDates.has(wallClockDateKey(occ.localDate) ?? '') && (
            <span className="mt-[3px] self-start rounded-[3px] border px-[4px] py-px text-[9px] font-extrabold uppercase tracking-[0.06em]" style={{ borderColor: 'hsl(var(--bento-accent))', color: 'hsl(var(--bento-accent))' }}>
              Extra class
            </span>
          )}
          {!isCancelled && (isNext || today) && (
            <span className="mt-[3px] flex gap-1">
              <span
                className="rounded-[3px] px-[4px] py-px text-[6.5px] font-extrabold uppercase tracking-[0.06em]"
                style={{ background: 'hsl(var(--bento-accent))', color: 'hsl(var(--bento-surface))' }}
              >
                {today ? 'Today' : 'Next class'}
              </span>
            </span>
          )}
        </div>

        {/* Time */}
        {!isCancelled && time && (
          <div className="flex flex-col items-end gap-[2px]">
            <span
              className="leading-none tracking-[-0.01em]"
              style={{
                fontSize: isNext ? '13px' : '11px',
                fontWeight: isNext ? 900 : 700,
                color: isNext ? 'hsl(var(--bento-accent))' : 'hsl(var(--bento-fg-muted))',
              }}
            >
              {time}
            </span>
            {duration && (
              <span className="text-[7.5px] font-semibold leading-none" style={{ color: 'hsl(var(--bento-fg-muted))' }}>
                {duration}
              </span>
            )}
          </div>
        )}
      </Link>
    );
  };

  return (
    <BentoTile title="Classes" color="hsl(var(--bento-surface-raised))" mode="multi-target">
      <div className="px-1 pb-1">
        {/* Facts only: the one action button is the bar at the bottom of the page. */}
        <div className="mb-3 flex flex-col gap-2 text-center">
          <p className="text-[18px] font-extrabold" style={{ color: 'hsl(var(--bento-fg))' }}>{headline}</p>
          {sameEveryClass && <p className="text-[14px] font-extrabold" style={{ color: 'hsl(var(--bento-accent))' }}>{dayLine}</p>}
          {!finished && booking && <CourseBookingFacts booking={booking} />}
          {!finished && booking?.pay && <p className="text-[12px]" style={{ color: 'hsl(var(--bento-fg))' }}>{booking.pay === 'Free' ? 'Free' : `How to pay: ${booking.pay}`}</p>}
          {!finished && booking?.nextCourse && <NextCourseBox {...booking.nextCourse} />}
        <p className="text-[12px] font-semibold" style={{ color: 'hsl(var(--bento-fg-muted))' }}>
          {[level && (level.charAt(0).toUpperCase() + level.slice(1)).replace('_', ' ')].filter(Boolean).join(' \u00b7 ')}
        </p>
          {sessions.map((s) => (
            <div key={s.id} className="flex items-center justify-center gap-[10px] text-left">
              {s.teachers.map((t) => {
                const face = t.avatarUrl ? (
                  <img src={optimizedImageUrl(t.avatarUrl, srcWidthFor(34))} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                ) : (
                  t.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
                );
                const ring = 'flex h-[34px] w-[34px] flex-none items-center justify-center overflow-hidden rounded-full border-2 text-[11px] font-black';
                const style = { borderColor: 'hsl(var(--bento-accent))', color: 'hsl(var(--bento-fg))' };
                return (
                  <TeacherPage key={t.id} t={t} eventId={eventId} label={t.name} className="-m-[5px] flex-none p-[5px]"
                    plain={<span aria-hidden="true" className={ring} style={style}>{face}</span>}>
                    <span className={ring} style={style}>{face}</span>
                  </TeacherPage>
                );
              })}
              <div className="min-w-0">
                {s.title && <p className="break-words text-[12px] font-extrabold" style={{ color: 'hsl(var(--bento-fg))' }}>{s.title}</p>}
                {s.teachers.length > 0 && (
                  <p className="break-words text-[11px]" style={{ color: 'hsl(var(--bento-fg-muted))' }}>
                    with{' '}
                    {s.teachers.map((t, i) => (
                      <Fragment key={t.id}>
                        {joinWord(i, s.teachers.length)}
                        <TeacherPage t={t} eventId={eventId} className="underline" plain={t.name}>{t.name}</TeacherPage>
                      </Fragment>
                    ))}
                  </p>
                )}
              </div>
            </div>
          ))}
          {!booking?.join && started && !finished && <p className="text-[11px]" style={{ color: 'hsl(var(--bento-fg-muted))' }}>This course has started. Ask the organiser if you can still join.</p>}
        </div>

        {shownRows.length > 0 && (
          <div className="relative">
            {/* Connecting spine behind the nodes. */}
            <span
              className="absolute w-[2px]"
              style={{
                left: '13px',
                top: '20px',
                bottom: '20px',
                background: 'hsl(var(--bento-accent) / 0.18)',
              }}
              aria-hidden="true"
            />

            {shownRows.map(renderRow)}
          </div>
        )}

        {pastRows.length > 0 && (
          <div className="mt-1 border-t" style={{ borderColor: 'hsl(var(--bento-accent) / 0.12)' }}>
            <button
              type="button"
              aria-expanded={pastOpen}
              aria-controls={pastId}
              onClick={() => setPastOpen((o) => !o)}
              className="flex w-full items-center justify-between py-[9px] text-left text-[12px] font-extrabold"
              style={{ minHeight: '44px', color: 'hsl(var(--bento-fg-muted))' }}
            >
              <span>Past classes ({pastRows.length})</span>
              <span aria-hidden="true">{pastOpen ? '\u2303' : '\u2304'}</span>
            </button>
            <div id={pastId} hidden={!pastOpen}>
              {pastOpen && pastRows.map(renderRow)}
            </div>
          </div>
        )}
      </div>
    </BentoTile>
  );
};
