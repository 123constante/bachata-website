/**
 * Maps a refusal from series.set_back_on / series.set_lifecycle (to=paused) to a kind the
 * screens can word themselves. NEVER returns raw DB text.
 */
export type PauseErrorKind = 'retry' | 'blocked' | 'date' | 'notPaused' | 'other';
export interface PauseError {
  kind: PauseErrorKind;
  nights?: { date: string; occurrenceId: string }[];
}

const BLOCKED = 'pause_blocked_by_bookings';

export function mapPauseError(raw: string): PauseError {
  const text = typeof raw === 'string' ? raw : '';
  if (/\bretryable:/.test(text)) return { kind: 'retry' };
  const at = text.indexOf(BLOCKED);
  if (at >= 0) {
    const nights = parseNights(text.slice(at + BLOCKED.length));
    return nights ? { kind: 'blocked', nights } : { kind: 'other' };
  }
  if (/\bback_on_(not_after_today|too_far)\b/.test(text)) return { kind: 'date' };
  if (/\bseries_not_paused\b/.test(text)) return { kind: 'notPaused' };
  return { kind: 'other' };
}

function parseNights(rest: string): { date: string; occurrenceId: string }[] | null {
  const start = rest.indexOf('[');
  const end = rest.lastIndexOf(']');
  if (start < 0 || end < start) return null;
  try {
    const parsed: unknown = JSON.parse(rest.slice(start, end + 1));
    if (!Array.isArray(parsed)) return null;
    const out: { date: string; occurrenceId: string }[] = [];
    for (const n of parsed) {
      const o = n as { date?: unknown; occurrence_id?: unknown } | null;
      if (!o || typeof o.date !== 'string' || typeof o.occurrence_id !== 'string') return null;
      out.push({ date: o.date.slice(0, 10), occurrenceId: o.occurrence_id });
    }
    return out;
  } catch {
    return null;
  }
}
