// The admin "Type" row with its real data and saves. The drawn parts are in TypeChange.tsx.
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useInRouterContext } from 'react-router-dom';
import { londonTodayKey, weekdayOfKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../../events/eventModel';
import { collapseToOneDate, runSeriesCommand } from '../../shared/selfServeApi';
import { invalidatePublicEventCaches } from '../../shared/publicCache';
import { envelope, newIdempotencyKey, upsertCommand, withSeriesName } from '../../shared/seriesCommands';
import { commandErrorMessage } from '../../shared/selfServeErrors';
import { RepeatSheetV2, bookedOffPattern } from './RepeatSheetV2';
import { TypeRow, TypeSheets, type EventType, type TypeStep } from './TypeChange';
import { saveFailure } from './saveFailure';
import { repeatCommand, type RepeatPick } from './useRepeatDryRun';
import { useReloadWorkspace } from './useReloadWorkspace';
import { OpenNight } from './EveryBody';

export function TypeControl({ ws }: { ws: EventWorkspace }) {
  const today = londonTodayKey();
  const [step, setStep] = useState<TypeStep>({ kind: 'closed' });
  const reload = useReloadWorkspace(ws.series.id);
  const qc = useQueryClient();
  const keys = useRef(new Map<string, string>());
  const going = useRef(false);
  const pick = useRef<RepeatPick | null>(null);
  const [toNight, setToNight] = useState<string | null>(null);
  const inRouter = useInRouterContext();

  const format = ws.series.format;
  const type: EventType = format === 'festival' ? 'festival' : format === 'one_off' ? 'oneoff' : 'repeats';
  const running = ws.dates.filter((d) => d.lifecycle_status !== 'cancelled');
  const coming = running
    .filter((d) => d.occurrence_date >= today)
    .sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date))
    .map((d) => ({ id: d.id, date: d.occurrence_date, booked: (d.tickets_sold ?? 0) + (d.going ?? 0) + (d.guest_list ?? 0) }));
  const dateCount = ws.total ?? ws.dates.length;
  const allCancelled = dateCount > 0 && (ws.dateCounts ? ws.dateCounts.upcoming + ws.dateCounts.past === 0 : running.length === 0);
  // Look only when archived; nothing to change when every date is cancelled.
  if (ws.series.lifecycle_status === 'archived' || allCancelled) return null;

  // An answer for a sheet the person has since closed does not open it again.
  const answer = (next: TypeStep) => setStep((s) => (s.kind === 'closed' ? s : next));

  const save = async (to: EventType, keep: string | null) => {
    if (going.current) return;
    const rule = to === 'repeats' ? pick.current : null;
    // Someone may have booked since the pattern was picked (a reload shows it): back to the sheet, which says so.
    if (rule?.often && rule.often !== 'keep' && bookedOffPattern(ws, today, { day: rule.day, often: rule.often, anchor: rule.anchor ?? null }, rule.end).length) { setStep({ kind: 'repeat' }); return; }
    going.current = true;
    setStep({ kind: 'confirm', to, keep, busy: true });
    // One key for one choice: a retry after a dropped connection is the same write.
    const id = `${to}|${keep}|${rule?.day}|${rule?.end}|${rule?.often}|${rule?.anchor}`;
    const key = keys.current.get(id) ?? newIdempotencyKey();
    keys.current.set(id, key);
    try {
      if (type === 'repeats' && to === 'oneoff') {
        await collapseToOneDate(ws.series.id, ws.series.version, keep as string, key);
      } else {
        const payload = to === 'repeats'
          ? { format: 'recurring', ...(rule ? { recurrence_rule: repeatCommand(null, rule).payload } : {}) }
          : { format: to === 'festival' ? 'festival' : 'one_off', recurrence_rule: null };
        await runSeriesCommand(envelope(ws.series.id, ws.series.version, withSeriesName(upsertCommand(payload), ws.series.name), key));
      }
      keys.current.clear();
      await reload();
      answer({ kind: 'closed' });
    } catch (e) {
      const why = saveFailure(e);
      if (why.kind === 'refused') keys.current.delete(id);
      answer({ kind: 'confirm', to, keep, failed: why.kind === 'retry' ? why.failed : commandErrorMessage(e), reload: why.kind === 'retry' && why.reload });
    } finally {
      // A save whose answer was lost may still have landed.
      invalidatePublicEventCaches(qc);
      going.current = false;
    }
  };

  const reread = async () => {
    if (step.kind !== 'confirm') return;
    const { to, keep } = step;
    keys.current.clear();
    setStep({ kind: 'confirm', to, keep, busy: true });
    await reload();
    answer({ kind: 'confirm', to, keep });
  };

  const startDate = coming[0]?.date ?? running.map((d) => d.occurrence_date).sort().pop() ?? today;

  return (
    <>
      <TypeRow type={type} onOpen={() => { pick.current = null; setStep({ kind: 'choose' }); }} />
      <TypeSheets type={type} coming={coming} dateCount={dateCount} today={today}
        // A kept date that is no longer coming (cancelled elsewhere) sends the person back to pick again.
        step={step.kind === 'confirm' && type === 'repeats' && step.to === 'oneoff' && step.keep && !coming.some((d) => d.id === step.keep) ? { kind: 'pick', keep: null } : step}
        // Not closed mid-save: its answer, a failure most of all, has to be seen.
        onStep={(s) => { if (!going.current) setStep(s); }} onSave={(to, keep) => void save(to, keep)} onReload={() => void reread()} />
      {step.kind === 'repeat' && (
        <RepeatSheetV2 ws={ws} day={weekdayOfKey(startDate)} endedOn={null} startDate={startDate} today={today} always
          onSave={(day, end, pattern) => { pick.current = { ...pattern, day, end }; return save('repeats', null); }}
          onCancelDate={(date, id) => { setStep({ kind: 'closed' }); setToNight(id ?? ws.dates.find((x) => x.occurrence_date === date)?.id ?? null); }}
          onClose={() => setStep({ kind: 'closed' })} />
      )}
      {toNight && inRouter && <OpenNight id={toNight} onOpened={() => setToNight(null)} />}
    </>
  );
}
