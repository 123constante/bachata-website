import { useContext, useEffect, useRef, useState } from 'react';
import { useOwnLeaveSheet } from '@/modules/areas/shared/leaveGuard';
import { createPortal } from 'react-dom';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useLondonToday } from '@/hooks/useLondonToday';
import { flags } from '@/lib/featureFlags';
import type { HomeOrganiser } from '@/modules/organiser/shared/selfServeApi';
import { MONTH_NAMES, WEEKDAY_NAMES, fullDate } from '@/modules/organiser/shared/dateWords';
import { NoSignalBanner } from '@/modules/organiser/ui/StateKit';
import { Sheet } from '@/modules/organiser/p3/screens/Sheet';
import { P3Link, RetryButton, StateCard } from '@/modules/organiser/p3/screens/parts';
import { P3_PATHS, p3StartReview } from '@/modules/organiser/p3/shell/paths';
import { DELETE_DRAFT_TO, QUOTA_COPY } from '@/modules/organiser/p3/new/serverDraft';
import { DRAFT_STORE_KEY, RESULT_COPY, chosenDates, draftBlock, kindInfo, leaveSheetNeeded, leaveWords, liveBlock, notSavedLine, type CreateDraft, type CreateKind, type KindInfo } from '@/modules/organiser/p3/new/model';
import { LANDED_PARAM, ROUTE_STORE_KEY as ROUTE_KEY, forgetStoredDraft, useCreateSave } from '@/modules/organiser/p3/new/useCreateSave';
import { ForContext, useSaySending } from '@/modules/organiser/p3/new/forStore';
import { bootDraft } from '@/modules/organiser/p3/new/CreateStepsV2';
import { pushLeaveGuard, useSpentGuard, storedDraft } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
import { NewNightSheets } from '@/modules/organiser/p3/new/newNightSheets';
import { gaps } from '@/modules/organiser/p3/new/SheetGaps';
import { NightTimeline } from '@/modules/organiser/p3/new/SheetSession';
import { heldCover, setHeldCover } from '@/modules/organiser/p3/new/sheetsD';
import { forgetWhen, keptWhen } from '@/modules/organiser/p3/new/whenKept';
import { useTakePasted } from '@/modules/organiser/p3/v2/pastedFlyer';
import { useKeptFlyer } from '@/modules/organiser/p3/new/flyerStore';
import { flyerHandoffFor, forgetFlyerHandoff, recordFlyerSave } from '@/modules/organiser/p3/new/useFlyerRead';
import '@/modules/organiser/p3/new/newNight.css';

/** Which bottom sheet is open. Parts B to E build the sheets; part A only opens the id. */
export type SheetId = 'name' | 'date' | 'session' | 'place' | 'price' | 'flyer' | 'video' | 'words' | 'gaps';

const CHIPS: { id: SheetId; label: string }[] = [
  { id: 'place', label: 'Venue' }, { id: 'price', label: 'Tickets' }, { id: 'flyer', label: 'Flyer' },
  { id: 'video', label: 'Video' }, { id: 'words', label: 'Description' },
];

const NONE = 'None yet';

/** "Sat 19 Dec"; the year only when it is not this year (same rule as fullDate). */
function shortDate(date: string, today: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const wd = WEEKDAY_NAMES[new Date(Date.UTC(y, m - 1, d)).getUTCDay()].slice(0, 3);
  const year = String(y) === today.slice(0, 4) ? '' : ` ${y}`;
  return `${wd} ${d} ${MONTH_NAMES[m - 1].slice(0, 3)}${year}`;
}
const repeatFreq = (live: CreateDraft) => (kindInfo(live.kind)?.when === 'repeat' ? live.repeat.freq : null);
/** "Every Friday" / "Every Tue and Thu" / "Every day": all repeat weekdays, Monday first (0 = Sunday). */
function weeklyLabel(weekdays: number[] | undefined, firstDate: string): string {
  const [y, m, d] = firstDate.split('-').map(Number);
  const days = Array.from(new Set(weekdays ?? [])).filter((n) => n >= 0 && n <= 6);
  if (!days.length) days.push(new Date(Date.UTC(y, m - 1, d)).getUTCDay());
  if (days.length === 7) return 'Every day';
  const ordered = days.sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (ordered.length === 1) return `Every ${WEEKDAY_NAMES[ordered[0]]}`;
  const list = (ns: number[]) => { const w = ns.map((n) => WEEKDAY_NAMES[n].slice(0, 3)); return w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : w[0]; };
  // Five or six days would not fit the 31px header line, so say what is left out.
  if (ordered.length >= 5) return `Every day but ${list([0, 1, 2, 3, 4, 5, 6].filter((n) => !ordered.includes(n)).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)))}`;
  const names = ordered.map((n) => WEEKDAY_NAMES[n].slice(0, 3));
  return `Every ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
/** The gap between repeats: 1 when unset or not a whole number above 1. */
const repeatGap = (live: CreateDraft): number => { const n = Number(live.repeat.interval); return Number.isInteger(n) && n > 1 ? n : 1; };
/** "Fridays" / "Tue and Thu": the repeat weekdays for the line under the name of an every-N-weeks event. */
function weekdaysPlain(weekdays: number[] | undefined, firstDate: string): string {
  const [y, m, d] = firstDate.split('-').map(Number);
  const days = Array.from(new Set(weekdays ?? [])).filter((n) => n >= 0 && n <= 6);
  if (!days.length) days.push(new Date(Date.UTC(y, m - 1, d)).getUTCDay());
  const ordered = days.sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (ordered.length === 1) return `${WEEKDAY_NAMES[ordered[0]]}s`;
  const names = ordered.map((n) => WEEKDAY_NAMES[n].slice(0, 3));
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
/** The date button in the header: short form, or the repeat words. */
function headDate(live: CreateDraft, dates: string[], today: string): string {
  if (!dates.length) return 'Pick a date';
  const freq = repeatFreq(live);
  const n = repeatGap(live);
  if (freq === 'monthly') return n > 1 ? `Every ${n} months` : 'Every month';
  if (freq === 'weekly') {
    return n > 1 ? `Every ${n} weeks` : weeklyLabel(live.repeat.weekdays, dates[0]);
  }
  return shortDate(dates[0], today);
}
/** The quiet line under the name; '' = none. */
function underName(live: CreateDraft, dates: string[], today: string): string {
  if (!dates.length) return '';
  if (repeatFreq(live) === 'weekly' && repeatGap(live) > 1) return `${weekdaysPlain(live.repeat.weekdays, dates[0])}. From ${shortDate(dates[0], today)}`;
  if (repeatFreq(live)) return `From ${shortDate(dates[0], today)}`;
  if (kindInfo(live.kind)?.when === 'dates' && live.extraDates.length === 0) return 'More dates to pick';
  return '';
}

/** A chip is done when its fact is filled in. */
const doneChip = (id: SheetId, d: CreateDraft, hasCover: boolean): boolean => {
  switch (id) {
    case 'place': return !!d.venue;
    case 'price': return d.pay.length > 0 || !!d.ticketUrl.trim();
    case 'flyer': return hasCover;
    case 'video': return (d.videoUrls?.length ?? 0) > 0;
    case 'words': return !!d.description.trim();
    default: return false;
  }
};

/** ROUTE_KEY: the route kind this page opened a draft under, kept only when the When sheet changed the draft's kind (so a reload finds it). */
const routeKindOf = (seriesId: string): string | null => {
  try { const r = JSON.parse(window.sessionStorage.getItem(ROUTE_KEY) ?? 'null') as { seriesId?: string; kind?: string } | null; return r?.seriesId === seriesId ? r.kind ?? null : null; } catch { return null; }
};
/**
 * Same as bootDraft, plus: an unsent draft whose kind the When sheet changed stays the draft of its route kind.
 * Another new event's stored draft has no marker for its id, so it is never taken over under the wrong kind.
 */
function bootNight(kind: CreateKind, landedId: string | null, earlyOn: boolean) {
  const stored = storedDraft();
  if (stored && !stored.created && stored.kind !== kind && routeKindOf(stored.seriesId) === kind) return { draft: stored, open: null, resume: undefined };
  return bootDraft(kind, landedId, earlyOn);
}

/** Flag organiserMatchCreate: the one-page draft event (part A, shell only). Same draft and save as CreateStepsV2. */
export function NewNightPage({ kind, organiser }: { kind: KindInfo; organiser: HomeOrganiser; pageCount: number }) {
  const today = useLondonToday();
  const [params, setParams] = useSearchParams();
  const [boot] = useState(() => bootNight(kind.kind, params.get(LANDED_PARAM), flags.organiserMatchCreate));
  const [live, setLive] = useState<CreateDraft>(boot.draft);
  // When choices not saved yet (a reload, or signing in again) come back on their sheet.
  const [sheet, setSheet] = useState<SheetId | null>(() => (!boot.open && keptWhen(boot.draft.seriesId) ? 'date' : null));
  // Which session the session sheet is on: null = adding a new one.
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [tried, setTried] = useState(false);
  const cover = heldCover(live.seriesId);
  const forPage = useContext(ForContext);
  const [, redraw] = useState(0);
  useKeptFlyer({ seriesId: live.seriesId, cover, off: !!boot.open, setCover: (f) => { setHeldCover(f, live.seriesId); redraw((x) => x + 1); } });
  useTakePasted((f) => { setHeldCover(f, live.seriesId); redraw((x) => x + 1); }, !!boot.open);
  const flyerOn = flags.organiserMatchCreate && flags.organiserFlyerReader;
  const [handoff] = useState(() => {
    const h = boot.open ? null : flyerHandoffFor(boot.draft.seriesId);
    return flyerOn || h?.notes.some((n) => n.code === 'from_link') ? h : null; // a link needs no flyer reader
  });
  // NEW (F): the same form, filled from a link, says "link" and not "flyer".
  const fromLink = !!handoff?.notes.some((n) => n.code === 'from_link');
  const liveRef = useRef(live);
  liveRef.current = live;
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!flyerOn || !cover || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') { setCoverUrl(null); return; }
    const u = URL.createObjectURL(cover);
    setCoverUrl(u);
    return () => { try { URL.revokeObjectURL(u); } catch { /* ignore */ } };
  }, [flyerOn, cover]);
  const save = useCreateSave({
    draft: live, cover, organiser, today, earlyOn: flags.organiserMatchCreate, resume: boot.resume, admin: forPage,
    onCreated: () => {
      if (handoff) { recordFlyerSave(handoff, liveRef.current); forgetFlyerHandoff(); }
      setLive((x) => ({ ...x, created: true }));
    },
  });
  const busy = save.state.s === 'busy';
  useSaySending(save.sending || (save.state.s !== 'idle' && save.state.s !== 'failed'));
  // While a save runs nothing can open a sheet, and an open one closes: what is typed now would be dropped by the running save.
  useEffect(() => { if (busy) { setSheet(null); setEditIndex(null); } }, [busy]);
  useEffect(() => {
    if (boot.open) return;
    try {
      window.sessionStorage.setItem(DRAFT_STORE_KEY, JSON.stringify({ ...live, organiserId: organiser.id }));
      if (live.kind !== kind.kind) window.sessionStorage.setItem(ROUTE_KEY, JSON.stringify({ seriesId: live.seriesId, kind: kind.kind }));
    } catch { /* storage off */ }
  }, [live, boot.open, kind.kind, organiser.id]);

  // Once the early save has made the server row, the link carries its sid (REPLACE, no new history entry), so a reload keeps the name.
  const heldSid = flags.organiserMatchCreate && live.created && !boot.open ? live.seriesId : null;
  const linkSid = params.get(LANDED_PARAM);
  useEffect(() => {
    if (!heldSid || linkSid === heldSid) return;
    setParams((p) => { const q = new URLSearchParams(p); q.set(LANDED_PARAM, heldSid); return q; }, { replace: true });
  }, [heldSid, linkSid, setParams]);

  // Back (the link and the phone's own), as the step form: a draft on the server is saved, all of it, then My events; what cannot
  // be saved asks first. The question opens over an open sheet, so what is typed there stays.
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const [guard, setGuard] = useState(0);
  const guardOn = useRef(false);
  const hasCover = !!cover || save.coverUploaded;
  const stateNow = save.state.s;
  const draftWhy = draftBlock(live, today);
  const guardNow = !boot.open && (live.created || !!sheet || leaveSheetNeeded(live, hasCover)) && (stateNow === 'idle' || busy || stateNow === 'failed' || stateNow === 'partial');
  // Switch or Add: a draft the server holds in full has nothing to lose, so it leaves unasked (as Back does).
  const savedLeave = useRef(() => {});
  const leave = useOwnLeaveSheet(guardNow, leaving, () => { if (!sheet && save.allSaved()) savedLeave.current(); else setLeaving(true); });
  const leaveNow = () => { guardOn.current = false; forgetFlyerHandoff(); forgetWhen(); forgetStoredDraft(); leave(() => navigate(P3_PATHS.events)); };
  useEffect(() => { savedLeave.current = leaveNow; });
  const goBack = () => {
    setGuard((g) => g + 1); // the guard goes back on: a second Back must not leave mid-save or unasked
    if (busy) return;
    if (live.created && !draftWhy && !sheet && stateNow !== 'partial') void save.run(false, P3_PATHS.events);
    else setLeaving(true);
  };
  const backNow = useRef(goBack);
  useEffect(() => { backNow.current = goBack; });
  useEffect(() => {
    if (!guardNow) return undefined;
    const onPop = () => { if (!guardOn.current) return; guardOn.current = false; backNow.current(); };
    if (pushLeaveGuard()) guardOn.current = true;
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [guardNow, guard]);
  useSpentGuard(guardNow, guardOn);
  // Escape answers the question only: the sheet under it has its own Escape, which would drop what is typed there.
  useEffect(() => {
    if (!leaving) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setLeaving(false); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [leaving]);
  if (boot.open) return <Navigate to={P3_PATHS.event(boot.open)} replace />;

  const dates = chosenDates(live);
  const name = live.name.trim();
  const refused = save.early.s === 'refused';
  const saved = live.created && !refused && save.state.s !== 'failed' && save.state.s !== 'partial';
  const failed = save.state.s === 'failed' ? save.state : null;
  const partial = save.state.s === 'partial' ? save.state : null;
  const details = save.state.s === 'details';
  // Gaps empty but the plan is still blocked (past first date, venue without a city, a session without times...): say why, send nothing.
  const block = tried && !gaps(live, hasCover).length ? liveBlock(live, today, hasCover, undefined, true) : null;
  const goLive = () => {
    if (busy) return;
    setTried(true);
    if (gaps(live, hasCover).length) setSheet('gaps');
    else if (!liveBlock(live, today, hasCover, undefined, true)) void save.run(true);
  };
  const open = (id: SheetId) => () => { if (!busy) { setEditIndex(null); setSheet(id); } };
  const openSession = (i: number) => { if (!busy) { setEditIndex(i); setSheet('session'); } };

  return (
    <div className="nn-root" data-testid="p3-new-night">
      <div className="nn-scroll">
        <div className="nn-nav">
          <Link to={P3_PATHS.events} onClick={(e) => { if (!guardNow) return; e.preventDefault(); goBack(); }} className="nn-link" data-testid="org-back"><span aria-hidden="true">&lsaquo;</span>&nbsp;My events</Link>
          {saved && <span className="nn-saved" data-testid="nn-saved"><span aria-hidden="true">&#10003;</span> Saved</span>}
          <span className="nn-tag">Draft</span>
        </div>
        {forPage?.line}
        {handoff && <p className="nn-flyer-line" data-testid="nn-flyer-line">{fromLink ? 'Read from your link. Please check.' : 'Read from your flyer. Please check.'}</p>}
        <div className="nn-head">
          <button type="button" className={dates.length ? 'nn-dt' : 'nn-dt nn-empty'} onClick={open('date')} disabled={busy} data-testid="nn-date">{headDate(live, dates, today)}</button>
          <button type="button" className={name ? 'nn-nm' : 'nn-nm nn-empty'} onClick={open('name')} disabled={busy} data-testid="nn-name">{name || 'Name your event'}</button>
          {underName(live, dates, today) && <p className="nn-sub" data-testid="nn-sub">{underName(live, dates, today)}</p>}
        </div>
        {handoff && (handoff.notes.length > 0 || (handoff.venueSaid && !live.venue)) && (
          <div className="nn-notes" data-testid="nn-flyer-notes">
            {handoff.notes.map((n) => <p key={n.code + n.text}>{n.text}</p>)}
            {handoff.venueSaid && !live.venue && <p>{fromLink ? 'The link says' : 'Flyer says'}: {handoff.venueSaid}</p>}
          </div>
        )}
        <NightTimeline sessions={live.sessions} onOpen={openSession} disabled={busy} />
        <button type="button" className="nn-add" onClick={open('session')} disabled={busy} data-testid="nn-add">+ Add a class or party</button>
        {block && <p className="nn-refused" role="alert" data-testid="nn-golive-block">{block}</p>}
        {details && (
          <div data-testid="nn-golive-details" className="nn-refused">
            <StateCard title={RESULT_COPY.detailsTitle} testId="p3-new-details">
              <p>{RESULT_COPY.detailsBody(live.name)}</p>
              <P3Link to={p3StartReview(organiser.id)} testId="p3-new-details-go">Answer the questions</P3Link>
            </StateCard>
          </div>
        )}
        {(failed || (partial && (partial.message || partial.reopened))) && (
          <div data-testid="nn-golive-failed" className="nn-refused" role="alert">
            <StateCard title={failed ? RESULT_COPY.nothingSaved : RESULT_COPY.partTitle} testId="nn-golive-error">
              {partial && <p data-testid="nn-golive-left">{notSavedLine(partial.left, today)}</p>}
              <p data-testid="nn-golive-text">{(failed ?? partial)?.message}{failed ? ' Not saved. Your choices are still here.' : ''}</p>
              {partial && <p>{RESULT_COPY.partBody}</p>}
              <RetryButton onClick={() => void save.retry()} />
            </StateCard>
          </div>
        )}
        {save.early.s === 'refused' && (
          <div data-testid="p3-new-early-refused" className="nn-refused">
            {save.early.offline ? <NoSignalBanner testId="p3-new-early-offline" /> : (
              <StateCard title={save.early.synced ? RESULT_COPY.partTitle : RESULT_COPY.nothingSaved} testId="p3-new-early-error">
                <p data-testid="p3-new-early-text">{save.early.quota.text}</p>
                {save.early.quota.showDeleteLink && <P3Link to={DELETE_DRAFT_TO} testId="p3-new-early-delete">{QUOTA_COPY.deleteLink}</P3Link>}
              </StateCard>
            )}
            <RetryButton onClick={() => void save.retryEarly()} />
          </div>
        )}
        <div className="nn-chips">
          {CHIPS.map((c) => {
            const isDone = flyerOn && doneChip(c.id, live, hasCover);
            return (
              <button key={c.id} type="button" className={`${c.id === 'video' || c.id === 'words' ? 'nn-chip nn-chip2' : 'nn-chip nn-chip3'}${isDone ? ' nn-done' : ''}`} onClick={open(c.id)} disabled={busy}>{isDone ? <>&#10003; {c.label}</> : c.label}</button>
            );
          })}
        </div>
        <div className="nn-tiles">
          <div className="nn-tile"><b>0</b>Guests</div>
          <div className="nn-tile"><b>{live.raffle ? 'On' : 'Off'}</b>Raffle</div>
        </div>
        <button type="button" className="nn-row" onClick={open('name')} disabled={busy}><span className="nn-rt"><span className="nn-rl">Name</span><span className="nn-rv">{name || NONE}</span></span><span className="nn-chev" aria-hidden="true">&rsaquo;</span></button>
        <button type="button" className="nn-row" onClick={open('date')} disabled={busy}><span className="nn-rt"><span className="nn-rl">Date</span><span className="nn-rv">{dates.length ? fullDate(dates[0], today) : NONE}</span></span><span className="nn-chev" aria-hidden="true">&rsaquo;</span></button>
        <div className="nn-row" data-testid="nn-row-music"><span className="nn-rt"><span className="nn-rl">Music</span><span className="nn-rv">{NONE}</span></span><span className="nn-chev" aria-hidden="true">&rsaquo;</span></div>
        <div className="nn-row" data-testid="nn-row-organisers"><span className="nn-rt"><span className="nn-rl">Organisers</span><span className="nn-rv">{organiser.name}</span></span><span className="nn-chev" aria-hidden="true">&rsaquo;</span></div>
        {flyerOn && cover && coverUrl && (
          <button type="button" className="nn-main-pic" aria-label="Your main picture" onClick={open('flyer')} disabled={busy} style={{ backgroundImage: `url(${coverUrl})` }} data-testid="nn-main-pic" />
        )}
      </div>
      <div className="nn-foot"><button type="button" className="nn-main" onClick={goLive} disabled={busy} data-testid="nn-golive">Go live</button></div>
      <NewNightSheets sheet={sheet} draft={live} commit={(f) => setLive(f)} close={() => { forgetWhen(); setSheet(null); setEditIndex(null); }} saveNow={save.saveNow} today={today} hasCover={hasCover} saved={saved} openSheet={(id) => { setEditIndex(null); setSheet(id); }} editIndex={editIndex} />
      {leaving && createPortal(
        // over everything, the people picker (1000, on the body) included
        <div className="p3-theme" style={{ position: 'relative', zIndex: 1001, fontFamily: 'var(--font-ui)', fontSize: 'var(--fs-body)', lineHeight: 1.4 }}>
        <Sheet title={leaveWords(live, draftWhy, true).title} onClose={() => setLeaving(false)}>
          <p className="p3-note">{leaveWords(live, draftWhy, true).body}</p>
          <button type="button" className="p3-btn" onClick={() => setLeaving(false)} data-testid="p3-new-keep-editing">Keep editing</button>
          <button type="button" className="p3-btn p3-btn-line p3-danger-t" onClick={leaveNow} data-testid="p3-new-leave-discard">Leave without saving</button>
        </Sheet>
        </div>, document.body)}
    </div>
  );
}
