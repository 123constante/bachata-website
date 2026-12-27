// MOCKUP ONLY. The "When is it?" sheet and the Reason sheet, drawn on the real V2Sheet shell.
// Wording is the approved page's. Copy marked NEW COPY is not on the approved page: owner pick needed.
// Buttons switch states only. Nothing is sent: Save hands the choices up to the page (onSaved).
import { useState, type ReactNode } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import '@/modules/organiser/p3/v2/v2.css';
import '@/modules/organiser/p3/v2/look.css';
import './editor.css';
import { TODAY, addDays, shortLabel, weekdayOf } from '../../shared/dates';
import { nthWeekday, type Answer, type Scene } from './data';

const ORD = ['1st', '2nd', '3rd', '4th', 'Last'];
const WORDS = ['first', 'second', 'third', 'fourth', 'last'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const MONTHS_SHOWN = 6;

export type SheetSave = { ans: Answer; wd: number; nths: number[]; off: string[]; picked: string[]; next: string | null };

// Lists inside the sheet use the day and month only ("16 Jan"); the headline keeps "Sat 16 Jan".
const dayLabel = (iso: string) => shortLabel(iso).slice(4);
const nextWeekday = (from: string, wd: number) => addDays(from, (wd - weekdayOf(from) + 7) % 7);
const wordsOf = (nths: number[]) => [...nths].sort((a, b) => a - b).map((i) => WORDS[i]).join(' and ');

function Chip({ on, onClick, children, label, disabled }: { on: boolean; onClick?: () => void; children: ReactNode; label?: string; disabled?: boolean }) {
  return (
    <button type="button" className="nb-chip" aria-pressed={on} aria-label={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

// Dates of month (y, m) that a month rule gives: nths (0..4) on weekday wd.
function monthRuleDates(y: number, m: number, wd: number, nths: number[]): string[] {
  return nths.map((i) => {
    if (i < 4) return nthWeekday(y, m, wd, i + 1);
    const last = new Date(Date.UTC(y, m + 1, 0));
    const back = (last.getUTCDay() - wd + 7) % 7;
    return new Date(Date.UTC(y, m + 1, 0 - back)).toISOString().slice(0, 10);
  }).sort();
}

// The next MONTHS_SHOWN months from [y, m] that a month rule gives, from today on.
function nextMonthDates(y: number, m: number, wd: number, nths: number[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < MONTHS_SHOWN; i++) {
    const t = m + i;
    out.push(...monthRuleDates(y + Math.floor(t / 12), t % 12, wd, nths));
  }
  return out.filter((d) => d >= TODAY).sort();
}

export function WhenSheet({ scene, onClose, onSaved, onAskReason, cancelledNow, savedNote }: {
  scene: Scene;
  onClose: () => void;
  onSaved?: (s: SheetSave) => void;
  onAskReason?: (date: string) => void;
  cancelledNow?: { date: string; reason: string }[]; // nights cancelled with a reason in this visit
  savedNote?: boolean;                                // a retried cancel went through
}) {
  const readonly = scene.sheet === 'readonly' || scene.viewer === 'team' || !!scene.paused;
  const startAns: Answer | null = scene.answer ?? (scene.coming.length ? null : 'pick');
  const startPicked = startAns === 'pick' ? scene.coming : [];
  const [start] = useState(() => JSON.stringify({ ans: startAns, wd: scene.wd ?? 6, nths: scene.nths ?? [], off: scene.skipped, picked: startPicked }));
  const [ans, setAns] = useState<Answer | null>(scene.switchTo ?? startAns);
  const [wd, setWd] = useState(scene.wd ?? 6);
  const [nths, setNths] = useState<number[]>(scene.nths ?? []);
  const [off, setOff] = useState<string[]>(scene.skipped);
  const [picked, setPicked] = useState<string[]>(scene.switchTo === 'pick' || startAns === 'pick' ? scene.coming : []);
  const [first, setFirst] = useState(scene.coming[0] ?? TODAY);
  const [status, setStatus] = useState<'idle' | 'failed' | 'offline' | 'conflict' | 'saved'>(
    scene.sheet === 'failed' ? 'failed' : scene.sheet === 'offline' ? 'offline' : scene.sheet === 'conflict' ? 'conflict' : 'idle',
  );
  const [ym, setYm] = useState<[number, number]>(scene.showMonth ?? [2027, 0]);
  const [showSuggest, setShowSuggest] = useState(scene.sheet === 'suggest');
  const [limitHit, setLimitHit] = useState(scene.sheet === 'limit');
  const [signedIn, setSignedIn] = useState(false);
  const needsSignIn = scene.sheet === 'signed-out' && !signedIn;
  const fresh = scene.coming.length === 0;
  const title = fresh ? 'When is your next one?' : 'When is it?';
  const suggestKind: Answer = scene.suggest ?? 'week';

  const weekDates = Array.from({ length: 8 }, (_, i) => addDays(first, i * 7));
  const [y, m] = ym;
  const monthDates = ans === 'month' ? nextMonthDates(y, m, wd, nths) : [];
  const pickMonthDays = Array.from({ length: new Date(Date.UTC(y, m + 1, 0)).getUTCDate() }, (_, i) => new Date(Date.UTC(y, m, i + 1)).toISOString().slice(0, 10));
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7; // the calendar starts on Monday
  const cancelledDates = [...scene.cancelled, ...(cancelledNow ?? [])].map((c) => c.date);
  const livePicked = picked.filter((d) => !cancelledDates.includes(d)).sort();
  const offList = off.map(dayLabel);
  const dirty = JSON.stringify({ ans, wd, nths, off, picked: ans === 'pick' ? picked : [] }) !== start;
  const saveWhy = ans === null ? '' : ans === 'month' && nths.length === 0 ? 'Pick at least one week of the month.' : '';
  const saveOff = !!saveWhy || readonly || ans === null || (ans === 'pick' && livePicked.length === 0);
  const nextNight = ans === 'pick' ? livePicked[0] ?? null
    : ans === 'week' ? weekDates.find((d) => !off.includes(d) && !cancelledDates.includes(d)) ?? null
    : ans === 'month' ? monthDates.find((d) => !off.includes(d) && !cancelledDates.includes(d)) ?? null
    : null;

  // What Save would take off: saved coming dates that the choices on screen no longer contain.
  // Picked dates moved to weekly or monthly all stay (checklist silent decision 2).
  const saved = scene.coming.filter((d) => d >= TODAY && !cancelledDates.includes(d) && !scene.skipped.includes(d));
  const keeps = (d: string) => (ans === 'pick' ? picked.includes(d)
    : off.includes(d) ? false
    : ans === 'week' ? weekdayOf(d) === wd && d >= first
    : monthRuleDates(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, wd, nths).includes(d));
  const dropping = readonly || ans === null || (ans === 'month' && nths.length === 0) || (startAns === 'pick' && ans !== 'pick')
    ? [] : saved.filter((d) => !keeps(d));
  const chooseAnswer = (k: Answer) => {
    // Weekly or monthly moved to picked dates keeps every listed date (checklist silent decision 14).
    if (k === 'pick' && startAns !== 'pick' && picked.length === 0) setPicked(saved);
    setAns(k);
    setShowSuggest(false);
  };

  // A booked night asks why before it comes off (silent decision 4); a quiet skip just toggles.
  const toggleOff = (d: string) => {
    if (!off.includes(d) && scene.booked.includes(d)) { onAskReason?.(d); return; }
    setOff((o) => (o.includes(d) ? o.filter((x) => x !== d) : [...o, d]));
  };
  // A saved date asks why before it is removed; a date picked in this visit just comes off.
  const togglePick = (d: string) => {
    if (picked.includes(d)) {
      if (scene.coming.includes(d)) { onAskReason?.(d); return; }
      setPicked((p) => p.filter((x) => x !== d));
      return;
    }
    if (picked.length >= 30) { setLimitHit(true); return; }
    setPicked((p) => [...p, d]);
  };
  const pickWeekday = (i: number) => {
    setWd(i);
    setFirst(nextWeekday(TODAY, i));
  };

  // A booked night in the coming-off list asks why before anything is saved.
  const commit = () => {
    const booked = dropping.find((d) => scene.booked.includes(d));
    if (booked && onAskReason) { onAskReason(booked); return; }
    if (onSaved) { onSaved({ ans: ans as Answer, wd, nths, off, picked: livePicked, next: nextNight }); return; }
    setStatus('saved');
  };
  const save = () => {
    if (saveOff) return;
    if (scene.sheet === 'offline') { setStatus('offline'); return; }
    if (needsSignIn) { setSignedIn(true); return; }
    if (!dirty) { onClose(); return; }
    commit();
  };

  return (
    <V2Sheet open title={title} onClose={onClose} closeWord="Close" className="evs-sheet vf-sheet vf-look">
      {readonly && <p className="vf-why">{scene.viewer === 'team' ? 'Only the organiser can change dates' : 'Your event is paused. Dates can be changed once it is live again.'}</p> /* NEW COPY: owner pick needed */}
      {needsSignIn && <p className="vf-why">Sign in to save. Your choices stay here while you sign in.</p>}
      {signedIn && <p className="vf-why">You are signed in. Your choices are still here.</p> /* NEW COPY: owner pick needed */}
      {scene.pastLink && <p className="vf-why">{shortLabel(scene.pastLink)} happened. That night cannot be changed.</p> /* NEW COPY: owner pick needed */}
      {showSuggest && (
        <div>
          {suggestKind === 'month'
            ? <p className="vf-why">Looks like the {WORDS[(scene.nths ?? [2])[0]]} {DAY_NAME[wd]} of every month.</p>
            : <p className="vf-why">Looks like every {DAY_NAME[wd]}.</p>}
          <button type="button" className="vf-link" onClick={() => {
            setAns(suggestKind);
            if (suggestKind === 'month') setNths(scene.nths ?? [2]);
            setShowSuggest(false);
          }}>
            {suggestKind === 'month' ? 'Yes, carry on every month' : 'Yes, carry on every week'}
          </button>
        </div>
      )}
      {dropping.length > 0 && (
        <div>
          {/* NEW COPY: owner pick needed */}
          <p className="vf-why">If you save, these dates come off:</p>
          <p className="evs-label">{dropping.map((d) => dayLabel(d) + (scene.booked.includes(d) ? ' (booked, we will ask why)' : '')).join(', ')}</p>
        </div>
      )}
      <div className="nb-root">
        <div className="nb-chips">
          {([['week', 'Every week'], ['month', 'Every month'], ['pick', 'I pick the dates']] as const).map(([k, t]) => (
            <Chip key={k} on={ans === k} disabled={readonly} onClick={() => chooseAnswer(k)}>{t}</Chip>
          ))}
        </div>
        {fresh && scene.last.length > 0 && <p className="vf-why">Your last night was {shortLabel(scene.last[scene.last.length - 1])}.</p>}
        {ans === 'week' && (
          <>
            <p className="evs-label">Which day?</p>
            <div className="nb-chips">
              {WEEK_ORDER.map((i) => <Chip key={i} on={wd === i} disabled={readonly} onClick={() => pickWeekday(i)}>{WD[i]}</Chip>)}
            </div>
            <p className="evs-label">Next night</p>
            <div className="nb-chips mk-step">
              <Chip on={false} label="A week earlier" disabled={readonly || addDays(first, -7) < TODAY} onClick={() => setFirst(addDays(first, -7))}>‹</Chip>
              <span>{shortLabel(first)}</span>
              <Chip on={false} label="A week later" disabled={readonly} onClick={() => setFirst(addDays(first, 7))}>›</Chip>
            </div>
            <p className="evs-label">Carries on every {DAY_NAME[wd]}.</p>
            {!readonly && <p className="vf-why">
              {off.length ? `No night ${offList.join(', ')}. Tap a crossed-out date to bring it back.` : 'Not on one of these? Tap the date to skip it.'}
            </p>}
            <div className="nb-chips">
              {scene.pastLink && <Chip on={false} disabled label={`${shortLabel(scene.pastLink)}, happened`}>{dayLabel(scene.pastLink)}, happened</Chip>}
              {weekDates.map((d) => {
                const gone = cancelledDates.includes(d);
                return (
                  <Chip key={d} on={!off.includes(d) && !gone} label={`${off.includes(d) ? 'Bring back' : 'Skip'} ${shortLabel(d)}`} disabled={readonly || d < TODAY || gone} onClick={() => toggleOff(d)}>
                    <span className={off.includes(d) || gone ? 'mk-skip' : ''}>{dayLabel(d)}</span>
                  </Chip>
                );
              })}
            </div>
          </>
        )}
        {ans === 'month' && (
          <>
            <p className="evs-label">Which day?</p>
            <div className="nb-chips">
              {WEEK_ORDER.map((i) => <Chip key={i} on={wd === i} disabled={readonly} onClick={() => setWd(i)}>{WD[i]}</Chip>)}
            </div>
            <p className="evs-label">Which week of the month? Pick one or more.</p>
            <div className="nb-chips">
              {ORD.map((t, i) => (
                <Chip key={t} on={nths.includes(i)} disabled={readonly} onClick={() => setNths(nths.includes(i) ? nths.filter((x) => x !== i) : [...nths, i])}>{t}</Chip>
              ))}
            </div>
            {nths.length > 0 && <p className="evs-label">The {wordsOf(nths)} {DAY_NAME[wd]} of every month.</p>}
            {!readonly && <p className="vf-why">
              {off.length ? `No night ${offList.join(', ')}. Tap a crossed-out date to bring it back.` : 'Not on one of these? Tap the date to skip it.'}
            </p>}
            <div className="nb-chips">
              {monthDates.map((d) => {
                const gone = cancelledDates.includes(d);
                return (
                  <Chip key={d} on={!off.includes(d) && !gone} label={`${off.includes(d) ? 'Bring back' : 'Skip'} ${shortLabel(d)}`} disabled={readonly || gone} onClick={() => toggleOff(d)}>
                    <span className={off.includes(d) || gone ? 'mk-skip' : ''}>{dayLabel(d)}</span>
                  </Chip>
                );
              })}
            </div>
          </>
        )}
        {ans === 'pick' && (
          <>
            <div className="nb-chips mk-step">
              <Chip on={false} label="Month before" onClick={() => setYm(m === 0 ? [y - 1, 11] : [y, m - 1])}>‹</Chip>
              <span>{new Date(Date.UTC(y, m, 1)).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</span>
              <Chip on={false} label="Month after" onClick={() => setYm(m === 11 ? [y + 1, 0] : [y, m + 1])}>›</Chip>
            </div>
            <div className="mk-grid">
              {WEEK_ORDER.map((i) => <span key={i} className="mk-wd">{WD[i]}</span>)}
              {Array.from({ length: lead }, (_, i) => <span key={`lead${i}`} />)}
              {pickMonthDays.map((d) => {
                const past = d < TODAY && scene.viewer !== 'admin';
                const gone = cancelledDates.includes(d);
                return (
                  <Chip key={d} on={picked.includes(d) && !gone} label={`${shortLabel(d)}${gone ? ', cancelled' : ''}`} disabled={readonly || past || gone} onClick={() => togglePick(d)}>
                    <span className={gone ? 'mk-skip' : ''}>{Number(d.slice(8))}</span>
                  </Chip>
                );
              })}
            </div>
            <p className="evs-label">
              {livePicked.length === 0 ? 'Tap the dates of your nights.'
                : livePicked.length > 6 ? `${livePicked.length} dates`
                : `${livePicked.length === 1 ? '1 date: ' : `${livePicked.length} dates: `}${livePicked.map(dayLabel).join(' and ')}`}
            </p>
            {!readonly && livePicked.length > 0 && livePicked.length < 30 && <p className="vf-why">Add more any time.</p>}
          </>
        )}
        {limitHit && <p className="vf-why">You can have 30 dates to come at most.</p>}
        {status === 'failed' && (
          <p className="vf-why">Not saved. What you chose is still here. <button type="button" className="vf-link" onClick={commit}>Try again</button></p>
        )}
        {status === 'conflict' && (
          <p className="vf-why">These dates changed while you were choosing. Your choices are still here. <button type="button" className="vf-link" onClick={commit}>Try again</button></p>
        )}
        {status === 'offline' && <p className="vf-why">No signal. Not saved. Your choices are still here.</p> /* NEW COPY: owner pick needed */}
        {(status === 'saved' || savedNote) && <p className="vf-why">Saved.</p>}
      </div>
      <div className="mk-save">
        {saveWhy && <p className="vf-why">{saveWhy}</p>}
        <button type="button" className="evs-main" disabled={saveOff} onClick={save}>{needsSignIn ? 'Sign in to save' : 'Save dates'}</button>
      </div>
    </V2Sheet>
  );
}

// Typing screen: full size (page), never a bottom sheet when the keyboard opens.
export function ReasonSheet({ date, booked, failed, onClose, onCancel }: { date: string; booked: boolean; failed?: boolean; onClose: () => void; onCancel: (why: string) => void }) {
  const [why, setWhy] = useState(failed ? 'Venue closed' : ''); // the reason typed before the save failed
  const submit = () => onCancel(why.trim());
  return (
    <V2Sheet open page title="Cancel this night?" onClose={onClose} className="evs-sheet vf-sheet vf-look">
      <p className="vf-why">A saved date is never removed. The page will show it as cancelled, with your reason.</p>
      {booked && <p className="vf-why">Booked: dancers will see this night is off.</p> /* NEW COPY: owner pick needed */}
      <p className="evs-label">Why is it off?</p>
      <input className="mk-input" maxLength={120} aria-label="Why is it off?" placeholder="For example: venue closed" value={why} onChange={(e) => setWhy(e.target.value)} />
      {failed && <p className="vf-why">Not saved. What you chose is still here. <button type="button" className="vf-link" disabled={!why.trim()} onClick={submit}>Try again</button></p>}
      <div className="mk-save">
        <button type="button" className="evs-main" disabled={!why.trim()} onClick={submit}>Cancel {shortLabel(date)}</button>
        <button type="button" className="vf-link" onClick={onClose}>Keep it</button>
      </div>
    </V2Sheet>
  );
}
