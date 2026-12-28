// The All dates list with its tools: the running-out warning, "running since", find a date, and Select to cancel one or several.
import { useEffect, useState } from 'react';
import { buildSignInHref, stashPendingReturnTo } from '@/lib/authRouting';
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
const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'} booked`;
const dateCount = (n: number) => `${n} ${n === 1 ? 'date' : 'dates'}`;

function warningOf(left: number, status: string): string | null {
  if (left > LOW || !['live', 'paused', 'draft'].includes(status)) return null;
  if (status === 'paused') return left === 0 ? 'Paused, with no dates left. Add one before you turn it back on.' : `Paused, with only ${dateCount(left)} left.`;
  if (status === 'draft') return left === 0 ? 'No dates yet. Add one before you publish.' : `Only ${dateCount(left)} so far.`;
  return left === 0 ? 'No dates left. Dancers see "No date announced yet".' : `Only ${dateCount(left)} left. After that dancers see "No date announced yet".`;
}

export function DateTools({ ws, dates, today, status, onPick, onCancel, goSignIn }: {
  ws?: SeriesWorkspace & { hasMore?: boolean }; dates: readonly WorkspaceDate[]; today: string; status: string; onPick: (id: string) => void;
  onCancel?: CancelDates;
  /** Sign-in path; tests replace it. */
  goSignIn?: (href: string) => void;
}) {
  const seriesId = ws?.series.id ?? '';
  const [kept] = useState(() => (onCancel ? readKeptDates(seriesId) : null));
  useEffect(() => { if (kept) dropKeptDates(seriesId); }, [kept, seriesId]);
  const [find, setFind] = useState(kept?.find ?? '');
  const [selecting, setSelecting] = useState(!!kept);
  const [ticked, setTicked] = useState<string[]>(kept?.ticked ?? []);
  const [asking, setAsking] = useState(false);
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

  const stop = () => { setSelecting(false); setTicked([]); setAsking(false); };
  const signIn = () => {
    const back = `${window.location.pathname}${window.location.search}`;
    keepDates(seriesId, { ticked, find });
    stashPendingReturnTo(back);
    const href = buildSignInHref(back);
    if (goSignIn) goSignIn(href); else window.location.assign(href);
  };

  return (
    <>
      {warning && <p className="dt-warn" role="status" data-testid="dates-low">{warning}</p>}
      {run > 0 && since && <p className="dt-since" data-testid="dates-since">Running since {fullDate(since)} &middot; {run}{ws?.hasMore ? '+' : ''} {run === 1 ? 'night' : 'nights'} so far</p>}
      {sorted.length > 0 && (
        <div className="dt-bar">
          <input type="search" className="dt-find" aria-label="Find a date" placeholder="Find a date, e.g. 12 Mar" value={find} onChange={(e) => { setFind(e.target.value); setShown(PAGE); }} data-testid="dates-find" />
          {onCancel && <button type="button" className="dt-select" data-testid="dates-select" onClick={() => (selecting ? stop() : setSelecting(true))}>{selecting ? 'Done' : 'Select'}</button>}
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
      {signedOut && (
        <V2Sheet open title="Sign in to finish" onClose={() => setSignedOut(false)} closeWord="Close" className="cn1">
          <p className="cn1-p">You are signed out. Nothing was saved. Your ticked dates are kept.</p>
          <button type="button" className="cn1-main" data-testid="dates-signin" onClick={signIn}>Sign in</button>
        </V2Sheet>
      )}
    </>
  );
}
