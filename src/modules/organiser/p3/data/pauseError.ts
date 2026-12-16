/**
 * Maps a refusal from series.set_back_on / series.set_lifecycle (to=paused) to a kind the
 * screens can word themselves. NEVER returns raw DB text.
 */
type PauseErrorKind = 'retry' | 'blocked' | 'date' | 'notPaused' | 'other';
export interface PauseError {
  kind: PauseErrorKind;
  nights?: BlockedNight[];
  /** Which `date` refusal, where the screen words it differently. */
  why?: 'tooFar' | 'notLater';
}

/** One blocked date. occurrenceId null = day tickets sold for a date with no night row (admin M2); it has no night screen. */
export interface BlockedNight { date: string; occurrenceId: string | null }

const BLOCKED = 'pause_blocked_by_bookings';

/**
 * W8a: the server refused a pause / back-on change outright, so it ran NOTHING (a refusal raises and rolls back; only a
 * write that ran is replayed by its idempotency key). The next send is a new command: new key, current version. A lost
 * answer (network) or a `retryable:` one is NOT this: the write may have run, so the retry keeps its key.
 */
export function pauseRanNothing(raw: { text: string; network: boolean } | null | undefined): boolean {
  if (!raw || raw.network) return false;
  if (/\bversion_conflict\b/.test(raw.text)) return true;
  const kind = mapPauseError(raw.text).kind;
  return kind === 'blocked' || kind === 'notPaused' || kind === 'date';
}

export function mapPauseError(raw: string): PauseError {
  const text = typeof raw === 'string' ? raw : '';
  if (/\bretryable:/.test(text)) return { kind: 'retry' };
  const at = text.indexOf(BLOCKED);
  if (at >= 0) {
    const nights = parseNights(text.slice(at + BLOCKED.length));
    return nights ? { kind: 'blocked', nights } : { kind: 'other' };
  }
  if (/\bback_on_too_far\b/.test(text)) return { kind: 'date', why: 'tooFar' };
  if (/\bback_on_not_after_old\b/.test(text)) return { kind: 'date', why: 'notLater' };
  if (/\bback_on_not_after_today\b/.test(text)) return { kind: 'date' };
  if (/\bseries_not_paused\b/.test(text)) return { kind: 'notPaused' };
  return { kind: 'other' };
}

function parseNights(rest: string): BlockedNight[] | null {
  const start = rest.indexOf('[');
  const end = rest.lastIndexOf(']');
  if (start < 0 || end < start) return null;
  try {
    const parsed: unknown = JSON.parse(rest.slice(start, end + 1));
    if (!Array.isArray(parsed)) return null;
    const out: BlockedNight[] = [];
    for (const n of parsed) {
      const o = n as { date?: unknown; occurrence_id?: unknown } | null;
      if (!o || typeof o.date !== 'string') return null;
      const id = o.occurrence_id;
      if (id !== null && typeof id !== 'string') return null;
      out.push({ date: o.date.slice(0, 10), occurrenceId: typeof id === 'string' ? id : null });
    }
    return out;
  } catch {
    return null;
  }
}
