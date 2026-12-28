// The Dates page tools: running-out warning, "running since" line, find a date, and Select to cancel or move several dates.
// Presentational: what a cancel or a move sends is passed in (onCancel, onMove); without them the answer is "Not saved".
import { useState } from 'react';
import { addDaysToKey } from '@/lib/londonDate';
import { fullDate } from '../../shared/dateWords';
import type { SeriesWorkspace, WorkspaceDate } from '../../shared/seriesModel';
import { CancelReason } from './CancelReason';
import type { CancelResult } from './CancelNight';
import { DATE_TAG_WORD, dateTagOf } from './editorModel';
import { V2Sheet } from './V2Sheet';
import { shortLabel } from './whenModel';
import './cancelSheets.css';
import './datesSheet.css';

const LOW = 3;
const PAGE = 20;
const notSaved = async (): Promise<CancelResult> => ({ ok: false, error: 'Not saved. Your choices are still here.' });
const bookedOf = (d: WorkspaceDate) => (d.tickets_sold ?? 0) + (d.going ?? 0) + (d.guest_list ?? 0);
const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'} booked`;
const dateCount = (n: number) => `${n} ${n === 1 ? 'date' : 'dates'}`;

function warningOf(left: number, status: string): string | null {
  if (left > LOW) return null;
  if (status === 'ended') return null;
  if (status === 'paused') return left === 0 ? 'Paused, with no dates left. Add one before you turn it back on.' : `Paused, with only ${dateCount(left)} left.`;
  if (status === 'draft') return left === 0 ? 'No dates yet. Add one before you publish.' : `Only ${dateCount(left)} so far.`;
  return left === 0 ? 'No dates left. Dancers see "No date announced yet".' : `Only ${dateCount(left)} left. After that dancers see "No date announced yet".`;
}

export function DateTools({ ws, dates, today, onPick, onCancel, onMove }: {
  ws?: SeriesWorkspace; dates: readonly WorkspaceDate[]; today: string; onPick: (id: string) => void;
  onCancel?: (ids: string[], reason: string) => Promise<CancelResult>;
  onMove?: (ids: string[], days: number) => Promise<CancelResult>;
}) {
  const [find, setFind] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const [step, setStep] = useState<'cancel' | 'move' | null>(null);
  const [days, setDays] = useState('7');
  const [earlier, setEarlier] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);

  const status = ws?.series.lifecycle_status ?? 'live';
  const rule = ws?.series.recurrence_rule as { mode?: unknown } | null | undefined;
  // The server moves several dates only for picked dates; a weekly or monthly rule would put them straight back.
  const canMove = !rule || typeof rule !== 'object' || rule.mode === 'custom';
  const course = ws?.series.format === 'course';
  const sorted = [...dates].sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
  const left = sorted.filter((d) => d.lifecycle_status !== 'cancelled').length;
  const run = (ws?.dates ?? []).filter((d) => d.occurrence_date < today && d.lifecycle_status !== 'cancelled').length;
  const since = ws?.series.default_start_date ?? null;
  const q = find.trim().toLowerCase();
  const found = q ? sorted.filter((d) => fullDate(d.occurrence_date, today).toLowerCase().includes(q)) : sorted;
  const rows = found.slice(0, shown);
  const more = found.length - rows.length;
  const picked = sorted.filter((d) => ticked.includes(d.id));
  const tickable = found.filter((d) => d.lifecycle_status !== 'cancelled');
  const bookedNights = picked.filter((d) => bookedOf(d) > 0);
  const bookedPeople = bookedNights.reduce((n, d) => n + bookedOf(d), 0);
  const shift = (Number(days) || 0) * (earlier ? -1 : 1);
  const past = picked.some((d) => addDaysToKey(d.occurrence_date, shift) < today);

  const stop = () => { setSelecting(false); setTicked([]); setStep(null); setProblem(null); };
  const move = async () => {
    const r = onMove ? await onMove(ticked, shift) : await notSaved();
    if (r.ok) stop(); else setProblem(r.error);
  };

  return (
    <>
      {warningOf(left, status) && <p className="dt-warn" role="status" data-testid="dates-low">{warningOf(left, status)}</p>}
      {run > 0 && since && <p className="dt-since" data-testid="dates-since">Running since {fullDate(since)} &middot; {run} {run === 1 ? 'night' : 'nights'} so far</p>}
      {sorted.length > 0 && (
        <div className="dt-bar">
          <input type="search" className="dt-find" aria-label="Find a date" placeholder="Find a date, e.g. 12 Mar" value={find} onChange={(e) => { setFind(e.target.value); setShown(PAGE); }} data-testid="dates-find" />
          <button type="button" className="dt-select" data-testid="dates-select" onClick={() => (selecting ? stop() : setSelecting(true))}>{selecting ? 'Done' : 'Select'}</button>
        </div>
      )}
      {q && found.length === 0 && <p className="dt-since" data-testid="dates-none">No date found.</p>}
      <div className="ds-list">
        {rows.map((d) => {
          const tag = dateTagOf(d, status);
          const word = tag === 'cancelled' || tag === 'changed' ? DATE_TAG_WORD[tag] : '';
          const off = selecting && d.lifecycle_status === 'cancelled';
          const on = ticked.includes(d.id);
          return (
            <button key={d.id} type="button" className={`row${off ? ' dt-off' : ''}`} data-testid="dates-row" disabled={off} aria-pressed={selecting ? on : undefined}
              onClick={() => (selecting ? setTicked((t) => (on ? t.filter((x) => x !== d.id) : [...t, d.id])) : onPick(d.id))}>
              {selecting && <span className={`dt-box${on ? ' dt-on' : ''}`} aria-hidden="true">{on ? '✓' : ''}</span>}
              <span className="dt-main">
                <b>{fullDate(d.occurrence_date, today)}</b>
                {d.added_by_hand === true && <>{' '}<span className="x-pill" data-testid="extra-pill">Extra</span></>}
                {word && <>{' '}<small className="ds-tag">{word}</small></>}
                {bookedOf(d) > 0 && <small className="dt-booked">{people(bookedOf(d))}</small>}
              </span>
              {!selecting && <span className="chev">&rsaquo;</span>}
            </button>
          );
        })}
      </div>
      {more > 0 && <button type="button" className="ds-more" data-testid="dates-more" onClick={() => setShown((n) => n + PAGE)}>Show {more} more {more === 1 ? 'date' : 'dates'}</button>}
      {selecting && (
        <div className="dt-act">
          <button type="button" className="dt-link" data-testid="dates-all" onClick={() => setTicked(picked.length === tickable.length ? [] : tickable.map((d) => d.id))}>{picked.length === tickable.length && picked.length > 0 ? 'Clear all' : 'Select all'}</button>
          <button type="button" className="dt-btn dt-danger" data-testid="dates-cancel" disabled={picked.length === 0} onClick={() => setStep('cancel')}>Cancel {picked.length || ''}</button>
          {canMove && <button type="button" className="dt-btn" data-testid="dates-move" disabled={picked.length === 0} onClick={() => { setProblem(null); setStep('move'); }}>Move {picked.length || ''}</button>}
          {course && <p className="dt-note">A cancelled class gets a new one added at the end.</p>}
        </div>
      )}
      {step === 'cancel' && picked.length > 0 && (
        <CancelReason dates={picked.map((d) => d.occurrence_date)} sold={picked.reduce((n, d) => n + (d.tickets_sold ?? 0), 0)} booked={bookedNights.length > 0} savesToo={false}
          onClose={() => setStep(null)} onCancel={async (reason) => { const r = onCancel ? await onCancel(ticked, reason) : await notSaved(); if (r.ok) stop(); return r; }} />
      )}
      {step === 'move' && picked.length > 0 && (
        <V2Sheet open title={`Move ${dateCount(picked.length)}`} onClose={() => setStep(null)} closeWord="Close" className="cn1">
          <div className="dt-seg" role="group" aria-label="Which way">
            <button type="button" aria-pressed={!earlier} onClick={() => setEarlier(false)}>Later</button>
            <button type="button" aria-pressed={earlier} onClick={() => setEarlier(true)}>Earlier</button>
          </div>
          <label className="dt-days">By how many days?
            <input type="number" inputMode="numeric" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} data-testid="dates-days" />
          </label>
          <ul className="dt-moves">
            {picked.map((d) => <li key={d.id}><span>{shortLabel(d.occurrence_date)}</span><span>to</span><b>{shortLabel(addDaysToKey(d.occurrence_date, shift))}</b></li>)}
          </ul>
          {bookedPeople > 0 && <p className="cn1-note" data-testid="dates-move-booked">{people(bookedPeople)} on {bookedNights.map((d) => shortLabel(d.occurrence_date)).join(', ')}. {bookedPeople === 1 ? 'This person gets' : 'They get'} an email with the new date.</p>}
          {past && <p className="cn1-err" role="alert">A date cannot move into the past.</p>}
          {problem && <p className="cn1-err" role="alert">{problem}</p>}
          <button type="button" className="cn1-main" data-testid="dates-move-go" disabled={!shift || past} onClick={() => void move()}>Move {dateCount(picked.length)}</button>
        </V2Sheet>
      )}
    </>
  );
}
