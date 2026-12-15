import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { V2Sheet } from './V2Sheet';
import { OFFLINE_SAVE_MESSAGE } from '../../shared/selfServeErrors';
import type { OwnerCommand } from '../../shared/seriesCommands';
import type { WriteStep } from './editorModel';
import './removeExtra.css';

/** Words for removing an added date (flag organiserExtraDate). Kept here, not in v2/copy.ts. */
const RX = {
  link: 'Remove this date',
  title: (d: string) => `Remove ${d}?`,
  body: 'Nobody has bought or joined. The date goes from the calendar and your other dates stay.',
  go: 'Remove this date',
  keep: 'Keep it',
  close: 'Close',
  toast: 'Date removed',
  failed: 'That did not work. Nothing has changed.',
  tickets: (n: number) => `${n === 1 ? '1 ticket' : `${n} tickets`} sold on this date, so it can only be cancelled.`,
  other: 'This date has other records, so it can only be cancelled.',
} as const;

export interface RemoveExtraValue {
  /** The added date on screen. */
  occurrenceId: string;
  seriesId: string;
  /** The server said this date can be removed, and it is today or later. */
  removable: boolean;
  /** The server said removable === false on a live series: the note explains why only Cancel is offered. */
  cancelOnly: boolean;
  ticketsSold: number;
  going: number;
  guestList: number;
  /** EditorV2's saveNow. */
  onSave: (steps: WriteStep[], before: [], label: string, opts: { noUndo: boolean }) => Promise<{ ok: boolean; error: string | null }>;
}

const Ctx = createContext<RemoveExtraValue | null>(null);
export const RemoveExtraProvider = Ctx.Provider;
export const useRemoveExtra = () => useContext(Ctx);

/** The context for the picked date: only a date made by hand (added_by_hand === true). Removable also needs the server's word, today or later, and a live series. */
export function removeExtraFor(
  seriesId: string, seriesStatus: string | null | undefined,
  d: { id: string; occurrence_date: string; added_by_hand?: boolean; removable?: boolean; tickets_sold?: number; going?: number; guest_list?: number } | null,
  today: string, onSave: RemoveExtraValue['onSave'],
): RemoveExtraValue | null {
  if (!d || d.added_by_hand !== true) return null;
  const live = seriesStatus !== 'ended' && seriesStatus !== 'cancelled';
  return {
    occurrenceId: d.id, seriesId, cancelOnly: d.removable === false && live, removable: d.removable === true && d.occurrence_date >= today && live,
    ticketsSold: d.tickets_sold ?? 0, going: d.going ?? 0, guestList: d.guest_list ?? 0, onSave,
  };
}

function removeDateCommand(occurrenceId: string): OwnerCommand {
  return { kind: 'series.remove_date', payload: { occurrence_id: occurrenceId, remove_extra: true } };
}

/** `error` is already the friendly text from commandErrorMessage (shared/selfServeErrors.ts): show it as it is. */
export function refusalText(error: string | null): string {
  if (!error || !error.trim()) return RX.failed;
  // Nothing is typed in this sheet, so the offline line drops its last sentence here (the shared text is unchanged).
  if (error === OFFLINE_SAVE_MESSAGE) return error.replace(/\s*What you typed is still here\.$/, '');
  return error;
}

/** Why a live added date that cannot be removed can only be cancelled (frames 08, 09). */
export function cancelOnlyText(v: Pick<RemoveExtraValue, 'ticketsSold' | 'going' | 'guestList'>): string {
  if (v.ticketsSold > 0) return RX.tickets(v.ticketsSold);
  const parts: string[] = [];
  if (v.going > 0) parts.push(v.going === 1 ? '1 person is going' : `${v.going} people are going`);
  if (v.guestList > 0) parts.push(v.going > 0 ? (v.guestList === 1 ? '1 is on the guest list' : `${v.guestList} are on the guest list`) : (v.guestList === 1 ? '1 person is on the guest list' : `${v.guestList} people are on the guest list`));
  if (parts.length) return `${parts.join(' and ')}, so it can only be cancelled.`;
  return RX.other;
}

function RemoveSheet({ dateLong, value, onClose }: { dateLong: string; value: RemoveExtraValue; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const inflight = useRef(false);
  const closeRef = useRef(onClose);
  const sendingRef = useRef(false);
  useEffect(() => { closeRef.current = onClose; });
  // The phone Back button closes the sheet only.
  useEffect(() => {
    window.history.pushState({ removeExtraSheet: true }, '');
    let popped = false;
    const onPop = () => {
      // Back while a removal is sending: keep the sheet, so a failure has somewhere to show.
      if (sendingRef.current) { window.history.pushState({ removeExtraSheet: true }, ''); return; }
      popped = true; closeRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (!popped && (window.history.state as { removeExtraSheet?: boolean } | null)?.removeExtraSheet) window.history.back();
    };
  }, []);
  const go = async () => {
    if (inflight.current) return;
    inflight.current = true; sendingRef.current = true; setError(null); setSending(true);
    try {
      const step: WriteStep = { part: 'date', target: 'series', id: value.seriesId, version: null, command: removeDateCommand(value.occurrenceId), order: 0 };
      const r = await value.onSave([step], [], RX.toast, { noUndo: true });
      if (r.ok) closeRef.current(); else setError(refusalText(r.error));
    } catch { setError(RX.failed); }
    finally { inflight.current = false; sendingRef.current = false; setSending(false); }
  };
  return (
    <V2Sheet open title={RX.title(dateLong.replace(/ \d{4}$/, ''))} onClose={() => { if (!sending) onClose(); }} closeWord={RX.close} className="cn1 rx1">
      <p className="cn1-p rx1-body">{RX.body}</p>
      {error && <p className="cn1-err" role="alert" data-testid="remove-extra-error">{error}</p>}
      <button type="button" className="cn1-main" data-testid="remove-extra-go" disabled={sending} onClick={() => void go()}>{RX.go}</button>
      <button type="button" className="cn1-ghost" data-testid="remove-extra-keep" disabled={sending} onClick={onClose}>{RX.keep}</button>
    </V2Sheet>
  );
}

/** "Remove this date" (frame 05) and its sheet (frame 06). */
export function RemoveExtraLink({ dateLong }: { dateLong: string }) {
  const value = useRemoveExtra();
  const [open, setOpen] = useState(false);
  if (!value) return null;
  return (
    <>
      <button type="button" className="rx1-link" data-testid="remove-extra-open" onClick={() => setOpen(true)}>{RX.link}</button>
      {open && <RemoveSheet dateLong={dateLong} value={value} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The one line above the cancel control of an added date that cannot be removed (frames 08, 09). */
export function CancelOnlyNote() {
  const value = useRemoveExtra();
  if (!value?.cancelOnly) return null;
  return <p className="rx1-why" data-testid="cancel-only-note">{cancelOnlyText(value)}</p>;
}

/** The night to show once the one on screen is gone (removed): the next coming date after it, else the last one left. */
export function nextComingAfter<T extends { occurrence_date: string }>(coming: T[], goneDate: string | undefined | false | null): T | undefined {
  if (!goneDate) return undefined;
  return coming.find((d) => d.occurrence_date > goneDate) ?? coming[coming.length - 1];
}
