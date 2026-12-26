/**
 * Timing maths for Bachata Counter.
 *
 * Everything here is a pure function of its inputs. The count is always
 * worked out from a time handed in by the caller (the audio clock),
 * never from a timer kept in this file.
 *
 * Times are in seconds. "offset" is the time of any count 1.
 */

export const BEATS_PER_BAR = 8;

/** Guards against 2.9999999 being floored to 2 when a time sits on a beat. */
const EPSILON_BEATS = 1e-6;

export interface CountPosition {
  /** 1 to 8. */
  count: number;
  /** Whole beats since the first 1. Negative before it. */
  beatIndex: number;
  /** Whole counts of eight since the first 1. Negative before it. */
  barIndex: number;
  /** How far through the current beat, 0 up to (not including) 1. */
  phase: number;
  /** True on 4 and 8, the tap. */
  isTap: boolean;
}

export function isTapCount(count: number): boolean {
  return count === 4 || count === 8;
}

/** Beats since the first 1, with fractions. Negative before the first 1. */
function beatPosition(timeSec: number, bpm: number, offsetSec: number): number {
  return ((timeSec - offsetSec) * bpm) / 60;
}

/**
 * The count at a given time. Returns null when the inputs make no sense.
 * Before the first 1 the count carries on backwards (… 7, 8, then 1), so a
 * song intro is counted too.
 */
export function countFromTime(timeSec: number, bpm: number, offsetSec: number): CountPosition | null {
  if (!Number.isFinite(timeSec) || !Number.isFinite(offsetSec) || !Number.isFinite(bpm) || bpm <= 0) {
    return null;
  }
  return countFromBeat(beatPosition(timeSec, bpm, offsetSec));
}

/** The count at a beat position (beats since the first 1, with fractions). Null when it makes no sense. */
export function countFromBeat(position: number): CountPosition | null {
  if (!Number.isFinite(position)) return null;
  const beatIndex = Math.floor(position + EPSILON_BEATS);
  const inBar = ((beatIndex % BEATS_PER_BAR) + BEATS_PER_BAR) % BEATS_PER_BAR;
  const count = inBar + 1;
  return {
    count,
    beatIndex,
    barIndex: Math.floor(beatIndex / BEATS_PER_BAR),
    phase: Math.min(Math.max(position - beatIndex, 0), 0.999999),
    isTap: isTapCount(count),
  };
}

export function formatBpm(bpm: number): string {
  const rounded = Math.round(bpm * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
