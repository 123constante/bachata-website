// The Repeats and End sheets' dry run: how many coming nights a new day or last date adds, removes,
// cancels and keeps, shown before anything is saved (same rules as screens/RepeatSheet.tsx).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { dayChangeCommand, type EventWorkspace } from '../../events/eventModel';
import type { OwnerCommand } from '../../shared/seriesCommands';
import { isOnboardingRefusal } from '../../shared/selfServeErrors';
import { weekdayOfKey } from '@/lib/londonDate';
import { previewRepeat } from '../data/repeat';
import { useGatedCopy } from '../onboarding/gate';
import { heldRefusal, useGateAnswer } from '../onboarding/gateRule';
import { REPEAT_COPY, oftenRule, parsePreview, previewFailure, previewLines, repeatAccess, repeatFailure, type Often, type PreviewLine, type RepeatPreview } from '../model/repeat';

/** The day (0-6) and last date (null = no end) a sheet would save. */
export interface RepeatPick {
  day: number; end: string | null;
  /** The pattern picked in the Repeats sheet; 'keep' = the stored pattern, only its last date changes. Absent = the stored weekly rule on `day`. */
  often?: Often | 'keep';
  /** Every 2 weeks: the date of the first week. */
  anchor?: string | null;
  /** The stored end is a number of times and was not touched: keep it. */
  keepEnd?: boolean;
}

/** The ONE set_recurrence command: the save, End's last night and the dry run all send this. */
export function repeatCommand(rule: unknown, { day, end, often, anchor, keepEnd }: RepeatPick): OwnerCommand {
  const stored = rule && typeof rule === 'object' ? (rule as Record<string, unknown>) : null;
  const base = dayChangeCommand(rule, day);
  // 'keep' never touches the stored pattern; weekdays belong to a weekly rule only
  const pattern = often && often !== 'keep' ? oftenRule({ day, often, anchor: anchor ?? null }) : stored && (often === 'keep' || stored.mode !== 'weekly') ? stored : base.payload;
  return { ...base, payload: { ...pattern, end: keepEnd && stored?.end ? stored.end : end ? { kind: 'until_date', date: end } : { kind: 'none' } } };
}

/** The pick EveryBody.endDo would save as a new last date; null = it ends the run, refuses, or nothing changes. */
export function endPick(ws: EventWorkspace, last: string | null, ruleDay: number, today: string): RepeatPick | null {
  const first = (ws.dates ?? []).map((x) => x.occurrence_date).filter((d) => d >= today).sort()[0];
  if (!last || !first || last < first || last < today || weekdayOfKey(last) !== ruleDay || last === ws.endedOn) return null;
  return { day: ruleDay, end: last, often: 'keep' };
}

/** Courses, ended and non-repeating events have no preview. A pattern picked in the Repeats sheet always has one, whatever is stored now. */
function previewable(ws: EventWorkspace, pick: RepeatPick): boolean {
  const s = ws.series;
  const mode = (s.recurrence_rule as { mode?: unknown } | null)?.mode;
  if (pick.often === 'keep' && mode !== 'weekly' && mode !== 'monthly') return false;
  if (pick.often) return s.format === 'recurring' && ['live', 'paused', 'draft'].includes(s.lifecycle_status);
  return mode === 'weekly' && repeatAccess({ format: s.format, lifecycle: s.lifecycle_status, rule: s.recurrence_rule }).mode === 'edit';
}

type Answer = { key: string; data: RepeatPreview } | { key: string; text: string };

const LOOKS = {
  fd: { note: 'fd-p', danger: 'fd-err', retry: 'fd-ghost' },
  v2: { note: 'txt', danger: 'txt', retry: 'btn sec' },
  evs: { note: 'evs-p', danger: 'evs-alert', retry: 'evs-ghost' },
} as const;

/**
 * `off`: the save button is off (still checking, or the check failed). `hold()`: call first on Save; true =
 * the setup gate holds this change, the gate sheet opens and nothing may be sent. `lines(look)`: what to show.
 */
export function useRepeatDryRun(ws: EventWorkspace | undefined, pick: RepeatPick | null) {
  const want = !!ws && !!pick && previewable(ws, pick);
  const gated = useGatedCopy();
  // a refused dry run writes a failed-change audit row, so one the gate would refuse is never sent
  const gate = useGateAnswer(ws?.organiserIds ?? [], want);
  const [refusal, setRefusal] = useState<unknown>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [nonce, setNonce] = useState(0);
  const seq = useRef(0);

  const send = want && refusal === null && (gate.answer.s === 'pass' || gate.answer.s === 'unknown');
  // keyed by day, last date and retry count: an answer for an earlier pick is never shown
  const key = want ? `${pick.day}|${pick.end}|${pick.often}|${pick.anchor}|${pick.keepEnd}|${ws.series.version}#${nonce}` : '';
  useEffect(() => {
    if (!send) return undefined;
    const mine = ++seq.current;
    const t = setTimeout(() => {
      const command = repeatCommand(ws!.series.recurrence_rule, pick!);
      previewRepeat(ws!.series.id, ws!.series.version, { ...command, payload: { ...command.payload, dry_run: true } }).then(
        (raw) => { if (seq.current === mine) setAnswer({ key, data: parsePreview(raw) }); },
        (e) => {
          if (seq.current !== mine) return;
          if (isOnboardingRefusal(e)) setRefusal(e);
          else setAnswer({ key, text: previewFailure(e) });
        },
      );
    }, 350);
    return () => { clearTimeout(t); seq.current += 1; };
    // the pick and the series are read through key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, send]);

  const held = !want ? null : refusal ?? (gate.answer.s === 'refuse' ? heldRefusal(gate.answer.organiserId) : null);
  const shown = send && answer?.key === key ? answer : null;
  const checking = want && !held && !shown;
  const failed = !!shown && 'text' in shown;

  const hold = (): boolean => {
    if (!held) return false;
    gated(held, repeatFailure);
    // a held refusal lets go once the re-read says pass (details finished elsewhere)
    void gate.recheck().then((a) => { if (a.s === 'pass') setRefusal(null); }, () => undefined);
    return true;
  };

  /** `skip`: lines the sheet shows in its own way. */
  const lines = (look: keyof typeof LOOKS, skip: readonly PreviewLine['key'][] = []): ReactNode => {
    if (!want) return null;
    const c = LOOKS[look];
    return (
      <div aria-live="polite" data-testid="dry-run">
        {held ? <p className={c.note} data-testid="dry-held">{REPEAT_COPY.gateHeld}</p>
          : !shown ? <p className={c.note} data-testid="dry-checking">{REPEAT_COPY.checking}</p>
            : 'text' in shown ? (
              <>
                <p className={c.danger} role="alert" data-testid="dry-error">{shown.text}</p>
                <button type="button" className={c.retry} data-testid="dry-retry" onClick={() => setNonce((n) => n + 1)}>{REPEAT_COPY.retry}</button>
              </>
            ) : previewLines(shown.data).filter((l) => !skip.includes(l.key)).map((l) => (
              <p key={l.key} className={l.tone === 'danger' ? c.danger : c.note} style={l.tone === 'danger' ? { color: '#B42318' } : undefined} data-testid={`dry-line-${l.key}`}>{l.text}</p>
            ))}
      </div>
    );
  };

  return { off: checking || failed, checking, data: shown && 'data' in shown ? shown.data : null, hold, lines };
}
