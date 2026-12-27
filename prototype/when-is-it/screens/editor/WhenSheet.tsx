// MOCKUP ONLY. The "When is it?" sheet, drawn on the real V2Sheet shell with the app's cancel-sheet look (cn1).
// The put-back sheet is the app's own BringBackSheet. The cancel sheet lives in CancelReason.tsx.
// Words follow the design review of 2026-12-27; new words still need the owner's pick.
// Buttons switch states only. Nothing is sent: Save hands the choices up to the page (onSaved).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { BringBackSheet } from '@/modules/organiser/p3/v2/CancelNight';
import '@/modules/organiser/p3/v2/v2.css';
import '@/modules/organiser/p3/v2/look.css';
import '@/modules/organiser/p3/v2/nightBody.css';
import '@/modules/organiser/p3/v2/cancelSheets.css';
import './editor.css';
import { TODAY, addDays, shortLabel, weekdayOf } from '../../shared/dates';
import { nthWeekday, type Answer, type Scene } from './data';

const ORD = ['1st', '2nd', '3rd', '4th', 'Last'];
const WORDS = ['first', 'second', 'third', 'fourth', 'last'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const MONTH_DATES_SHOWN = 6;
const PICKED_SHOWN = 8;

export type SheetSave = { ans: Answer; wd: number; nths: number[]; off: string[]; dates: string[] };
/** The nights the cancel sheet asks about. `finish` is set when the cancel is part of a Save. */
export type CancelAsk = { dates: string[]; finish?: () => void };
export type Cancelled = { date: string; reason: string };

// Lists inside the sheet use the day and month only ("16 Jan"); the headline keeps "Sat 16 Jan".
export const dayLabel = (iso: string) => shortLabel(iso).slice(4);
export const listJoin = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const nextWeekday = (from: string, wd: number) => addDays(from, (wd - weekdayOf(from) + 7) % 7);
const wordsOf = (nths: number[]) => listJoin([...nths].sort((a, b) => a - b).map((i) => WORDS[i]));
const monthOf = (iso: string): [number, number] => [Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1];
const monthName = (y: number, m: number) => new Date(Date.UTC(y, m, 1)).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

// Dates of month (y, m) that a month rule gives: nths (0..4) on weekday wd.
function monthRuleDates(y: number, m: number, wd: number, nths: number[]): string[] {
  return nths.map((i) => {
    if (i < 4) return nthWeekday(y, m, wd, i + 1);
    const last = new Date(Date.UTC(y, m + 1, 0));
    const back = (last.getUTCDay() - wd + 7) % 7;
    return new Date(Date.UTC(y, m + 1, 0 - back)).toISOString().slice(0, 10);
  }).sort();
}

// The next few dates a month rule gives, from today on.
function nextMonthDates(wd: number, nths: number[]): string[] {
  const [y, m] = monthOf(TODAY);
  const out: string[] = [];
  for (let i = 0; nths.length > 0 && out.length < MONTH_DATES_SHOWN && i < 24; i++) {
    const t = m + i;
    out.push(...monthRuleDates(y + Math.floor(t / 12), t % 12, wd, nths).filter((d) => d >= TODAY));
  }
  return out.slice(0, MONTH_DATES_SHOWN);
}

function Chip({ on, onClick, children, label, disabled, className }: { on?: boolean; onClick?: () => void; children: ReactNode; label?: string; disabled?: boolean; className?: string }) {
  return (
    <button type="button" className={`nb-chip${className ? ` ${className}` : ''}`} aria-pressed={on} aria-label={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

export function WhenSheet({ scene, onClose, onSaved, onAskCancel, cancelled = scene.cancelled, onPutBack }: {
  scene: Scene;
  onClose: () => void;
  onSaved?: (s: SheetSave) => void;
  onAskCancel?: (ask: CancelAsk) => void;
  cancelled?: Cancelled[];               // cancelled nights, including ones cancelled in this visit
  onPutBack?: (date: string) => void;
}) {
  const readonly = scene.sheet === 'readonly' || scene.viewer === 'team' || !!scene.paused;
  // With a suggestion on screen no answer is chosen yet: the card is the first thing to tap.
  const startAns: Answer | null = scene.sheet === 'suggest' || scene.unusual ? null
    : scene.answer ?? (scene.coming.length ? null : 'pick');
  const startWd = scene.wd ?? 6;
  const startFirst = scene.coming[0] && weekdayOf(scene.coming[0]) === startWd ? scene.coming[0] : nextWeekday(TODAY, startWd);
  const startPicked = startAns === 'pick' ? scene.coming : [];
  const keyOf = (a: Answer | null, w: number, n: number[], o: string[], p: string[], f: string) =>
    JSON.stringify({ a, w, n, o, p: a === 'pick' ? p : [], f: a === 'week' ? f : '' });
  const [start] = useState(() => keyOf(startAns, startWd, scene.nths ?? [], scene.skipped, startPicked, startFirst));
  const [ans, setAns] = useState<Answer | null>(scene.switchTo ?? startAns);
  const [wd, setWd] = useState(startWd);
  const [nths, setNths] = useState<number[]>(scene.nths ?? []);
  const [off, setOff] = useState<string[]>(scene.skipped);
  const [picked, setPicked] = useState<string[]>(scene.switchTo === 'pick' || startAns === 'pick' ? scene.coming : []);
  const [first, setFirst] = useState(startFirst);
  const [status, setStatus] = useState<'idle' | 'failed' | 'offline' | 'conflict'>(
    scene.sheet === 'failed' ? 'failed' : scene.sheet === 'conflict' ? 'conflict' : 'idle',
  );
  const [ym, setYm] = useState<[number, number]>(scene.showMonth ?? monthOf(scene.coming[0] ?? TODAY));
  const [showSuggest, setShowSuggest] = useState(scene.sheet === 'suggest');
  const [allPicked, setAllPicked] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [sending, setSending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [bring, setBring] = useState<string | null>(null);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const needsSignIn = scene.sheet === 'signed-out' && !signedIn;
  const fresh = scene.coming.length === 0;
  const title = fresh && !readonly ? 'When is your next one?' : 'When is it?';
  const suggestKind: Answer = scene.suggest ?? 'week';

  const [y, m] = ym;
  const weekDates = Array.from({ length: 8 }, (_, i) => addDays(first, i * 7));
  const monthDates = ans === 'month' ? nextMonthDates(wd, nths) : [];
  const monthDays = Array.from({ length: new Date(Date.UTC(y, m + 1, 0)).getUTCDate() }, (_, i) => new Date(Date.UTC(y, m, i + 1)).toISOString().slice(0, 10));
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7; // the calendar starts on Monday
  const [ty, tm] = monthOf(TODAY);
  const canGoBack = scene.viewer === 'admin' || y * 12 + m > ty * 12 + tm;
  const cancelledDates = cancelled.map((c) => c.date);
  const livePicked = picked.filter((d) => !cancelledDates.includes(d)).sort();
  const showFirst = fresh || wd !== startWd || first !== startFirst || startAns !== 'week';
  const noWeek = ans === 'month' && nths.length === 0;
  const dirty = keyOf(ans, wd, nths, off, picked, first) !== start;
  const saveOff = readonly || ans === null || noWeek || (ans === 'pick' && livePicked.length === 0);

  // What Save would take off: saved coming dates that the choices on screen no longer contain.
  // A skip is quiet, so it is never listed. Picked dates moved to weekly or monthly all stay.
  const saved = scene.coming.filter((d) => d >= TODAY && !cancelledDates.includes(d) && !scene.skipped.includes(d));
  const keeps = (d: string) => (ans === 'pick' ? picked.includes(d)
    : ans === 'week' ? weekdayOf(d) === wd && d >= first
    : monthRuleDates(...monthOf(d), wd, nths).includes(d));
  const dropping = readonly || ans === null || noWeek || (startAns === 'pick' && ans !== 'pick')
    ? [] : saved.filter((d) => !keeps(d)).sort();
  const bookedDropping = dropping.filter((d) => scene.booked.includes(d));

  const chooseAnswer = (k: Answer) => {
    // Weekly or monthly moved to picked dates keeps every listed date.
    if (k === 'pick' && startAns !== 'pick' && picked.length === 0) setPicked(saved);
    setAns(k);
    setShowSuggest(false);
  };
  // A booked night asks why before it comes off; a quiet skip just toggles.
  const toggleOff = (d: string) => {
    if (!off.includes(d) && scene.booked.includes(d)) { onAskCancel?.({ dates: [d] }); return; }
    setOff((o) => (o.includes(d) ? o.filter((x) => x !== d) : [...o, d]));
  };
  // A saved date asks why before it is removed; a date picked in this visit just comes off.
  const togglePick = (d: string) => {
    if (picked.includes(d)) {
      if (scene.coming.includes(d)) { onAskCancel?.({ dates: [d] }); return; }
      setPicked((p) => p.filter((x) => x !== d));
      return;
    }
    if (livePicked.length >= 30) return;
    setPicked((p) => [...p, d]);
  };
  const pickWeekday = (i: number) => {
    setWd(i);
    setFirst(i === startWd ? startFirst : nextWeekday(TODAY, i));
  };

  const apply = (justCancelled: string[] = []) => {
    if (!onSaved) { onClose(); return; }
    const rule = ans === 'week' ? weekDates : ans === 'month' ? monthDates : livePicked;
    const dates = [...new Set([...rule.filter((d) => !off.includes(d)), ...scene.coming.filter((d) => cancelledDates.includes(d)), ...justCancelled])].sort();
    onSaved({ ans: ans as Answer, wd, nths, off: ans === 'pick' ? [] : off, dates });
  };
  const send = () => {
    // Booked nights coming off: one cancel sheet for all of them, and it finishes the save.
    if (bookedDropping.length && onAskCancel) { onAskCancel({ dates: bookedDropping, finish: () => apply(bookedDropping) }); return; }
    setSending(true);
    timer.current = window.setTimeout(() => { setSending(false); apply(); }, 500);
  };
  const save = () => {
    if (saveOff || sending) return;
    if (scene.sheet === 'offline') { setStatus('offline'); return; }
    if (needsSignIn) { setSignedIn(true); return; }
    if (!dirty && status === 'idle') { onClose(); return; }
    send();
  };
  const close = () => { if (dirty && !readonly) setLeaving(true); else onClose(); };

  const saveWord = sending ? 'Saving...'
    : needsSignIn ? 'Sign in to save'
    : status !== 'idle' ? 'Try again'
    : dropping.length ? `Save and take off ${dropping.length === 1 ? '1 date' : `${dropping.length} dates`}`
    : 'Save dates';
  const errorLine = status === 'failed' ? 'Not saved. Your choices are still here.'
    : status === 'conflict' ? 'These dates changed while you were choosing. Your choices are still here.'
    : status === 'offline' ? 'No signal. Not saved. Your choices are still here.'
    : '';

  // One grid of date chips for weekly, monthly and read-only, with the helper lines under it.
  const dateGrid = (dates: string[], after: string) => {
    const gone = dates.filter((d) => cancelledDates.includes(d));
    const dots = !readonly && dates.some((d) => scene.booked.includes(d) && !off.includes(d) && !cancelledDates.includes(d));
    return (
      <>
        <div className="vf-dates">
          {dates.map((d) => {
            const isGone = cancelledDates.includes(d);
            const isOff = off.includes(d) && !isGone;
            const dot = scene.booked.includes(d) && !isGone && !isOff;
            const cls = `vf-date${isGone ? ' is-gone' : isOff ? ' is-off' : ''}`;
            const face = <><span>{dayLabel(d)}</span>{dot && <i className="vf-dot" aria-hidden="true" />}</>;
            if (readonly) return <span key={d} className={`nb-chip ${cls}`}>{face}</span>;
            return (
              <Chip key={d} className={cls} disabled={d < TODAY}
                label={isGone ? `${shortLabel(d)}, cancelled` : `${isOff ? 'Bring back' : 'Skip'} ${shortLabel(d)}`}
                onClick={() => (isGone ? setBring(d) : toggleOff(d))}>
                {face}
              </Chip>
            );
          })}
        </div>
        {!readonly && gone.length > 0 && <p className="vf-help">{listJoin(gone.map(dayLabel))} {gone.length === 1 ? 'is cancelled. Tap it to put it back on.' : 'are cancelled. Tap one to put it back on.'}</p>}
        {dots && <p className="vf-help">Dot = people have booked. Skipping asks you why.</p>}
        {after && <p className="vf-help">{after}</p>}
      </>
    );
  };
  const skipHelp = () => {
    if (readonly) return null;
    const list = [...off].filter((d) => d >= TODAY).sort().map(dayLabel);
    return <p className="vf-help">{list.length ? `No night on ${listJoin(list)}. Tap a date to bring it back.` : 'Tap a date to skip it.'}</p>;
  };
  const weekdays = (onPick: (i: number) => void) => (
    <>
      <p className="vf-label">Day</p>
      <div className="vf-row vf-7">
        {WEEK_ORDER.map((i) => <Chip key={i} className="vf-pick" on={wd === i} onClick={() => onPick(i)}>{WD[i]}</Chip>)}
      </div>
    </>
  );
  const pickedChips = (label: string) => (
    <>
      <p className="vf-label">{label}</p>
      <div className="vf-dates">
        {(allPicked ? livePicked : livePicked.slice(0, PICKED_SHOWN)).map((d) => (readonly
          ? <span key={d} className="nb-chip vf-date">{dayLabel(d)}</span>
          : <Chip key={d} className="vf-date" label={`Show ${dayLabel(d)} in the calendar`} onClick={() => setYm(monthOf(d))}>{dayLabel(d)}</Chip>))}
      </div>
      {!allPicked && livePicked.length > PICKED_SHOWN && <button type="button" className="vf-more" onClick={() => setAllPicked(true)}>Show all {livePicked.length}</button>}
    </>
  );

  return (
    <>
      <V2Sheet open title={title} onClose={close} closeWord="Close" className="cn1 vf">
        <div className="nb-root vf-body">
          {fresh && scene.last.length > 0 && <p className="vf-help">Your last night was {shortLabel(scene.last[scene.last.length - 1])}.</p>}
          {scene.pastLink && <p className="vf-help">{shortLabel(scene.pastLink)} has happened and cannot be changed.</p>}
          {signedIn && <p className="vf-help">You are signed in. Your choices are still here.</p>}

          {readonly && (
            <div className="vf-box">
              <p className="vf-box-line">{scene.viewer === 'team' ? 'Only the organiser can change dates' : 'Your event is paused. You can change dates once it is live again.'}</p>
            </div>
          )}

          {showSuggest && (
            <div className="vf-box">
              <p className="vf-sum">Your last {scene.last.length} nights were {suggestKind === 'month' ? `the ${WORDS[(scene.nths ?? [2])[0]]} ${DAY_NAME[wd]} of the month` : `every ${DAY_NAME[wd]}`}.</p>
              <button type="button" className="cn1-ghost" onClick={() => {
                setAns(suggestKind);
                if (suggestKind === 'month') setNths(scene.nths ?? [2]);
                setShowSuggest(false);
              }}>
                {suggestKind === 'month' ? `Yes, every month on the ${WORDS[(scene.nths ?? [2])[0]]} ${DAY_NAME[wd]}` : `Yes, every ${DAY_NAME[wd]}`}
              </button>
            </div>
          )}

          {!readonly && (
            <div className="vf-row vf-3">
              {([['week', 'Every week'], ['month', 'Every month'], ['pick', 'I pick the dates']] as const).map(([k, t]) => (
                <Chip key={k} className="vf-answer" on={ans === k} onClick={() => chooseAnswer(k)}>{t}</Chip>
              ))}
            </div>
          )}

          {dropping.length > 0 && (
            <div className="vf-box" role="status">
              <p className="vf-sum">{dropping.length === 1 ? '1 date' : `${dropping.length} dates`} will come off if you save</p>
              <p className="vf-box-line">{dropping.map(dayLabel).join(', ')}</p>
              {bookedDropping.length > 0 && (
                <p className="vf-err">{listJoin(bookedDropping.map(dayLabel))} {bookedDropping.length === 1 ? 'has bookings. We will ask you why it is off.' : 'have bookings. We will ask you why they are off.'}</p>
              )}
            </div>
          )}

          {scene.unusual && ans === null && (
            <>
              <p className="vf-sum vf-result">{scene.unusual}</p>
              <p className="vf-help">To change this, choose an answer above.</p>
              <div className="vf-dates">{scene.coming.map((d) => <span key={d} className="nb-chip vf-date">{dayLabel(d)}</span>)}</div>
            </>
          )}

          {readonly && ans === 'week' && (<><p className="vf-sum vf-result">Every {DAY_NAME[wd]}</p>{dateGrid(weekDates, 'Carries on every ' + DAY_NAME[wd] + ' after that.')}</>)}
          {readonly && ans === 'month' && (<><p className="vf-sum vf-result">The {wordsOf(nths)} {DAY_NAME[wd]} of every month</p>{dateGrid(monthDates, 'Carries on every month after that.')}</>)}
          {readonly && ans === 'pick' && pickedChips(`Your dates (${livePicked.length})`)}

          {!readonly && ans === 'week' && (
            <>
              {weekdays(pickWeekday)}
              {showFirst && (
                <>
                  <p className="vf-label">First night</p>
                  <div className="vf-step">
                    {addDays(first, -7) >= TODAY ? <button type="button" className="vf-arrow" aria-label="A week earlier" onClick={() => setFirst(addDays(first, -7))}>‹</button> : <span />}
                    <span>{shortLabel(first)}</span>
                    <button type="button" className="vf-arrow" aria-label="A week later" onClick={() => setFirst(addDays(first, 7))}>›</button>
                  </div>
                </>
              )}
              <p className="vf-sum vf-result">Every {DAY_NAME[wd]}{showFirst ? ` from ${dayLabel(first)}` : ''}</p>
              {skipHelp()}
              {dateGrid(weekDates, `Carries on every ${DAY_NAME[wd]} after that.`)}
            </>
          )}

          {!readonly && ans === 'month' && (
            <>
              {weekdays(setWd)}
              <p className="vf-label">Week of the month <span>one or more</span></p>
              <div className="vf-row vf-5">
                {ORD.map((t, i) => (
                  <Chip key={t} className="vf-pick" on={nths.includes(i)} onClick={() => setNths(nths.includes(i) ? nths.filter((x) => x !== i) : [...nths, i])}>{t}</Chip>
                ))}
              </div>
              {noWeek ? <p className="vf-err">Pick at least one.</p> : (
                <>
                  <p className="vf-sum vf-result">The {wordsOf(nths)} {DAY_NAME[wd]} of every month</p>
                  {skipHelp()}
                  {dateGrid(monthDates, 'Carries on every month after that.')}
                </>
              )}
            </>
          )}

          {!readonly && ans === 'pick' && (
            <>
              <p className="vf-help">
                {livePicked.length >= 30 ? 'You can have 30 dates to come at most.'
                  : livePicked.length === 0 ? 'Tap the dates of your nights. You can add more any time.'
                  : 'Tap a day to add it. Taking off a saved date asks you why.'}
              </p>
              <div className="vf-step">
                {canGoBack ? <button type="button" className="vf-arrow" aria-label="Month before" onClick={() => setYm(m === 0 ? [y - 1, 11] : [y, m - 1])}>‹</button> : <span />}
                <span>{monthName(y, m)}</span>
                <button type="button" className="vf-arrow" aria-label="Month after" onClick={() => setYm(m === 11 ? [y + 1, 0] : [y, m + 1])}>›</button>
              </div>
              <div className="vf-cal">
                {WEEK_ORDER.map((i) => <span key={i} className="vf-wd">{WD[i]}</span>)}
                {Array.from({ length: lead }, (_, i) => <span key={`lead${i}`} />)}
                {monthDays.map((d) => {
                  const past = d < TODAY && scene.viewer !== 'admin';
                  const gone = cancelledDates.includes(d);
                  const on = picked.includes(d) && !gone;
                  const full = !on && !gone && livePicked.length >= 30;
                  return (
                    <button type="button" key={d} className={`vf-day${gone ? ' is-gone' : ''}${d === TODAY ? ' is-today' : ''}`}
                      aria-pressed={on} aria-label={`${shortLabel(d)}${gone ? ', cancelled' : ''}`} disabled={past || full}
                      onClick={() => (gone ? setBring(d) : togglePick(d))}>
                      <span>{Number(d.slice(8))}</span>
                    </button>
                  );
                })}
              </div>
              {livePicked.length > 0 && pickedChips(`Your dates (${livePicked.length})`)}
            </>
          )}
        </div>

        {!readonly && (
          <div className="vf-save">
            {errorLine && <p className="vf-err" role="alert">{errorLine}</p>}
            {needsSignIn && <p className="vf-help">Sign in to save. Your choices stay here.</p>}
            <button type="button" className="cn1-main" data-testid="vf-save" disabled={saveOff || sending} onClick={save}>{saveWord}</button>
          </div>
        )}
      </V2Sheet>

      <BringBackSheet open={bring !== null} dateLong={bring ? shortLabel(bring) : ''} onKeep={() => setBring(null)}
        onBack={async () => { if (bring) onPutBack?.(bring); setBring(null); return { ok: true, error: null }; }} />

      {leaving && (
        <V2Sheet open title="Leave without saving?" onClose={() => setLeaving(false)} closeWord="Close" className="cn1">
          <p className="cn1-p">Your changes to the dates are not saved.</p>
          <button type="button" className="cn1-main" onClick={() => setLeaving(false)}>Keep choosing</button>
          <button type="button" className="cn1-ghost" data-testid="vf-leave" onClick={onClose}>Leave</button>
        </V2Sheet>
      )}
    </>
  );
}
