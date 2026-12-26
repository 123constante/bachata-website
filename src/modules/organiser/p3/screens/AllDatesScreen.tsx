import { useCallback, useEffect, useState } from 'react';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import { londonTodayKey } from '@/lib/londonDate';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { L, MONTH_COPY, addDateWhy, monthAccess, type MonthDraft } from '@/modules/organiser/p3/model';
import { kindOfWorkspace, partialOf } from '@/modules/organiser/p3/data/eventPage';
import { allDatesOf, emptyDatesCopy, olderDatesNote, seriesFactsOf, tagClass, type DateEntry, type DateFilter } from '@/modules/organiser/p3/data/dates';
import { useOlderDates, withOlder } from '@/modules/organiser/p3/data/olderDates';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { AddMonthSheet, dropMonthDraft, firstMonthDraft, keptMonthDraft } from '@/modules/organiser/p3/screens/AddMonthSheet';
import { DateSheets, type DateOpen } from '@/modules/organiser/p3/screens/DateSheet';
import { WorkspaceGate } from '@/modules/organiser/p3/screens/EventPage';
import { RetryButton } from '@/modules/organiser/p3/screens/parts';
import { useToast } from '@/modules/organiser/p3/screens/Toast';

function DateRowButton({ e, onOpen }: { e: DateEntry; onOpen: (e: DateEntry) => void }) {
  const off = e.facts.state !== 'scheduled';
  return (
    <button type="button" className="nb-chip" data-testid="p3-date-row" data-state={e.facts.state} onClick={() => onOpen(e)}>
      <span className={off ? 'p3-struck' : ''}>{e.label}</span>
      {e.tags.map((t) => <span key={t} className={tagClass(t)}>{t}</span>)}
    </button>
  );
}

const LOAD_OLDER = 'Load older dates';

function AllDates({ ws: ws0 }: { ws: EventWorkspace }) {
  const today = londonTodayKey();
  const [filter, setFilter] = useState<DateFilter>('coming');
  const [open, setOpen] = useState<DateOpen>(null);
  const toast = useToast(ws0.series.id, ws0.series.version);
  const close = useCallback(() => setOpen(null), [setOpen]);
  // F-27: older dates load when the person taps for them; the sheets then see every date
  const [wantOlder, setWantOlder] = useState(false);
  const older = useOlderDates(ws0, wantOlder);
  const ws = older.data ? withOlder(ws0, older.data) : ws0;
  const view = allDatesOf(ws, today, filter);
  const addWhy = addDateWhy(seriesFactsOf(ws, today));
  // Add next month (website slice B): a course's foot button; its draft outlives Close and a sign-in round trip
  const course = kindOfWorkspace(ws) === 'course';
  const month = monthAccess(ws.series.lifecycle_status);
  const seriesId = ws0.series.id;
  // back from signing in again: the kept draft opens the sheet as it was
  const [kept] = useState(() => (course ? keptMonthDraft(seriesId) : null));
  const [monthOpen, setMonthOpen] = useState(!!kept);
  const [draft, setDraft] = useState<MonthDraft | null>(kept);
  useEffect(() => { if (kept) dropMonthDraft(seriesId); }, [kept, seriesId]);
  const openMonth = () => { if (!draft) setDraft(firstMonthDraft(ws, today)); setMonthOpen(true); };
  // an older read sends no next_before: it can only say so (partialOf), not page
  // F6: when the page guard stopped the walk, tapping again does nothing, so no button
  const stopped = !!older.data && !older.data.complete;
  const canPage = ws.hasMore && !!ws0.nextBefore && !stopped;
  // F1: after a failed older read the button is not on screen, so the note must not name it
  const partial = canPage && !older.isError ? olderDatesNote(ws, LOAD_OLDER) : partialOf(ws);
  const name = ws.series.name.trim() || L.noName;
  return (
    <WeekShell back={name} to={P3_PATHS.event(ws.series.id)} title={L.allDates} small={name} data-testid="p3-all-dates-screen">
      <div className="nb-chips" role="group" aria-label={L.allDates} data-testid="p3-date-filters">
        {L.dateFilters.map(([k, label]) => (
          <button key={k} type="button" className="nb-chip" aria-pressed={filter === k} onClick={() => setFilter(k)} data-testid={`p3-filter-${k}`}>
            {label} <span className="p3-num">{view.counts[k]}{view.atLeast.includes(k) ? '+' : ''}</span>
          </button>
        ))}
      </div>
      {partial && <p className="p3-note" data-testid="p3-partial">{partial}</p>}
      {view.rows.length ? (
        <div className="nb-chips" data-testid="p3-date-list">
          {view.rows.map((e) => (
            <DateRowButton key={e.id ?? `break-${e.date}`} e={e}
              onOpen={(x) => setOpen(x.id ? { kind: 'date', id: x.id } : { kind: 'break', date: x.date })} />
          ))}
        </div>
      ) : (
        <p className="nb-why" data-testid="p3-dates-empty">{emptyDatesCopy(ws, today, filter)}</p>
      )}
      {older.isError && !older.isFetching ? (
        <div className="p3-state" data-testid="p3-older-error">
          <p>Older dates didn&rsquo;t load. Check your connection, then try again.</p>
          <RetryButton onClick={() => void older.refetch()} />
        </div>
      ) : canPage && (
        <button type="button" className="nb-chip wk-wide" disabled={older.isFetching} onClick={() => setWantOlder(true)} data-testid="p3-load-older">
          {older.isFetching ? <>Loading older dates&hellip;</> : LOAD_OLDER}
        </button>
      )}
      <div className="p3-tray">
        {course ? (month.can
          ? <button type="button" className="p3-btn" onClick={openMonth} data-testid="p3-add-month">{MONTH_COPY.button}</button>
          : <p className="p3-note" data-testid="p3-month-why">{month.why}</p>
        ) : (
          <>
            <button type="button" className="p3-btn" disabled={!!addWhy} onClick={() => setOpen({ kind: 'add' })} data-testid="p3-add-date">{L.addDate}</button>
            {addWhy && <p className="p3-note" data-testid="p3-add-why">{addWhy}</p>}
          </>
        )}
      </div>
      {course && monthOpen && draft && (
        <AddMonthSheet ws={ws} today={today} draft={draft} onDraft={setDraft} onClose={() => setMonthOpen(false)}
          onAdded={(n) => { setMonthOpen(false); setDraft(null); setFilter('coming'); toast.show({ text: MONTH_COPY.done(n), undo: null }); }} />
      )}
      <DateSheets ws={ws} today={today} open={open} onClose={close} onDone={(d) => { setOpen(null); toast.show(d); }} />
      {toast.node}
    </WeekShell>
  );
}

/** C3 All dates (W2b): every date, filtered; past the newest 100 a tap loads the older ones (F-27). */
export function AllDatesScreen() {
  return <WorkspaceGate>{(ws) => <AllDates ws={ws} />}</WorkspaceGate>;
}
