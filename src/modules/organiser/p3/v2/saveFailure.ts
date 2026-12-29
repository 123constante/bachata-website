import { VERSION_CONFLICT } from '../../shared/copy';
import { isServerRefusal, isVersionConflict } from '../../shared/selfServeErrors';

export const NOT_SAVED = 'Not saved. Check your connection, then try again.';

/** A save that did not answer (no signal) or was stale keeps the person on their step; anything else is the server saying no. */
export function saveFailure(e: unknown): { kind: 'retry'; failed: string; reload?: boolean } | { kind: 'refused' } {
  if (isVersionConflict(e)) return { kind: 'retry', failed: VERSION_CONFLICT, reload: true };
  if (!isServerRefusal(e)) return { kind: 'retry', failed: NOT_SAVED };
  return { kind: 'refused' };
}
