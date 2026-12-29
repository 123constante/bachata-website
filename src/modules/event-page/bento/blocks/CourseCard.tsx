import { useMemo } from 'react';
import { usePeopleBadges } from '@/modules/person-page/badges';
import { useOccurrenceProgram, useProgramItems, type ScheduleSession } from '@/modules/event-page/sections/EventScheduleGrid';
import { levelPhraseFor, mapPersonFromBadges } from '@/modules/event-page/bento/blocks/ScheduleBlock';
import { courseLadderModel } from '@/modules/event-page/bento/blocks/courseLadderModel';
import { WeeksLadderBlock, type CourseSessionRow } from '@/modules/event-page/bento/blocks/WeeksLadderBlock';
import { withRuns, type CourseBookingView } from '@/modules/event-page/bento/blocks/courseBooking';
import type { EventPageCourse, EventPageSnapshotOccurrence } from '@/modules/event-page/types';

// Feeds the course card: the server's course facts, plus the programme of the next class
// (finished: the last class). The card itself stays a plain view.

const DEFAULT_TITLE = /^(class|classes|masterclass|masterclasses)(\s+\d+)?$/i;

type CourseCardProps = {
  eventId: string | null;
  occurrences: EventPageSnapshotOccurrence[];
  course: EventPageCourse | null | undefined;
  currentOccurrenceId: string | null;
  level: string | null;
  /** Prices and the joining line, already decided by courseBooking.ts. */
  booking?: Pick<CourseBookingView, 'prices' | 'join' | 'pay'>;
};

export const CourseCard = ({ eventId, occurrences, course, currentOccurrenceId, level, booking }: CourseCardProps) => {
  const { dated, extraDates } = useMemo(() => ({
    dated: withRuns({ occurrences, course }),
    extraDates: new Set(course?.classes.filter((c) => c.isExtra).map((c) => c.date)),
  }), [course, occurrences]);

  const { rows } = courseLadderModel(dated);
  const shown = rows.find((r) => r.isNext) ?? [...rows].reverse().find((r) => !r.isCancelled);
  const night = useOccurrenceProgram(shown?.occurrence.occurrenceId ?? null);
  // Same fallback as ScheduleBlock: a class with no programme of its own shows the series one.
  const series = useProgramItems(night.isSuccess && !night.data?.length ? eventId : null);
  const programme: ScheduleSession[] = night.data?.length ? night.data : (series.data ?? []);
  const classes = programme.filter((s) => !s.cancelled && (s.type === 'class' || s.type === 'masterclass'));
  const { badges, isLoading, isError } = usePeopleBadges(
    classes.flatMap((s) => s.people.filter((p) => !p.pending).map((p) => p.id)),
  );
  const sessions: CourseSessionRow[] = classes
    .map((s) => {
      const title = s.title.trim();
      return {
        id: s.id,
        title: title && !DEFAULT_TITLE.test(title) ? title : null,
        teachers: s.people
          .filter((p) => p.profileType !== 'dj')
          .map((p) => mapPersonFromBadges(p, badges.get(p.id), isLoading || isError))
          .map((p) => ({ id: p.id, name: p.name, avatarUrl: p.avatarUrl, href: p.href, profileType: p.profileType })),
      };
    })
    .filter((s) => s.title || s.teachers.length > 0);

  return (
    <WeeksLadderBlock
      eventId={eventId}
      occurrences={dated}
      currentOccurrenceId={currentOccurrenceId}
      // A series level cannot be stored on a course, so it is read from the classes.
      level={level ?? levelPhraseFor(classes.flatMap((s) => s.levels))}
      sessions={sessions}
      extraDates={extraDates}
      courseFinished={course?.finished}
      booking={booking}
    />
  );
};
