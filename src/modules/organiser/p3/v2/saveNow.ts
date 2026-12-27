import { useCallback, useEffect, useRef, useState } from 'react';
import { inverseOf, type StepBefore, type WriteStep } from './editorModel';
import { useV2Save } from './SaveBar';
import { commandErrorMessage } from '../../shared/selfServeErrors';
import type { V2ToastState } from './V2Toast';

export const SAVED_TEXT = 'Saved';
export const UNDONE_TEXT = 'Undone';
export const NOT_SAVED_TEXT = 'Not saved. Try again.';
export const UNDO_FAILED_TEXT = "Couldn't undo. Reload and try again.";

export interface SaveNowOpts {
  noUndo?: boolean;
  quiet?: boolean;
  /**
   * W8a: a failed run's idempotency keys are kept for the retry (the write may have landed) UNLESS this says the
   * server ran nothing (a definite refusal): then the next send is a new command with a new key at the current version.
   */
  ranNothing?: (raw: { text: string; network: boolean }) => boolean;
  /** The toast when this save's Undo fails (default UNDO_FAILED_TEXT). */
  undoFailedText?: string;
  /** For a caller whose sheet has no error line of its own: a failure shows in the editor's error bar (above any open sheet). */
  showFail?: boolean;
}

/** A failed save must not look saved: throws, so the flyer and video sheets stay open and show the words. */
export const throwIfFailed = (r: { ok: boolean; error: string | null; busy?: boolean }): void => {
  if (!r.ok) throw new Error(r.busy ? '' : r.error || NOT_SAVED_TEXT);
};
const FAIL_MS = 8000;
/** px: the error bar sits under the 57px header of the full-height Description sheet, so Close and Publish stay free. */
export const FAIL_TOP = 57;

/** The inverse steps, in the order Undo runs them (reverse), or null when any step has none. */
export function undoPlan(steps: readonly WriteStep[], before: readonly (StepBefore | null | undefined)[]): WriteStep[] | null {
  const inv: WriteStep[] = [];
  for (let i = 0; i < steps.length; i += 1) {
    const s = inverseOf(steps[i], before[i]);
    if (!s) return null;
    // the write bumped this night's version once; the inverse goes against the version it left
    if (s.target !== 'series' && s.version != null) {
      const earlier = steps.slice(0, i).filter((x) => x.target !== 'series' && x.id === s.id).length;
      inv.push({ ...s, version: s.version + earlier + 1 });
    } else inv.push(s);
  }
  return inv.reverse();
}

/**
 * Save at once (editor v2): runs the steps through the existing useV2Save runner, then shows the toast. If every
 * step has an inverse the toast carries Undo, which runs the inverses in reverse order and shows "Undone" (no Undo).
 * A failure shows no toast and returns the error text (`showFail`: also `fail`, for the editor's error bar); the runner keeps its idempotency keys for a retry.
 */
export function useSaveNow(seriesId: string, seriesVersion: number) {
  const save = useV2Save(seriesId, seriesVersion);
  const runRef = useRef(save.run);
  // Undo must use the latest series version, not the one at the tap (nor one older than its own save left)
  useEffect(() => { runRef.current = save.run; });
  const seq = useRef(0);
  const [toast, setToast] = useState<V2ToastState | null>(null);
  const show = useCallback((text: string, onUndo?: () => void) => { seq.current += 1; setToast({ seq: seq.current, text, onUndo }); }, []);
  const [fail, setFail] = useState<string | null>(null);
  const clearFail = useCallback(() => setFail(null), []);
  useEffect(() => {
    if (!fail) return undefined;
    const t = window.setTimeout(clearFail, FAIL_MS);
    return () => window.clearTimeout(t);
  }, [fail, clearFail]);
  const done = useCallback((n: number) => setToast((t) => (t && t.seq === n ? null : t)), []);

  // A tap while a save (or an Undo) runs sends nothing and is not a failure: `busy`, with no words for any caller to show.
  const going = useRef(false);
  const runOnce = async (steps: WriteStep[], atLeast?: number | null): Promise<boolean> => {
    going.current = true;
    try { return await runRef.current(steps, atLeast); } finally { going.current = false; }
  };
  const saveNow = async (
    steps: WriteStep[], before: readonly (StepBefore | null | undefined)[] = [], label: string = SAVED_TEXT, opts: SaveNowOpts = {},
  ): Promise<{ ok: boolean; error: string | null; busy?: boolean; landed?: number; total?: number; raw?: { text: string; network: boolean } | null; note?: string }> => {
    if (!steps.length) return { ok: false, error: null };
    if (going.current) return { ok: false, error: '', busy: true };
    setFail(null);
    const ok = await runOnce(steps);
    if (!ok) {
      // the words come from the error itself, not from run()'s state, whose render may not have landed yet on a slow phone
      await new Promise((r) => { setTimeout(r, 0); });
      // a run that stopped part-way says how many steps are in
      const part = save.lastRun.current;
      const raw = save.rawError.current;
      const out = { ok: false, error: save.thrown.current ? commandErrorMessage(save.thrown.current) : NOT_SAVED_TEXT, raw };
      if (raw && opts.ranNothing?.(raw)) save.forget();
      const ran = part.total === steps.length;
      if (opts.showFail && ran) setFail(out.error);
      return { ...out, ...(ran ? { landed: part.landed, total: part.total } : {}) };
    }
    const inverse = opts.noUndo ? null : undoPlan(steps, before);
    const left = save.leftVersion.current;
    const onUndo = inverse
      ? () => {
        void (async () => {
          if (going.current) return; // a second tap on Undo, or one while another save runs
          if (await runOnce(inverse, left)) show(UNDONE_TEXT);
          else show(opts.undoFailedText ?? UNDO_FAILED_TEXT);
        })();
      }
      : undefined;
    // quiet: no new toast, and one already showing goes too
    if (opts.quiet) setToast(null); else show(label, onUndo);
    const note = save.extraNote.current;
    return { ok: true, error: null, ...(note ? { note } : {}) };
  };
  return { saveNow, fail, clearFail, toast, onToastDone: done, busy: save.busy, error: save.error, failed: save.failed, forget: save.forget };
}
