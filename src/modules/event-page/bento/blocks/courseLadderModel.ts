import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';

// The course ladder's arithmetic, extracted from WeeksLadderBlock so it can be
// tested without a renderer. The block previously derived all of this inline
// from the array index, which produced two wrong answers whenever a session was
// cancelled:
//
//   * `weekCount = occurrences.length` counted cancelled nights, so a 4-date
//     course with week 2 called off still advertised "4-week progressive
//     course" while listing only three nights anyone can attend.
//   * `i + 1` numbered the cancelled night "Week 2" and pushed the real second
//     week to "Week 3", so the numbering disagreed with the course itself from
//     the cancellation onwards.
//
// A cancelled night is therefore UNNUMBERED and does not count. Numbering runs
// over the sessions that are actually happening, in the order the snapshot RPC
// already sorted them.
//
// Derives everything from the occurrences array alone -- no contract change.
// `courseTotalSessions` is accepted because the intended total is a property of
// the COURSE, not of the dates materialised for it, and the two can legitimately
// disagree (a break week, a date not yet published). Nothing supplies it today,
// so it is optional and the headline always reports what is actually listed;
// the mismatch is reported rather than resolved, because guessing which side is
// right is what would put a wrong number back on the page.

//
// Add next month (2026-12): a course can carry more than one BLOCK (a month of
// classes added under the same link). `blockNo` on each occurrence says which;
// missing or null = block 1, so an older payload is one block and numbers
// exactly as before. Numbering restarts at 1 in each block, and the headline
// counts the CURRENT block only (the block of the next class, else the last).

export type CourseLadderRow = {
  occurrence: EventPageSnapshotOccurrence;
  /** 1-based position among the block's sessions that are going ahead; null when cancelled. */
  weekNumber: number | null;
  /** The occurrence's block; missing/null on the payload = 1. */
  blockNo: number;
  /** Sessions going ahead in this row's block (the N of "Class n of N"). */
  blockSize: number;
  /** The one session that pulses: the first that is neither past nor cancelled. */
  isNext: boolean;
  isPast: boolean;
  isCancelled: boolean;
};

export type CourseLadderBlock = { blockNo: number; rows: CourseLadderRow[]; size: number };

export type CourseLadderModel = {
  rows: CourseLadderRow[];
  /** Rows grouped by block, blocks in first-seen order (the RPC's date order). */
  blocks: CourseLadderBlock[];
  /** More than one block: the page switches to "Class n of N" and the Past fold. */
  multiBlock: boolean;
  /** Sessions going ahead in the CURRENT block (next class's block, else the last). */
  weekCount: number;
  /** No session remains that is neither past nor cancelled. */
  finished: boolean;
  /** As passed in; null when the caller has no course-level total. */
  declaredTotalSessions: number | null;
  /** True only when a total was supplied AND it disagrees with weekCount. */
  hasCountMismatch: boolean;
};

/** Missing, null or not a positive integer = block 1 (the payload before add-next-month). */
export function blockOf(occurrence: EventPageSnapshotOccurrence): number {
  const b = occurrence.blockNo;
  return typeof b === 'number' && Number.isInteger(b) && b >= 1 ? b : 1;
}

export function courseLadderModel(
  occurrences: EventPageSnapshotOccurrence[],
  courseTotalSessions?: number | null,
): CourseLadderModel {
  // Read once. `findIndex` over the same predicate would drift from the loop
  // the moment either definition changed.
  const running = new Map<number, number>();
  let nextIdx = -1;

  const rows: CourseLadderRow[] = occurrences.map((occurrence, i) => {
    const isCancelled = occurrence.isCancelled;
    const isPast = occurrence.isPast;
    const goingAhead = !isCancelled;
    const blockNo = blockOf(occurrence);
    const n = (running.get(blockNo) ?? 0) + (goingAhead ? 1 : 0);
    running.set(blockNo, n);
    if (nextIdx === -1 && !isPast && !isCancelled) nextIdx = i;

    return {
      occurrence,
      weekNumber: goingAhead ? n : null,
      blockNo,
      blockSize: 0,
      isNext: false,
      isPast,
      isCancelled,
    };
  });

  if (nextIdx !== -1) rows[nextIdx].isNext = true;

  const blocks: CourseLadderBlock[] = [];
  for (const row of rows) {
    row.blockSize = running.get(row.blockNo) ?? 0;
    let b = blocks.find((x) => x.blockNo === row.blockNo);
    if (!b) {
      b = { blockNo: row.blockNo, rows: [], size: row.blockSize };
      blocks.push(b);
    }
    b.rows.push(row);
  }

  const currentBlock =
    nextIdx !== -1 ? rows[nextIdx].blockNo : rows.length ? rows[rows.length - 1].blockNo : 1;
  const weekCount = running.get(currentBlock) ?? 0;
  const declaredTotalSessions =
    typeof courseTotalSessions === 'number' && Number.isFinite(courseTotalSessions)
      ? courseTotalSessions
      : null;

  return {
    rows,
    blocks,
    multiBlock: blocks.length > 1,
    weekCount,
    finished: nextIdx === -1,
    declaredTotalSessions,
    hasCountMismatch: declaredTotalSessions !== null && declaredTotalSessions !== weekCount,
  };
}
