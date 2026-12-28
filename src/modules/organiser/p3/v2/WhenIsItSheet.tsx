// The "When is it?" sheet: one place for a repeating event's dates, with three answers (every week, every month, I pick the dates).
// Moved from the frozen drawing (prototype/when-is-it/screens/editor/WhenSheet.tsx); the words and sizes are the drawing's.
// What the choices mean and what a save sends: whenModel.ts. The server side: useWhenDates.ts.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildSignInHref, stashPendingReturnTo } from '@/lib/authRouting';
import { addDaysToKey, weekdayOfKey } from '@/lib/londonDate';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { REPEAT_COPY, REPEAT_MAX } from '@/modules/organiser/p3/model/repeat';
import { WEEKDAY_NAMES } from '@/modules/organiser/shared/dateWords';
import { CancelReason } from './CancelReason';
import { BringBackSheet, type CancelResult } from './CancelNight';
import { V2Sheet } from './V2Sheet';
import { useAllComing, useWhenDates, type WhenFail } from './useWhenDates';
import {
  comingOff, complete, dayLabel, factsOf, hasMore, isDirty, listJoin, MAX_DATES, monthDays, monthOf, moreWords, NO_MORE, nextWeekday, nthWords,
  pickedDates, ruleDates, shortLabel, startChoices, type Answer, type WhenChoices,
} from './whenModel';
import './v2.css';
import './look.css';
import './nightBody.css';
import './cancelSheets.css';
import './whenIsIt.css';

const ORD = ['1st', '2nd', '3rd', '4th', 'Last'];
const WD = WEEKDAY_NAMES.map((n) => n.slice(0, 3));
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const PICKED_SHOWN = 8;
const DATES_SHOWN = 8;
const NOT_DONE = 'That did not work. Nothing has changed.';
const LINES: Record<WhenFail['kind'], string> = {
  failed: 'Not saved. Your choices are still here.',
  conflict: 'These dates changed while you were choosing. Your choices are still here.',
  offline: 'No signal. Not saved. Your choices are still here.',
  signedOut: '',
};

const monthName = (y: number, m: number) => new Date(Date.UTC(y, m, 1)).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const union = (a: readonly string[], b: readonly string[]) => [...new Set([...a, ...b])];

// ---- choices kept over a trip to sign in (or to the setup checklist) ----

const keptKey = (seriesId: string) => `whenIsIt:${seriesId}`;
interface Kept { choices: WhenChoices; signIn: boolean }
function readKept(seriesId: string): Kept | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(keptKey(seriesId)) ?? 'null') as Kept | null;
    const c = v?.choices;
    const days = (x: unknown) => Array.isArray(x) && x.every((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
    const ok = !!c && [null, 'week', 'month', 'pick'].includes(c.ans) && Number.isInteger(c.wd) && c.wd >= 0 && c.wd <= 6
      && Array.isArray(c.nths) && c.nths.every((n) => [0, 1, 2, 3, 4].includes(n)) && days(c.off) && days(c.added) && days([c.first]);
    return ok ? { choices: { ...NO_MORE, ...c }, signIn: v.signIn === true } : null;
  } catch { return null; }
}
const keep = (seriesId: string, v: Kept) => { try { sessionStorage.setItem(keptKey(seriesId), JSON.stringify(v)); } catch { /* storage blocked: the choices do not survive the trip */ } };
const dropKept = (seriesId: string) => { try { sessionStorage.removeItem(keptKey(seriesId)); } catch { /* storage blocked */ } };
/** The editor opens the sheet again after a trip that kept choices. */
export const wantsWhenReopen = (seriesId: string): boolean => readKept(seriesId) !== null;

const PARTLY = 'Partly saved. Your choices are still here. Tap Try again to finish.';
const lineOf = (f: WhenFail): string => {
  const base = f.part && f.kind === 'failed' ? PARTLY : f.part && f.kind === 'offline' ? `No signal. ${PARTLY}` : LINES[f.kind];
  return f.kind === 'failed' && f.why ? `${base} ${f.why}` : base;
};

function Chip({ on, onClick, children, label, disabled, className }: { on?: boolean; onClick?: () => void; children: ReactNode; label?: string; disabled?: boolean; className?: string }) {
  return (
    <button type="button" className={`nb-chip${className ? ` ${className}` : ''}`} aria-pressed={on} aria-label={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

export interface WhenIsItProps {
  ws: EventWorkspace;
  today: string;
  /** 'team': reads only. 'admin': past dates can be picked too. */
  viewer: 'organiser' | 'team' | 'admin';
  /** An old link to this past night: shown as happened, locked. */
  pastLink?: string | null;
  onClose: () => void;
  /** Opens the Dates page (find, cancel or move several). */
  onAllDates?: () => void;
  /** The buyers of one night, on top of the sheet. Absent: "See buyers" is left out. */
  buyers?: (date: string, close: () => void) => ReactNode;
  /** Sign-in path; tests replace it. */
  goSignIn?: (href: string) => void;
}

/** Nothing of the sheet is drawn until EVERY coming date is here: half a list would offer the wrong dates. */
export function WhenIsItSheet(p: WhenIsItProps) {
  const all = useAllComing(p.ws, p.today);
  if (all.ws) return <Sheet {...p} ws={all.ws} />;
  return (
    <V2Sheet open title="When is it?" onClose={p.onClose} closeWord="Close" className="cn1 vf">
      <div className="nb-root vf-body">
        {all.failed ? (
          <>
            <p className="vf-err" role="alert">We could not load your dates.</p>
            <button type="button" className="cn1-ghost" onClick={all.retry}>Try again</button>
          </>
        ) : <p className="vf-help" role="status">Loading your dates&hellip;</p>}
      </div>
    </V2Sheet>
  );
}

function Sheet({ ws, today, viewer, pastLink, onClose, buyers, goSignIn, onAllDates }: WhenIsItProps) {
  const seriesId = ws.series.id;
  const team = viewer === 'team';
  const readonly = team || ws.series.lifecycle_status === 'paused';
  const facts = useMemo(() => factsOf(ws, today), [ws, today]);
  const start = startChoices(facts);
  const [kept] = useState(() => (readonly ? null : readKept(seriesId)));
  const [choices, setChoices] = useState<WhenChoices>(() => (kept ? { ...kept.choices, off: union(kept.choices.off, facts.skipped) } : start));
  // The event was read again. Nothing chosen yet: show what it holds now. Choices on screen stay, and a date skipped
  // somewhere else meanwhile stays skipped (it would read as "bring it back").
  const [base, setBase] = useState(facts);
  if (base !== facts) {
    setBase(facts);
    setChoices((c) => (isDirty(base, c, today) ? { ...c, off: union(c.off, facts.skipped.filter((d) => !base.skipped.includes(d))) } : start));
  }
  const d = useWhenDates(ws, choices, today);
  const { preview } = d;
  const [fail, setFail] = useState<WhenFail | null>(null);
  const change = (patch: Partial<WhenChoices>) => { setFail((f) => (f?.kind === 'signedOut' ? f : null)); setChoices((c) => ({ ...c, ...patch })); };
  const { ans, wd, nths, off, first, every, also, day, count } = choices;

  const cancelledDates = facts.coming.filter((x) => x.cancelled).map((x) => x.date);
  const live = facts.coming.filter((x) => !x.cancelled);
  const isBooked = (day: string) => live.some((x) => x.date === day && x.booked) || d.refused.includes(day);
  const [ym, setYm] = useState<[number, number]>(() => monthOf(live[0]?.date ?? today));
  const [allPicked, setAllPicked] = useState(false);
  const [sending, setSending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [bring, setBring] = useState<string | null>(null);
  /** The nights the reason sheet asks about. `saves`: the cancel is part of a Save. */
  const [ask, setAsk] = useState<{ dates: string[]; saves: boolean } | null>(null);
  const [more, setMore] = useState(() => hasMore(choices));
  const [buyersOf, setBuyersOf] = useState<string | null>(null);

  const fresh = live.length === 0;
  const title = fresh && !readonly ? 'When is your next one?' : 'When is it?';
  const suggest = !readonly && ans === null ? facts.suggest : null;
  const [y, m] = ym;
  const weekDates = ans === 'week' ? ruleDates(choices, facts, today) : [];
  const monthDates = ans === 'month' ? ruleDates(choices, facts, today) : [];
  const calendar = monthDays(y, m);
  const lead = (weekdayOfKey(calendar[0]) + 6) % 7; // the calendar starts on Monday
  const [ty, tm] = monthOf(today);
  const canGoBack = viewer === 'admin' || y * 12 + m > ty * 12 + tm;
  const livePicked = pickedDates(facts, choices);
  const toCome = livePicked.filter((x) => x >= today).length;
  const isFull = toCome >= MAX_DATES;
  const showFirst = fresh || wd !== facts.wd || first !== facts.first || facts.answer !== 'week';
  const noWeek = ans === 'month' && day === null && nths.length === 0;
  const dirty = !readonly && isDirty(facts, choices, today);
  const problem = fail ?? preview.fail;
  const needsSignIn = problem?.kind === 'signedOut';
  const saveOff = !complete(facts, choices) || preview.checking;

  // What Save would take off: the server's own list. A skip is quiet, so it is never listed.
  const dropping = readonly ? [] : comingOff(facts, choices, preview.shown);
  const bookedDropping = dropping.filter((x) => preview.shown?.cancel.includes(x) || isBooked(x));

  // A booked night asks why before it comes off; a quiet skip just toggles.
  const toggleOff = (day: string) => {
    if (!off.includes(day) && isBooked(day)) { setAsk({ dates: [day], saves: false }); return; }
    change({ off: off.includes(day) ? off.filter((x) => x !== day) : [...off, day] });
  };
  // A saved date asks why before it is removed; a date picked in this visit just comes off.
  const togglePick = (day: string) => {
    if (live.some((x) => x.date === day)) { setAsk({ dates: [day], saves: false }); return; }
    if (choices.added.includes(day)) change({ added: choices.added.filter((x) => x !== day) });
    else if (day < today || !isFull) change({ added: [...choices.added, day] });
  };
  // An event that has not started yet keeps its start: a new weekday begins there, not today.
  const from = facts.startDate && facts.startDate > today ? facts.startDate : today;
  const pickWeekday = (i: number) => change({ wd: i, also: also.filter((x) => x !== i), first: i === facts.wd ? facts.first : nextWeekday(from, i) });

  // ---- leaving: Reload, Back and Close all warn while something is not saved ----
  const now = useRef({ dirty, sending, layer: false, closeLayer: () => {}, onClose });
  useEffect(() => {
    now.current = {
      dirty, sending, onClose, layer: !!buyersOf || !!ask || !!bring || leaving,
      closeLayer: () => { if (buyersOf) setBuyersOf(null); else if (ask) setAsk(null); else if (bring) setBring(null); else setLeaving(false); },
    };
  });
  const tripping = useRef(false);
  useEffect(() => {
    const mark = () => window.history.pushState({ whenIsIt: true }, '');
    const mine = () => (window.history.state as { whenIsIt?: boolean } | null)?.whenIsIt === true;
    let gone = false;
    mark();
    const onPop = () => {
      if (mine()) return;
      const n = now.current;
      if (n.sending) { mark(); return; }
      if (n.layer) { mark(); n.closeLayer(); return; }
      if (n.dirty) { mark(); setLeaving(true); return; }
      gone = true;
      n.onClose();
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (tripping.current || !(now.current.dirty || now.current.sending)) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('beforeunload', onUnload);
      if (!gone && mine()) window.history.back();
    };
  }, []);
  // Kept only until they are saved or thrown away. The sheet can also be taken off the page by a lost sign-in: kept then too.
  useEffect(() => {
    if (needsSignIn && dirty) keep(seriesId, { choices, signIn: true });
    else if (kept && !dirty) dropKept(seriesId);
  }, [needsSignIn, dirty, choices, kept, seriesId]);
  const leave = () => { dropKept(seriesId); onClose(); };
  const close = () => { if (sending) return; if (dirty) setLeaving(true); else leave(); };

  const signIn = () => {
    const back = `${window.location.pathname}${window.location.search}`;
    keep(seriesId, { choices, signIn: true });
    stashPendingReturnTo(back);
    tripping.current = true;
    const href = buildSignInHref(back);
    if (goSignIn) goSignIn(href); else window.location.assign(href);
  };

  // ---- the save ----
  const run = async (reason: string | null): Promise<CancelResult> => {
    setFail(null);
    setSending(true);
    const r = await d.save(reason);
    setSending(false);
    if (!r) return { ok: false, error: null };
    if (r.ok === true) { leave(); return { ok: true, error: null }; }
    if (!('fail' in r)) { setAsk({ dates: r.ask, saves: true }); return { ok: false, error: null }; }
    // The list may be another one now, or a sign in is needed: both are shown on the sheet itself.
    if (r.fail.kind === 'conflict' || r.fail.kind === 'signedOut') setAsk(null);
    setFail(r.fail);
    return { ok: false, error: lineOf(r.fail) };
  };
  const save = () => {
    if (readonly || saveOff || sending) return;
    if (needsSignIn) { signIn(); return; }
    if (!dirty) { leave(); return; }
    if (preview.held) { keep(seriesId, { choices, signIn: false }); d.openHeld(); return; }
    if (preview.fail) { setFail(null); d.recheck(); return; }
    // Booked nights coming off: one cancel sheet for all of them, and it finishes the save.
    if (bookedDropping.length) { setAsk({ dates: bookedDropping, saves: true }); return; }
    void run(null);
  };
  const cancelOne = async (dates: readonly string[], reason: string | null): Promise<CancelResult> => {
    const r = await d.oneNight(dates, reason);
    if (r.ok) return { ok: true, error: null };
    if (r.fail?.kind === 'signedOut') { setAsk(null); setBring(null); setFail(r.fail); }
    return { ok: false, error: r.error ?? NOT_DONE };
  };

  const saveWord = sending ? 'Saving...'
    : needsSignIn ? 'Sign in to save'
    : problem ? 'Try again'
    : dropping.length ? `Save and take off ${dropping.length === 1 ? '1 date' : `${dropping.length} dates`}`
    : 'Save dates';
  const errorLine = problem ? lineOf(problem) : '';

  // One grid of date chips for weekly, monthly and read-only, with the helper lines under it.
  const dateGrid = (dates: string[], after: string) => {
    const gone = dates.filter((d) => cancelledDates.includes(d));
    const dots = !readonly && dates.some((d) => isBooked(d) && !off.includes(d) && !cancelledDates.includes(d));
    return (
      <>
        <div className="vf-dates">
          {dates.map((d) => {
            const isGone = cancelledDates.includes(d);
            const isOff = off.includes(d) && !isGone;
            const dot = isBooked(d) && !isGone && !isOff;
            const cls = `vf-date${isGone ? ' is-gone' : isOff ? ' is-off' : ''}`;
            const face = <><span>{dayLabel(d)}</span>{dot && <i className="vf-dot" aria-hidden="true" />}</>;
            if (readonly) return <span key={d} className={`nb-chip ${cls}`}>{face}</span>;
            return (
              <Chip key={d} className={cls} disabled={d < today}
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
  // Dates added by hand stay whatever the rule says: the server never takes them off on a change of rule.
  const alsoOn = (dates: string[]) => {
    const extra = live.filter((x) => x.byHand && !dates.includes(x.date)).map((x) => x.date);
    if (!extra.length) return null;
    return (
      <>
        <p className="vf-help">These dates you picked also stay on:</p>
        <div className="vf-dates vf-dates-day">{extra.map((d) => <span key={d} className="nb-chip vf-date">{WD[weekdayOfKey(d)]} {dayLabel(d)}</span>)}</div>
        {!readonly && <p className="vf-help">To take one off, choose &ldquo;I pick the dates&rdquo;.</p>}
      </>
    );
  };
  const skipHelp = (dates: string[]) => {
    if (readonly) return null;
    const list = dates.filter((d) => off.includes(d) && !cancelledDates.includes(d)).map(dayLabel);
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
  // The less common choices. Closed unless one of them is in use.
  const stepper = (label: string, value: number, min: number, max: number, set: (n: number) => void, words: string) => (
    <div className="vf-step">
      {value > min ? <button type="button" className="vf-arrow" aria-label={`${label}: less`} onClick={() => set(value - 1)}>&lsaquo;</button> : <span />}
      <span>{words}</span>
      {value < max ? <button type="button" className="vf-arrow" aria-label={`${label}: more`} onClick={() => set(value + 1)}>&rsaquo;</button> : <span />}
    </div>
  );
  const moreOptions = () => {
    const unit = ans === 'week' ? 'week' : 'month';
    return (
      <>
        <button type="button" className="vf-more" aria-expanded={more} data-testid="vf-more-options" onClick={() => setMore((x) => !x)}>
          {more ? 'Fewer options' : 'More options'}
        </button>
        {more && (
          <>
            <p className="vf-label">Repeat every</p>
            <div className="vf-row vf-4">
              {[1, 2, 3, 4].map((n) => <Chip key={n} className="vf-pick" on={every === n} onClick={() => change({ every: n })}>{n === 1 ? unit : `${n} ${unit}s`}</Chip>)}
            </div>
            {ans === 'week' && (
              <>
                <p className="vf-label">Other days too</p>
                <div className="vf-row vf-7">
                  {WEEK_ORDER.map((i) => (
                    <Chip key={i} className="vf-pick" on={also.includes(i)} disabled={i === wd} label={`Also ${WEEKDAY_NAMES[i]}`}
                      onClick={() => change({ also: also.includes(i) ? also.filter((x) => x !== i) : [...also, i] })}>{WD[i]}</Chip>
                  ))}
                </div>
              </>
            )}
            <p className="vf-label">When it stops</p>
            <div className="vf-row vf-2">
              <Chip className="vf-pick" on={count === null} onClick={() => change({ count: null })}>Keeps going</Chip>
              <Chip className="vf-pick" on={count !== null} onClick={() => change({ count: count ?? 8 })}>After some nights</Chip>
            </div>
            {count !== null && stepper('Nights', count, 1, REPEAT_MAX.count, (n) => change({ count: n }), count === 1 ? 'After 1 night' : `After ${count} nights`)}
          </>
        )}
      </>
    );
  };
  const carriesOn = (plain: string) => (count !== null ? `Stops after ${count === 1 ? '1 night' : `${count} nights`}.` : every > 1 || also.length ? '' : plain);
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
          {onAllDates && !isDirty(facts, choices, today) && <button type="button" className="wi-all" data-testid="when-all-dates" onClick={onAllDates}>All dates: find, cancel or move</button>}
          {fresh && facts.last.length > 0 && <p className="vf-help">Your last night was {shortLabel(facts.last[facts.last.length - 1])}.</p>}
          {pastLink && <p className="vf-help">{shortLabel(pastLink)} has happened and cannot be changed.</p>}
          {kept?.signIn && !needsSignIn && dirty && <p className="vf-help">You are signed in. Your choices are still here.</p>}

          {readonly && (
            <div className="vf-box">
              <p className="vf-box-line">{team ? 'Only the organiser can change dates' : 'Your event is paused. You can change dates once it is live again.'}</p>
            </div>
          )}

          {suggest && (
            <div className="vf-box">
              <p className="vf-sum">Your last {suggest.count} nights were {suggest.kind === 'month' ? `the ${nthWords(suggest.nths)} ${WEEKDAY_NAMES[wd]} of the month` : `every ${WEEKDAY_NAMES[wd]}`}.</p>
              <button type="button" className="cn1-ghost" onClick={() => change({ ans: suggest.kind, nths: suggest.nths })}>
                {suggest.kind === 'month' ? `Yes, every month on the ${nthWords(suggest.nths)} ${WEEKDAY_NAMES[wd]}` : `Yes, every ${WEEKDAY_NAMES[wd]}`}
              </button>
            </div>
          )}

          {!readonly && (
            <div className="vf-row vf-3">
              {([['week', 'Every week'], ['month', 'Every month'], ['pick', 'I pick the dates']] as const).map(([k, t]) => (
                <Chip key={k} className="vf-answer" on={ans === k} onClick={() => change({ ans: k as Answer })}>{t}</Chip>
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

          {facts.unusual && ans === null && (
            <>
              <p className="vf-sum vf-result">{facts.unusual}</p>
              {!readonly && <p className="vf-help">To change this, choose an answer above.</p>}
              <div className="vf-dates">{live.slice(0, DATES_SHOWN).map(({ date: d }) => <span key={d} className="nb-chip vf-date">{dayLabel(d)}</span>)}</div>
            </>
          )}

          {readonly && ans === 'week' && (<><p className="vf-sum vf-result">{moreWords(choices, today) ?? `Every ${WEEKDAY_NAMES[wd]}`}</p>{dateGrid(weekDates, carriesOn(`Carries on every ${WEEKDAY_NAMES[wd]} after that.`))}{alsoOn(weekDates)}</>)}
          {readonly && ans === 'month' && (<><p className="vf-sum vf-result">{moreWords(choices, today) ?? `The ${nthWords(nths)} ${WEEKDAY_NAMES[wd]} of every month`}</p>{dateGrid(monthDates, carriesOn('Carries on every month after that.'))}{alsoOn(monthDates)}</>)}
          {readonly && ans === 'pick' && pickedChips(`Your dates (${livePicked.length})`)}

          {!readonly && ans === 'week' && (
            <>
              {weekdays(pickWeekday)}
              {showFirst && (
                <>
                  <p className="vf-label">First night</p>
                  <div className="vf-step">
                    {addDaysToKey(first, -7) >= today ? <button type="button" className="vf-arrow" aria-label="A week earlier" onClick={() => change({ first: addDaysToKey(first, -7) })}>&lsaquo;</button> : <span />}
                    <span>{shortLabel(first)}</span>
                    <button type="button" className="vf-arrow" aria-label="A week later" onClick={() => change({ first: addDaysToKey(first, 7) })}>&rsaquo;</button>
                  </div>
                </>
              )}
              <p className="vf-sum vf-result">{moreWords(choices, today) ?? `Every ${WEEKDAY_NAMES[wd]}`}{showFirst ? ` from ${dayLabel(first)}` : ''}</p>
              {skipHelp(weekDates)}
              {dateGrid(weekDates, carriesOn(`Carries on every ${WEEKDAY_NAMES[wd]} after that.`))}
              {alsoOn(weekDates)}
              {moreOptions()}
            </>
          )}

          {!readonly && ans === 'month' && (
            <>
              <div className="vf-row vf-2">
                <Chip className="vf-pick" on={day === null} onClick={() => change({ day: null })}>On a weekday</Chip>
                <Chip className="vf-pick" on={day !== null} onClick={() => change({ day: day ?? Number(today.slice(8)) })}>On a date</Chip>
              </div>
              {day !== null && stepper('Day of the month', day, 1, 31, (n) => change({ day: n }), `Day ${day} of the month`)}
              {day === null && (<>
              {weekdays(pickWeekday)}
              <p className="vf-label">Week of the month <span>one or more</span></p>
              <div className="vf-row vf-5">
                {ORD.map((t, i) => (
                  <Chip key={t} className="vf-pick" on={nths.includes(i)} onClick={() => change({ nths: nths.includes(i) ? nths.filter((x) => x !== i) : [...nths, i] })}>{t}</Chip>
                ))}
              </div>
              </>)}
              {noWeek ? <p className="vf-err">Pick at least one.</p> : (
                <>
                  <p className="vf-sum vf-result">{moreWords(choices, today) ?? `The ${nthWords(nths)} ${WEEKDAY_NAMES[wd]} of every month`}</p>
                  {day !== null && day > 28 && <p className="vf-help">Months without day {day} are missed.</p>}
                  {skipHelp(monthDates)}
                  {dateGrid(monthDates, 'Carries on every month after that.')}
                  {alsoOn(monthDates)}
                </>
              )}
              {moreOptions()}
            </>
          )}

          {!readonly && ans === 'pick' && (
            <>
              <p className={toCome > MAX_DATES ? 'vf-err' : 'vf-help'}>
                {toCome > MAX_DATES ? `You have ${toCome} dates. You can add more only under 30.`
                  : isFull ? 'You can have 30 dates to come at most.'
                  : livePicked.length === 0 ? 'Tap the dates of your nights. You can add more any time.'
                  : 'Tap a day to add it. Taking off a saved date asks you why.'}
              </p>
              <div className="vf-step">
                {canGoBack ? <button type="button" className="vf-arrow" aria-label="Month before" onClick={() => setYm(m === 0 ? [y - 1, 11] : [y, m - 1])}>&lsaquo;</button> : <span />}
                <span>{monthName(y, m)}</span>
                <button type="button" className="vf-arrow" aria-label="Month after" onClick={() => setYm(m === 11 ? [y + 1, 0] : [y, m + 1])}>&rsaquo;</button>
              </div>
              <div className="vf-cal">
                {WEEK_ORDER.map((i) => <span key={i} className="vf-wd">{WD[i]}</span>)}
                {Array.from({ length: lead }, (_, i) => <span key={`lead${i}`} />)}
                {calendar.map((d) => {
                  const past = d < today && (viewer !== 'admin' || facts.last.includes(d));
                  const gone = cancelledDates.includes(d);
                  const on = livePicked.includes(d) && !gone;
                  const full = !on && !gone && isFull && d >= today;
                  return (
                    <button type="button" key={d} className={`vf-day${gone ? ' is-gone' : ''}${d === today ? ' is-today' : ''}`}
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
            {preview.checking && <p className="vf-help" role="status">{REPEAT_COPY.checking}</p>}
            {needsSignIn && <p className="vf-help">Sign in to save. Your choices stay here.</p>}
            <button type="button" className="cn1-main" data-testid="vf-save" disabled={saveOff || sending} onClick={save}>{saveWord}</button>
          </div>
        )}
      </V2Sheet>

      <BringBackSheet open={bring !== null} dateLong={bring ? shortLabel(bring) : ''} onKeep={() => setBring(null)}
        onBack={async () => { const r = await cancelOne([bring as string], null); if (r.ok) setBring(null); return r; }} />

      {ask && (
        <CancelReason
          key={ask.dates.join()}
          dates={ask.dates}
          sold={live.filter((x) => ask.dates.includes(x.date)).reduce((n, x) => n + x.sold, 0)}
          booked={ask.dates.some(isBooked) || ask.saves}
          savesToo={ask.saves}
          onSeeBuyers={buyers && ask.dates.length === 1 ? () => setBuyersOf(ask.dates[0]) : undefined}
          onClose={() => setAsk(null)}
          onCancel={async (reason) => {
            if (ask.saves) return run(reason);
            const r = await cancelOne(ask.dates, reason);
            if (r.ok) setAsk(null);
            return r;
          }}
        />
      )}
      {buyersOf && buyers?.(buyersOf, () => setBuyersOf(null))}

      {leaving && (
        <V2Sheet open title="Leave without saving?" onClose={() => setLeaving(false)} closeWord="Close" className="cn1">
          <p className="cn1-p">Your changes to the dates are not saved.</p>
          <button type="button" className="cn1-main" onClick={() => setLeaving(false)}>Keep choosing</button>
          <button type="button" className="cn1-ghost" data-testid="vf-leave" onClick={leave}>Leave</button>
        </V2Sheet>
      )}
    </>
  );
}
