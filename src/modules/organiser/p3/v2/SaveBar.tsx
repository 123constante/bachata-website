import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useQueryClient } from '@tanstack/react-query';
import { envelope, newIdempotencyKey } from '../../shared/seriesCommands';
import { invalidatePublicEventCaches } from '@/modules/organiser/shared/publicCache';
import { eventWorkspaceQueryKey, useSendOnce } from '../../shared/runCommands';
import { goLiveCheckQueryKey } from '../../shared/goLiveCheck';
import { ORGANISER_HOME_KEY, dateDetailQueryKey, occurrenceProgrammeQueryKey, runCommandBatch, seriesWorkspaceQueryKey, runDateCommands, runOccurrenceCommand, saveOccurrenceProgramme, saveOccurrenceProgrammes } from '../../shared/selfServeApi';
import { commandErrorMessage, isNetworkFailure } from '../../shared/selfServeErrors';
import { Sheet } from '../screens/Sheet';
import { V2 } from './copy';
import { runHeld, summaryOf, type SaveHold, type WriteStep } from './editorModel';

/**
 * The v2 save run: the plan in order, the idempotency key of a step that stopped kept for its retry (see runHeld).
 * The same change on many nights is one batch call, and so is a `together` pair.
 */
export function useV2Save(seriesId: string, seriesVersion: number) {
  const uid = useAuth().user?.id;
  const once = useSendOnce(seriesId);
  const qc = useQueryClient();
  const held = useRef<SaveHold | null>(null);
  // a second tap before the re-render that disables Save must not start a second run
  const running = useRef(false);
  // how many steps of the last run are in (a run that stopped part-way keeps the ones before the failure)
  const lastRun = useRef<{ landed: number; total: number }>({ landed: 0, total: 0 });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  // The refusal as the server sent it, for a caller that words one refusal itself (pause until). Never shown.
  const rawError = useRef<{ text: string; network: boolean } | null>(null);
  /** The error itself, for a screen with its own refusal words (go live). */
  const thrown = useRef<unknown>(null);
  /** The event version the last good run left: its Undo may be tapped before the page has read the event again. */
  const leftVersion = useRef<number | null>(null);
  /** The server's own words about a course's extra class after the last run (bring back), if it sent any. */
  const extraNote = useRef<string | null>(null);
  /** `atLeast`: a version known to be newer than the one a lost answer went against (a write that did land replays by its key, whatever the version). */
  const run = async (steps: WriteStep[], atLeast: number | null = null): Promise<boolean> => {
    if (!steps.length || running.current) return false;
    if (atLeast != null && held.current) held.current = { ...held.current, lost: undefined };
    running.current = true;
    lastRun.current = { landed: 0, total: 0 }; // never report an earlier run's counts for this one
    setBusy(true);
    setError(null);
    rawError.current = null;
    thrown.current = null;
    extraNote.current = null;
    try {
      const r = await runHeld(steps, held.current, Math.max(seriesVersion, atLeast ?? 0), async (step, v, occV, key) => {
        if (step.target === 'programme') return saveOccurrenceProgramme(step.id, occV ?? step.version ?? 0, step.payload ?? []);
        if (!step.command) return null;
        if (step.target === 'series') return once(step.command, v, key);
        const res = await runOccurrenceCommand(envelope(step.id, occV, step.command, key));
        const said = (res?.data?.extra_class as { message?: unknown } | undefined)?.message;
        if (typeof said === 'string') extraNote.current = said;
        return res;
      }, newIdempotencyKey, async (group, versions, keys, v) => (group[0].together
        // only the first event command carries the version; the server hands the next one the version it left
        ? runCommandBatch(group.map((s, i) => envelope(s.id, s.target !== 'series' ? versions[i] : group.findIndex((x) => x.target === 'series') === i ? v : null, s.command!, keys[i])))
        : group[0].target === 'programme'
        ? saveOccurrenceProgrammes(group.map((s, i) => ({ id: s.id, version: versions[i] ?? s.version ?? 0, sessions: s.payload ?? [] })))
        : runDateCommands(group.map((s, i) => envelope(s.id, versions[i], s.command!, keys[i])))));
      held.current = r.hold;
      lastRun.current = { landed: r.landed, total: steps.length };
      setFailed(r.failed);
      if (r.error) {
        thrown.current = r.error;
        const m = (r.error as { message?: unknown } | null)?.message;
        rawError.current = { text: typeof m === 'string' ? m : '', network: isNetworkFailure(r.error) };
        setError(commandErrorMessage(r.error));
        return false;
      }
      leftVersion.current = r.seriesVersion;
      return true;
    } finally {
      invalidatePublicEventCaches(qc);
      void qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(seriesId) });
      void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY }); // My events shows each date
      if (steps.some((s) => s.together)) { // what a single event command reloads by itself (useSendOnce)
        for (const queryKey of [seriesWorkspaceQueryKey(seriesId, uid), goLiveCheckQueryKey(seriesId)]) void qc.invalidateQueries({ queryKey });
      }
      for (const s of steps) {
        if (s.target === 'series') continue;
        void qc.invalidateQueries({ queryKey: occurrenceProgrammeQueryKey(s.id) });
        void qc.invalidateQueries({ queryKey: dateDetailQueryKey(s.id, uid) });
      }
      running.current = false;
      setBusy(false);
    }
  };
  const forget = () => { held.current = null; setFailed([]); setError(null); };
  return { run, busy, failed, error, forget, lastRun, rawError, thrown, leftVersion, extraNote };
}

/** Finding 12: a toast above the save bar, at most 2 lines, shown at least 4 s. */
function useV2Toast() {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!text) return undefined;
    const t = window.setTimeout(() => setText(null), 4500);
    return () => window.clearTimeout(t);
  }, [text]);
  const node = text ? <div className="v2-toast" role="status" data-testid="v2-toast">{text}</div> : null;
  return { show: setText, node };
}

/** The save bar: change summary + Undo + Save; Saving... and disabled while running; names a partial failure. */
function SaveBar({ changes, busy, failed, why, onUndo, onSave }: {
  changes: readonly string[]; busy: boolean; failed: readonly string[]; why: string | null; onUndo: () => void; onSave: () => void;
}) {
  if (!changes.length && !failed.length) return null;
  return (
    <div className="v2-savebar" data-testid="v2-savebar">
      <div className="v2-savebar-sum">
        {failed.length ? <span className="r4-err" role="alert" data-testid="v2-save-failed">{V2.notSaved(failed.join(', '))}</span>
          : <span data-testid="v2-save-summary">{summaryOf(changes)}</span>}
        {why && <span className="r4-hint" data-testid="v2-save-why"> {why}</span>}
      </div>
      <button type="button" className="r4-btn r4-btn-line" disabled={busy} onClick={onUndo} data-testid="v2-undo">{V2.undo}</button>
      <button type="button" className="r4-btn" disabled={busy || !!why || !changes.length} onClick={onSave} data-testid="v2-save">
        {busy ? V2.saving : V2.save}
      </button>
    </div>
  );
}

/** "You have unsaved changes": Save / Throw away changes / Keep editing. */
function UnsavedSheet({ busy, onSave, onThrow, onKeep }: { busy: boolean; onSave: () => void; onThrow: () => void; onKeep: () => void }) {
  return (
    <Sheet title={V2.unsavedTitle} onClose={onKeep} locked={busy}>
      <div className="r4-section r4-pick" data-testid="v2-unsaved">
        <button type="button" className="r4-btn v2-tap" disabled={busy} onClick={onSave} data-testid="v2-unsaved-save">{busy ? V2.saving : V2.save}</button>
        <button type="button" className="r4-btn r4-btn-quiet v2-tap" disabled={busy} onClick={onThrow} data-testid="v2-unsaved-throw">{V2.throwAway}</button>
        <button type="button" className="r4-btn r4-btn-line v2-tap" disabled={busy} onClick={onKeep} data-testid="v2-unsaved-keep">{V2.keepEditing}</button>
      </div>
    </Sheet>
  );
}
