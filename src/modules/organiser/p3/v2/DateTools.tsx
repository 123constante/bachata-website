// The All dates list with its tools: the running-out warning, "running since", find a date, and Select to cancel or move one or several.
import { useEffect, useState } from 'react';
import { buildSignInHref, stashPendingReturnTo } from '@/lib/authRouting';
import { addDaysToKey } from '@/lib/londonDate';
import { shiftRefusal } from '../../flows/change/changeModel';
import { fullDate } from '../../shared/dateWords';
import type { SeriesWorkspace, WorkspaceDate } from '../../shared/seriesModel';
import { OneOffCancelSheet } from './CancelNight';
import { DATE_TAG_WORD, dateTagOf } from './editorModel';
import { dropKeptDates, keepDates, readKeptDates, type CancelDates } from './useCancelDates';
import { V2Sheet } from './V2Sheet';
import { bookedOf, listJoin, shortLabel } from './whenModel';
import './cancelSheets.css';
import './datesSheet.css';

const LOW = 3;
const PAGE = 20;
const MAX_DAYS = 365;
const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'} booked`;
const dateCount = (n: number) => `${n} ${n === 1 ? 'date' : 'dates'}`;

/** Who a move emails, from the reply. `noAddress` already counts the guest list. null: the server said nothing about email. */
type MoveNotices = { people: number; noAddress: number } | null;
export type MoveDates = (dates: readonly WorkspaceDate[], days: number) => Promise<
  { ok: true; count: number; notices: MoveNotices } | { ok: false; error: string | null; signedOut?: true }>;

function movedWords(asked: number, count: number, notices: MoveNotices): string {
  const missed = asked - count;
  return [
    `${dateCount(count)} moved.`,
    missed > 0 ? `${dateCount(missed)} did not move: already cancelled or passed.` : '',
    notices && notices.people > 0 ? `${notices.people} ${notices.people === 1 ? 'person' : 'people'} will be emailed.` : '',
    notices && notices.noAddress > 0 ? `${notices.noAddress} could not be emailed, so you may want to tell them yourself.` : '',
  ].filter(Boolean).join(' ');
}

// The typed number of days survives the sign-in trip, next to the ticked dates.
const daysKey = (seriesId: string) => `ev2-dates-days:${seriesId}`;
const keepDays = (seriesId: string, v: string) => { try { sessionStorage.setItem(daysKey(seriesId), v); } catch { /* storage blocked */ } };
const readDays = (seriesId: string) => { try { return sessionStorage.getItem(daysKey(seriesId)); } catch { return null; } };
const dropDays = (seriesId: string) => { try { sessionStorage.removeItem(daysKey(seriesId)); } catch { /* storage blocked */ } };

function warningOf(left: number, status: string): string | null {
  if (left > LOW || !['live', 'paused', 'draft'].includes(status)) return null;
  if (status === 'paused') return left === 0 ? 'Paused, with no dates left. Add one before you turn it back on.' : `Paused, with only ${dateCount(left)} left.`;
  if (status === 'draft') return left === 0 ? 'No dates yet. Add one before you publish.' : `Only ${dateCount(left)} so far.`;
  return left === 0 ? 'No dates left. Dancers see "No date announced yet".' : `Only ${dateCount(left)} left. After that dancers see "No date announced yet".`;
}

export function DateTools({ ws, dates, today, status, onPick, onCancel, onMove, goSignIn }: {
  ws?: SeriesWorkspace & { hasMore?: boolean }; dates: readonly WorkspaceDate[]; today: string; status: string; onPick: (id: string) => void;
  onCancel?: CancelDates;
  /** Moves the ticked dates. Shown only on picked dates: a weekly or monthly rule would put them straight back. */
  onMove?: MoveDates;
  /** Sign-in path; tests replace it. */
  goSignIn?: (href: string) => void;
}) {
  const seriesId = ws?.series.id ?? '';
  const [kept] = useState(() => (onCancel ? readKeptDates(seriesId) : null));
  useEffect(() => { if (kept) { dropKeptDates(seriesId); dropDays(seriesId); } }, [kept, seriesId]);
  const [find, setFind] = useState(kept?.find ?? '');
  const [selecting, setSelecting] = useState(!!kept);
  const [ticked, setTicked] = useState<string[]>(kept?.ticked ?? []);
  const [asking, setAsking] = useState(false);
  const [keptDays] = useState(() => (kept ? readDays(seriesId) : null));
  const [moving, setMoving] = useState(false);
  const [days, setDays] = useState(keptDays?.replace('-', '') ?? '7');
  const [earlier, setEarlier] = useState(!!keptDays?.startsWith('-'));
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [moved, setMoved] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const sorted = [...dates].sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
  // More dates than were read: a count from this list alone would be a guess, so no warning.
  const warning = ws && !ws.hasMore ? warningOf(sorted.filter((d) => d.lifecycle_status !== 'cancelled').length, status) : null;
  const run = (ws?.dates ?? []).filter((d) => d.occurrence_date < today && d.lifecycle_status !== 'cancelled').length;
  const since = ws?.series.default_start_date ?? null;
  const q = find.trim().toLowerCase();
  const found = q ? sorted.filter((d) => `${fullDate(d.occurrence_date)} ${shortLabel(d.occurrence_date)}`.toLowerCase().includes(q)) : sorted;
  const rows = found.slice(0, shown);
  const more = found.length - rows.length;
  // A date cancelled meanwhile drops out by itself.
  const picked = sorted.filter((d) => ticked.includes(d.id) && d.lifecycle_status !== 'cancelled');
  const tickable = found.filter((d) => d.lifecycle_status !== 'cancelled');
  const allOn = tickable.length > 0 && tickable.every((d) => ticked.includes(d.id));
  const bookedNights = picked.filter((d) => bookedOf(d) > 0);
  const bookedPeople = bookedNights.reduce((n, d) => n + bookedOf(d), 0);
  const bookedLine = bookedPeople > 0 ? `${people(bookedPeople)} on ${listJoin(bookedNights.map((d) => shortLabel(d.occurrence_date)))}.` : null;
  const one = picked.length === 1;
  const canMove = !!onMove && !!ws && shiftRefusal(ws.series.recurrence_rule) === null;
  const typed = Number(days);
  const shift = Number.isInteger(typed) && typed >= 1 && typed <= MAX_DAYS ? typed * (earlier ? -1 : 1) : 0;
  const past = picked.some((d) => addDaysToKey(d.occurrence_date, shift) < today);
  // The server sent no numbers for a date: never shown as nobody booked.
  const unknown = picked.some((d) => d.tickets_sold === undefined && d.going === undefined && d.guest_list === undefined);
  // Guest list entries hold no contact, so the server cannot email them.
  const guests = picked.reduce((n, d) => n + (d.guest_list ?? 0), 0);
  const mailable = picked.some((d) => (d.tickets_sold ?? 0) + (d.going ?? 0) > 0);
  const placesLine = [
    bookedPeople > 0 ? `${bookedPeople} ${bookedPeople === 1 ? 'place' : 'places'} booked on ${listJoin(bookedNights.map((d) => shortLabel(d.occurrence_date)))}.` : unknown ? '' : 'Nobody is booked on ' + (one ? 'this date.' : 'these dates.'),
    unknown ? 'We could not count everyone booked.' : '',
    mailable || unknown ? 'Booked people get an email with the new date.' : '',
    guests > 0 ? `${guests} on the guest list cannot be emailed, so tell them yourself.` : '',
  ].filter(Boolean).join(' ');

  const stop = () => { setSelecting(false); setTicked([]); setAsking(false); setMoving(false); setProblem(null); };
  const move = async () => {
    if (!onMove || sending || !shift || past) return;
    setSending(true); setProblem(null);
    try {
      const r = await onMove(picked, shift);
      if (r.ok === true) { setMoved(movedWords(picked.length, r.count, r.notices)); stop(); return; }
      setProblem(r.error);
      if (r.signedOut) setSignedOut(true);
    } finally { setSending(false); }
  };
  const signIn = () => {
    const back = `${window.location.pathname}${window.location.search}`;
    keepDates(seriesId, { ticked, find });
    keepDays(seriesId, `${earlier ? '-' : ''}${days}`);
    stashPendingReturnTo(back);
    const href = buildSignInHref(back);
    if (goSignIn) goSignIn(href); else window.location.assign(href);
  };

  return (
    <>
      {warning && <p className="dt-warn" role="status" data-testid="dates-low">{warning}</p>}
      {run > 0 && since && <p className="dt-since" data-testid="dates-since">Running since {fullDate(since)} &middot; {run}{ws?.hasMore ? '+' : ''} {run === 1 ? 'night' : 'nights'} so far</p>}
      {moved && <p className="dt-warn" role="status" data-testid="dates-moved">{moved}</p>}
      {sorted.length > 0 && (
        <div className="dt-bar">
          <input type="search" className="dt-find" aria-label="Find a date" placeholder="Find a date, e.g. 12 Mar" value={find} onChange={(e) => { setFind(e.target.value); setShown(PAGE); }} data-testid="dates-find" />
          {onCancel && <button type="button" className="dt-select" data-testid="dates-select" onClick={() => { setMoved(null); if (selecting) stop(); else setSelecting(true); }}>{selecting ? 'Done' : 'Select'}</button>}
        </div>
      )}
      {q && found.length === 0 && <p className="dt-since" role="status" data-testid="dates-none">No date found.</p>}
      <div className="ds-list">
        {rows.map((d) => {
          const tag = dateTagOf(d, status);
          const word = tag === 'cancelled' || tag === 'changed' ? DATE_TAG_WORD[tag] : '';
          const off = selecting && d.lifecycle_status === 'cancelled';
          const on = ticked.includes(d.id) && !off;
          return (
            <button key={d.id} type="button" className={`row${off ? ' dt-off' : ''}`} data-testid="dates-row" disabled={off} aria-pressed={selecting ? on : undefined}
              onClick={() => (selecting ? setTicked((t) => (on ? t.filter((x) => x !== d.id) : [...t, d.id])) : onPick(d.id))}>
              {selecting && <span className={`dt-box${on ? ' dt-on' : ''}`} aria-hidden="true">{on ? <>&#10003;</> : null}</span>}
              <span className="dt-main">
                <b>{fullDate(d.occurrence_date, today)}</b>
                {d.added_by_hand === true && <>{' '}<span className="x-pill" data-testid="extra-pill">Extra</span></>}
                {word && <>{' '}<small className="ds-tag">{word}</small></>}
                {bookedOf(d) > 0 && <small className="dt-booked" data-testid="dates-booked">{people(bookedOf(d))}</small>}
              </span>
              {!selecting && <span className="chev">&rsaquo;</span>}
            </button>
          );
        })}
      </div>
      {more > 0 && <button type="button" className="ds-more" data-testid="dates-more" onClick={() => setShown((n) => n + PAGE)}>Show {more} more {more === 1 ? 'date' : 'dates'}</button>}
      {selecting && (
        <div className="dt-act">
          <button type="button" className="dt-link" data-testid="dates-all" disabled={tickable.length === 0}
            onClick={() => setTicked((t) => (allOn ? t.filter((id) => !tickable.some((d) => d.id === id)) : [...new Set([...t, ...tickable.map((d) => d.id)])]))}>{allOn ? 'Clear all' : 'Select all'}</button>
          <button type="button" className="dt-btn" data-testid="dates-cancel" disabled={picked.length === 0} onClick={() => setAsking(true)}>Cancel {picked.length || ''}</button>
          {canMove && <button type="button" className="dt-btn dt-move" data-testid="dates-move" disabled={picked.length === 0} onClick={() => { setProblem(null); setMoving(true); }}>Move {picked.length || ''}</button>}
          {ws?.series.format === 'course' && <p className="dt-note">A cancelled class gets a new one added at the end.</p>}
        </div>
      )}
      {asking && picked.length > 0 && onCancel && (
        <OneOffCancelSheet dateLong={shortLabel(picked[0].occurrence_date)} soldCount={0} onKeep={() => setAsking(false)}
          night={{
            title: one ? `Cancel ${shortLabel(picked[0].occurrence_date)}?` : `Cancel ${picked.length} dates?`,
            body: `${bookedLine ? `${bookedLine} ` : ''}Dancers will see ${one ? 'this date is' : 'these dates are'} cancelled.`,
            yes: one ? 'Yes, cancel it' : 'Yes, cancel them', booked: false,
          }}
          onCancel={async (reason) => {
            const r = await onCancel(picked, reason);
            if (r.ok) stop(); else if (r.signedOut) setSignedOut(true);
            return r;
          }} />
      )}
      {moving && picked.length > 0 && (
        <V2Sheet open title={`Move ${dateCount(picked.length)}`} onClose={() => { if (!sending) setMoving(false); }} closeWord="Close" className="cn1">
          <div className="dt-seg" role="group" aria-label="Which way">
            <button type="button" aria-pressed={!earlier} disabled={sending} onClick={() => setEarlier(false)} data-testid="dates-later">Later</button>
            <button type="button" aria-pressed={earlier} disabled={sending} onClick={() => setEarlier(true)} data-testid="dates-earlier">Earlier</button>
          </div>
          <label className="dt-days">By how many days?
            <input type="number" inputMode="numeric" min={1} max={MAX_DAYS} step={1} value={days} disabled={sending} onChange={(e) => setDays(e.target.value)} data-testid="dates-days" />
          </label>
          {shift !== 0 && (
            <ul className="dt-moves" data-testid="dates-moves">
              {picked.map((d) => <li key={d.id}><span>{shortLabel(d.occurrence_date)}</span><span>to</span><b>{shortLabel(addDaysToKey(d.occurrence_date, shift))}</b></li>)}
            </ul>
          )}
          <p className="cn1-note" data-testid="dates-move-booked">{placesLine}</p>
          {shift === 0 && <p className="cn1-err" role="alert">Type a whole number from 1 to {MAX_DAYS}.</p>}
          {shift !== 0 && past && <p className="cn1-err" role="alert" data-testid="dates-move-past">A date cannot move into the past.</p>}
          {problem && <p className="cn1-err" role="alert" data-testid="dates-move-error">{problem}</p>}
          <button type="button" className="cn1-main" data-testid="dates-move-go" disabled={sending || !shift || past} onClick={() => void move()}>{sending ? <>Moving&hellip;</> : `Move ${dateCount(picked.length)}`}</button>
        </V2Sheet>
      )}
      {signedOut && (
        <V2Sheet open title="Sign in to finish" onClose={() => setSignedOut(false)} closeWord="Close" className="cn1">
          <p className="cn1-p">You are signed out. Nothing was saved. Your ticked dates are kept.</p>
          <button type="button" className="cn1-main" data-testid="dates-signin" onClick={signIn}>Sign in</button>
        </V2Sheet>
      )}
    </>
  );
}
