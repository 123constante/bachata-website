// @vitest-environment jsdom
// Add next month (website slice C): a course with more than one block numbers
// "Class n of N" per block, counts the CURRENT block in the headline, and folds
// the past. A course whose every blockNo is missing/null renders as before.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { asWallClock } from '@/lib/time/wallClock';
import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';
import { courseLadderModel } from '@/modules/event-page/bento/blocks/courseLadderModel';
import { WeeksLadderBlock } from '@/modules/event-page/bento/blocks/WeeksLadderBlock';

afterEach(cleanup);

let seq = 0;
const occ = (over: Partial<EventPageSnapshotOccurrence> = {}): EventPageSnapshotOccurrence => ({
  occurrenceId: `b-${(seq += 1)}`,
  startsAt: asWallClock('2026-12-23T19:30:00'),
  endsAt: asWallClock('2026-12-23T21:00:00'),
  localDate: asWallClock('2026-12-23T00:00:00'),
  timezone: 'Europe/London',
  isCancelled: false,
  cancellationReasonLabel: null,
  isLive: false,
  isPast: false,
  isUpcoming: true,
  lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
  ...over,
});
const past = (o: Partial<EventPageSnapshotOccurrence> = {}) => occ({ isPast: true, isUpcoming: false, ...o });
const times = (k: number, f: () => EventPageSnapshotOccurrence) => Array.from({ length: k }, f);

const nums = (m: ReturnType<typeof courseLadderModel>) => m.rows.map((r) => r.weekNumber);
const sizes = (m: ReturnType<typeof courseLadderModel>) => m.rows.map((r) => r.blockSize);

describe('courseLadderModel: blocks', () => {
  it('no block: blockNo missing everywhere = one block, numbered as before', () => {
    const m = courseLadderModel([past(), past(), occ(), occ()]);
    expect(nums(m)).toEqual([1, 2, 3, 4]);
    expect(m.weekCount).toBe(4);
    expect(m.multiBlock).toBe(false);
    expect(m.blocks.map((b) => b.blockNo)).toEqual([1]);
  });

  it('older payload: blockNo null on every date is the same as missing', () => {
    const m = courseLadderModel([occ({ blockNo: null }), occ({ blockNo: null })]);
    expect(nums(m)).toEqual([1, 2]);
    expect(m.multiBlock).toBe(false);
  });

  it('two blocks, block 1 done: numbering restarts, headline counts block 2', () => {
    const m = courseLadderModel([...times(4, () => past()), ...times(4, () => occ({ blockNo: 2 }))]);
    expect(nums(m)).toEqual([1, 2, 3, 4, 1, 2, 3, 4]);
    expect(m.multiBlock).toBe(true);
    expect(m.weekCount).toBe(4);
    expect(m.rows[4].isNext).toBe(true);
    expect(m.finished).toBe(false);
  });

  it('block 1 still running + block 2 added: headline is block 1 (the next class)', () => {
    const m = courseLadderModel([
      past(), past(), occ(), occ(),
      ...times(5, () => occ({ blockNo: 2 })),
    ]);
    expect(m.weekCount).toBe(4);
    expect(sizes(m)).toEqual([4, 4, 4, 4, 5, 5, 5, 5, 5]);
    expect(m.rows[2].isNext).toBe(true);
  });

  it('cancelled night inside block 2 is unnumbered and not counted', () => {
    const m = courseLadderModel([
      past(), past(),
      occ({ blockNo: 2 }), occ({ blockNo: 2, isCancelled: true }), occ({ blockNo: 2 }), occ({ blockNo: 2 }),
    ]);
    expect(nums(m)).toEqual([1, 2, 1, null, 2, 3]);
    expect(m.weekCount).toBe(3);
    expect(m.rows[2].blockSize).toBe(3);
  });

  it('block 2 only partly in the future: a past class in block 2 while block 1 is past', () => {
    const m = courseLadderModel([past(), past(), past({ blockNo: 2 }), occ({ blockNo: 2 }), occ({ blockNo: 2 })]);
    expect(nums(m)).toEqual([1, 2, 1, 2, 3]);
    expect(m.rows[3].isNext).toBe(true);
    expect(m.weekCount).toBe(3);
  });

  it('first block ends on a cancelled class: block 1 counts 3, block 2 starts at 1', () => {
    const m = courseLadderModel([past(), past(), past(), past({ isCancelled: true }), occ({ blockNo: 2 })]);
    expect(nums(m)).toEqual([1, 2, 3, null, 1]);
    expect(m.blocks.map((b) => b.size)).toEqual([3, 1]);
    expect(m.weekCount).toBe(1);
  });

  it('one block all past: finished, headline counts that block (unchanged)', () => {
    const m = courseLadderModel(times(4, () => past()));
    expect(m.finished).toBe(true);
    expect(m.weekCount).toBe(4);
  });

  it('every block past: finished, weekCount = the last block', () => {
    const m = courseLadderModel([...times(4, () => past()), ...times(2, () => past({ blockNo: 2 }))]);
    expect(m.finished).toBe(true);
    expect(m.weekCount).toBe(2);
  });

  it('single class', () => {
    const m = courseLadderModel([occ()]);
    expect(nums(m)).toEqual([1]);
    expect(m.weekCount).toBe(1);
  });

  it('16 classes in one block', () => {
    const m = courseLadderModel(times(16, () => occ({ blockNo: 1 })));
    expect(m.weekCount).toBe(16);
    expect(m.rows[15].weekNumber).toBe(16);
  });

  it('very long list (30 dates over two blocks) numbers each block fully', () => {
    const m = courseLadderModel([...times(14, () => past()), ...times(16, () => occ({ blockNo: 2 }))]);
    expect(m.rows[13].weekNumber).toBe(14);
    expect(m.rows[29].weekNumber).toBe(16);
    expect(m.weekCount).toBe(16);
  });

  it('a junk blockNo (0, 1.5) reads as block 1', () => {
    const m = courseLadderModel([occ({ blockNo: 0 }), occ({ blockNo: 1.5 })]);
    expect(m.multiBlock).toBe(false);
    expect(nums(m)).toEqual([1, 2]);
  });

  it('keeps declaredTotalSessions against the current block count', () => {
    const m = courseLadderModel([past(), occ({ blockNo: 2 }), occ({ blockNo: 2 })], 2);
    expect(m.declaredTotalSessions).toBe(2);
    expect(m.hasCountMismatch).toBe(false);
  });
});

const show = (occs: EventPageSnapshotOccurrence[], current: string | null = null) =>
  render(
    <MemoryRouter>
      <WeeksLadderBlock occurrences={occs} currentOccurrenceId={current} level={null} />
    </MemoryRouter>,
  );

describe('WeeksLadderBlock: blocks and the past fold', () => {
  it('one block: unchanged ("Week n", no fold)', () => {
    const { container } = show([past(), occ(), occ()]);
    expect(container.textContent).toContain('Week 1');
    expect(container.textContent).toContain('3-week course');
    expect(container.querySelector('button')).toBeNull();
  });

  it('new block: "Class n of N", past folded closed, every coming row listed', () => {
    const { container } = show([...times(4, () => past()), ...times(4, () => occ({ blockNo: 2 }))]);
    const text = container.textContent ?? '';
    expect(text).toContain('4-week course');
    expect(text).toContain('Class 1 of 4');
    expect(text).toContain('Class 4 of 4');
    expect(text).not.toContain('Week ');
    const btn = container.querySelector('button')!;
    expect(btn.getAttribute('type')).toBe('button');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(btn.textContent).toContain('Past classes (4)');
    expect(container.querySelectorAll('a')).toHaveLength(4);
  });

  it('the fold opens on tap and closes again', () => {
    const { container } = show([...times(2, () => past()), ...times(2, () => occ({ blockNo: 2 }))]);
    const btn = container.querySelector('button')!;
    fireEvent.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelectorAll('a')).toHaveLength(4);
    fireEvent.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelectorAll('a')).toHaveLength(2);
  });

  it('keyboard: the fold is a focusable native button that controls the past list', () => {
    const { container } = show([past(), occ({ blockNo: 2 })]);
    const btn = container.querySelector('button')!;
    btn.focus();
    expect(document.activeElement).toBe(btn);
    const id = btn.getAttribute('aria-controls')!;
    expect(container.querySelector(`#${id}`)).not.toBeNull();
    // A native <button> turns Enter/Space into click; jsdom does not synthesise that, so click.
    fireEvent.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
  });

  it('running + new block: both blocks numbered in date order', () => {
    const { container } = show([past(), past(), occ(), occ(), ...times(4, () => occ({ blockNo: 2 }))]);
    const labels = [...container.querySelectorAll('a')].map((a) => a.textContent ?? '');
    expect(labels[0]).toContain('Class 3 of 4');
    expect(labels[1]).toContain('Class 4 of 4');
    expect(labels[2]).toContain('Class 1 of 4');
    expect(container.querySelector('button')!.textContent).toContain('Past classes (2)');
  });

  it('every block finished: "Course finished" and only the fold', () => {
    const { container } = show([past(), past({ blockNo: 2 })]);
    expect(container.textContent).toContain('Course finished');
    expect(container.querySelectorAll('a')).toHaveLength(0);
  });

  it('a link to a past date opens the fold', () => {
    const p = past();
    const { container } = show([p, occ({ blockNo: 2 })], p.occurrenceId);
    expect(container.querySelector('button')!.getAttribute('aria-expanded')).toBe('true');
  });
});
