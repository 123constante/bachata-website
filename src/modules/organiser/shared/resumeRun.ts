import { commandErrorMessage, RESUME_NO_RULE, RESUME_NOT_ENDED } from './selfServeErrors';
import { lifecycleCommand, type OwnerCommand } from './seriesCommands';

/**
 * "Make it live again" on an ENDED series. series.end_run clears the weekly rule, so a plain set_lifecycle {to:'live'}
 * leaves "Repeats on custom dates" and makes no dates; only series.resume_run puts the rule back (payload {}).
 */
export const resumeRunCommand = (): OwnerCommand => ({ kind: 'series.resume_run', payload: {} });

/**
 * True when the server refused resume_run because there is nothing to resume (`no_saved_rule: ...`, or
 * `invalid_state: only an ended event can be brought back this way ...`): the caller then sends set_lifecycle live as before.
 * Takes the raw error OR the text commandErrorMessage already made of it (saveNow only hands back the text).
 */
export function isResumeFallback(errorOrText: unknown): boolean {
  const text = typeof errorOrText === 'string' ? errorOrText : commandErrorMessage(errorOrText);
  return text === RESUME_NO_RULE || text === RESUME_NOT_ENDED;
}

/**
 * Bring an ended series back: resume_run first; on a fallback refusal, set_lifecycle live under its OWN idempotency key.
 * Any other refusal is rethrown and nothing else is sent. `send` runs one command with the key it is given.
 */
export async function resumeOrLive<R>(send: (command: OwnerCommand, key: string) => Promise<R>, keys: { resume: string; live: string }): Promise<R> {
  try {
    return await send(resumeRunCommand(), keys.resume);
  } catch (e) {
    if (!isResumeFallback(e)) throw e;
    return send(lifecycleCommand('live'), keys.live);
  }
}
