/**
 * The song map: a song's description as plain data, and the pure maths
 * that turns a song time into a part, an 8-count and a count.
 *
 * Nothing here knows where the sound comes from. The map is written by
 * hand for a recording (song.ts), and song time is the time in that
 * recording, in seconds.
 */

import { BEATS_PER_BAR, countFromBeat, isTapCount } from './timing';

type PartKind = 'intro' | 'verse' | 'pre-chorus' | 'chorus' | 'mambo' | 'bridge' | 'outro';

interface SongPartSpec {
  /** Shown on screen, e.g. "Pre-chorus". */
  name: string;
  kind: PartKind;
  /**
   * Length in counts (beats). Often whole 8-counts, but not always: a part
   * of 36 counts is four 8-counts and a last, shorter one of 4.
   */
  counts: number;
}

export interface SongMap {
  title: string;
  /** The speed shown, and the one used when there are no beatTimes. */
  bpm: number;
  /** Song time of the very first count 1. */
  firstOneSec: number;
  parts: readonly SongPartSpec[];
  /**
   * For a band that changes speed: the song time of every beat, in order.
   * When given, all time to beat conversions follow it instead of bpm.
   */
  beatTimes?: readonly number[];
}

export interface TimedPart extends SongPartSpec {
  index: number;
  startBeat: number;
  /** Beats in this part. */
  beats: number;
  /** 8-counts in this part, counting a shorter last one. */
  phrases: number;
  startSec: number;
  endSec: number;
  /** 1 for the first part with this name, 2 for the second, and so on. */
  occurrence: number;
}

export interface Loop {
  startSec: number;
  endSec: number;
}

function beatSeconds(map: SongMap): number {
  return 60 / map.bpm;
}

/** The beat times, if there are enough of them to use. */
function beatTimesOf(map: SongMap): readonly number[] | null {
  const times = map.beatTimes;
  return times && times.length >= 2 ? times : null;
}

/**
 * Fractional index into beat times for a song time: straight lines between
 * beats, and the first or last gap carried on outside them.
 */
function indexAtTime(times: readonly number[], timeSec: number): number {
  const last = times.length - 1;
  let i: number;
  if (timeSec <= (times[0] ?? 0)) i = 0;
  else if (timeSec >= (times[last] ?? 0)) i = last - 1;
  else {
    let low = 0;
    let high = last - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if ((times[mid] ?? 0) <= timeSec) low = mid;
      else high = mid - 1;
    }
    i = low;
  }
  const from = times[i] ?? 0;
  const gap = (times[i + 1] ?? from) - from;
  return gap > 0 ? i + (timeSec - from) / gap : i;
}

/** The song time at a fractional index into beat times: indexAtTime the other way round. */
function timeAtIndex(times: readonly number[], index: number): number {
  const last = times.length - 1;
  const i = Math.min(Math.max(Math.floor(index), 0), last - 1);
  const from = times[i] ?? 0;
  return from + (index - i) * ((times[i + 1] ?? from) - from);
}

/**
 * Beats since the first 1, with fractions, at a song time. Negative before
 * it. One of the shared pair (with timeAtBeat) that every conversion uses.
 */
export function beatAtTime(map: SongMap, timeSec: number): number {
  const times = beatTimesOf(map);
  if (!times) {
    if (!Number.isFinite(map.bpm) || map.bpm <= 0 || !Number.isFinite(map.firstOneSec)) return Number.NaN;
    return ((timeSec - map.firstOneSec) * map.bpm) / 60;
  }
  return indexAtTime(times, timeSec) - indexAtTime(times, map.firstOneSec);
}

/** The song time of a beat (with fractions) counted from the first 1. */
export function timeAtBeat(map: SongMap, beat: number): number {
  const times = beatTimesOf(map);
  if (!times) return map.firstOneSec + beat * beatSeconds(map);
  return timeAtIndex(times, beat + indexAtTime(times, map.firstOneSec));
}

/**
 * How many counts an 8-count of a part holds: 8, or fewer for the last one
 * of a part that is not whole 8-counts. 0 outside the part.
 */
export function countsInPhrase(beats: number, phraseIndex: number): number {
  if (!Number.isInteger(phraseIndex) || phraseIndex < 0) return 0;
  return Math.min(BEATS_PER_BAR, Math.max(0, beats - phraseIndex * BEATS_PER_BAR));
}

/** Each part with its place in time. */
export function timeline(map: SongMap): TimedPart[] {
  const seen = new Map<string, number>();
  let startBeat = 0;
  return map.parts.map((part, index) => {
    const beats = Math.max(0, Math.round(part.counts));
    const occurrence = (seen.get(part.name) ?? 0) + 1;
    seen.set(part.name, occurrence);
    const timed: TimedPart = {
      ...part,
      index,
      startBeat,
      beats,
      phrases: Math.ceil(beats / BEATS_PER_BAR),
      startSec: timeAtBeat(map, startBeat),
      endSec: timeAtBeat(map, startBeat + beats),
      occurrence,
    };
    startBeat += beats;
    return timed;
  });
}

export function totalBeats(map: SongMap): number {
  return map.parts.reduce((sum, part) => sum + Math.max(0, Math.round(part.counts)), 0);
}

/** Song time where the last part ends. */
export function songEndSec(map: SongMap): number {
  return timeAtBeat(map, totalBeats(map));
}

/** Which part holds a beat. Beats before the song belong to the first part, after it to the last. */
export function partIndexAtBeat(parts: readonly TimedPart[], beatIndex: number): number {
  if (parts.length === 0) return -1;
  let low = 0;
  let high = parts.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if ((parts[mid]?.startBeat ?? 0) <= beatIndex) low = mid;
    else high = mid - 1;
  }
  return low;
}

export interface MapPosition {
  partIndex: number;
  /** 0-based 8-count inside the part. */
  phraseIndex: number;
  /** 8-counts in the part. */
  phrases: number;
  /** Counts in this 8-count: 8, or fewer in a shorter last one. */
  phraseCounts: number;
  /** 1 to 8. */
  count: number;
  isTap: boolean;
  /** Whole beats since the first 1. Negative before it. */
  beatIndex: number;
  /** Seconds since the start of the part. */
  timeInPart: number;
  /** Before the first 1 of the song. */
  beforeStart: boolean;
  /** At or past the end of the last part. A recording may still run on a little. */
  ended: boolean;
}

/** Where a song time falls on the map. Null for a map with no parts or a nonsense time. */
export function positionAt(map: SongMap, timeSec: number): MapPosition | null {
  const parts = timeline(map);
  if (parts.length === 0 || !Number.isFinite(timeSec)) return null;
  const end = songEndSec(map);
  const ended = timeSec >= end - 1e-9;
  // At the very end, show the last count of the song rather than one past it.
  const at = ended ? timeAtBeat(map, totalBeats(map) - 0.5) : timeSec;
  const counted = countFromBeat(beatAtTime(map, at));
  if (!counted) return null;

  const beforeStart = counted.beatIndex < 0;
  const partIndex = partIndexAtBeat(parts, counted.beatIndex);
  const part = parts[partIndex];
  if (!part) return null;
  const beatInPart = Math.max(0, counted.beatIndex - part.startBeat);
  // Counts run from the start of each part, so a part always begins on 1,
  // also after a part whose last 8-count was cut short.
  const count = beforeStart ? counted.count : (beatInPart % BEATS_PER_BAR) + 1;
  const phraseIndex = beforeStart ? 0 : Math.max(0, Math.min(part.phrases - 1, Math.floor(beatInPart / BEATS_PER_BAR)));

  return {
    partIndex,
    phraseIndex,
    phrases: part.phrases,
    phraseCounts: countsInPhrase(part.beats, phraseIndex),
    count,
    isTap: isTapCount(count),
    beatIndex: counted.beatIndex,
    timeInPart: Math.max(0, at - part.startSec),
    beforeStart,
    ended,
  };
}

/** The start of a part, with the index kept inside the song. */
export function partStartSec(map: SongMap, index: number): number {
  const parts = timeline(map);
  const clamped = Math.min(Math.max(Math.round(index), 0), parts.length - 1);
  return parts[clamped]?.startSec ?? map.firstOneSec;
}

/** Further into a part than this, "previous" goes back to the start of the same part. */
const RESTART_PART_AFTER_SEC = 2;

/** Where "previous part" goes from a song time. */
export function previousPartTarget(map: SongMap, timeSec: number, restartAfterSec = RESTART_PART_AFTER_SEC): number {
  const position = positionAt(map, timeSec);
  if (!position) return map.firstOneSec;
  if (position.beforeStart) return map.firstOneSec;
  if (!position.ended && position.timeInPart > restartAfterSec) return partStartSec(map, position.partIndex);
  if (position.ended) return partStartSec(map, position.partIndex);
  return partStartSec(map, position.partIndex - 1);
}

/** Where "next part" goes from a song time, or null from the last part. */
export function nextPartTarget(map: SongMap, timeSec: number): number | null {
  const position = positionAt(map, timeSec);
  if (!position) return null;
  if (position.beforeStart) return map.firstOneSec;
  const next = position.partIndex + 1;
  if (next >= map.parts.length) return null;
  return partStartSec(map, next);
}

/** The loop that repeats one part. */
export function partLoop(map: SongMap, index: number): Loop | null {
  const part = timeline(map)[index];
  if (!part || part.endSec <= part.startSec) return null;
  return { startSec: part.startSec, endSec: part.endSec };
}

/** Where the music clock and the song time last agreed. */
export interface Anchor {
  songSec: number;
  clockSec: number;
}

/**
 * Song time from a music clock (the audio clock the recording plays on).
 * The song moves at the clock's speed from the anchor. With a loop, time
 * that runs past its end carries on from its start, as often as needed.
 * The time is never kept anywhere else, so pause, jump and loop are just
 * a new anchor or a new loop.
 */
export function transportTime(anchor: Anchor, clockSec: number, loop: Loop | null): number {
  const time = anchor.songSec + (clockSec - anchor.clockSec);
  if (!loop) return time;
  const length = loop.endSec - loop.startSec;
  if (length <= 0 || anchor.songSec >= loop.endSec || time < loop.endSec) return time;
  const into = (time - loop.startSec) % length;
  return loop.startSec + (into < 0 ? into + length : into);
}

/** A loop shorter than this is not worth repeating. */
const MIN_LOOP_SEC = 0.05;

/**
 * A loop cut to fit a sound of a given length. Null when nothing of it is
 * left, for example a part the recording stops short of.
 */
export function loopWithin(loop: Loop | null, lengthSec: number): Loop | null {
  if (!loop || !Number.isFinite(lengthSec)) return null;
  const startSec = Math.max(0, loop.startSec);
  const endSec = Math.min(loop.endSec, lengthSec);
  return endSec - startSec > MIN_LOOP_SEC ? { startSec, endSec } : null;
}

/**
 * Where playing should begin for a wanted song time: kept inside the sound,
 * and from a place at or past the end of the loop, back at the loop's start
 * (otherwise the loop would never be reached).
 */
export function startPoint(songSec: number, loop: Loop | null, lengthSec: number): number {
  const time = Math.min(Math.max(Number.isFinite(songSec) ? songSec : 0, 0), Math.max(0, lengthSec));
  if (loop && time >= loop.endSec - 1e-3) return loop.startSec;
  return time;
}

/**
 * A title written as "Song - Artist" in two pieces, so the screen can show
 * the name large and the artist small. A title with no " - " is all name.
 */
export function splitTitle(title: string): { name: string; by: string } {
  const at = title.search(/\s[-–—]\s/);
  if (at < 0) return { name: title.trim(), by: '' };
  return { name: title.slice(0, at).trim(), by: title.slice(at + 3).trim() };
}

/** "1:05" style time. */
export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds + 1e-6));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
