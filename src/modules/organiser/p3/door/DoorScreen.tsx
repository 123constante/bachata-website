import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import '../theme';
import { useEventWorkspace } from '@/modules/organiser/shared/runCommands';
import { P3_PATHS } from '../shell/paths';
import { listedNights, nightNotOpenYet, nightWord } from '@/lib/doorNight';
import { ticketDoorCode } from './doorFlags';
import {
  ACTION_LABEL,
  CAMERA_INAPP_LINE,
  CAMERA_RETRY_LABEL,
  CAMERA_START_LABEL,
  CAMERA_STILL_BLOCKED,
  CAMERA_WORDS,
  cameraSteps,
  detectBrowser,
  RESULT_TABLE,
  cameraDead,
  classifyCode,
  codeBoxBlock,
  counterText,
  createScanGate,
  londonClock,
  parseCode,
  personOf,
  r4ToastText,
  undoText,
  UNDO_LABEL,
  UNDO_RETRY_LABEL,
  type UndoKind,
  type CameraState,
  type CheckIn,
  type DoorResult,
  type NextAction,
  type TypedCode,
} from './model';
import { checkInById, checkInByCode, checkInTicket, doorKeys, fetchDoorList, isSignedOut, undoCheckIn, type DoorList } from './data';
import { browserDeps, buzz, useScanner, type ScannerDeps } from './camera';
import { flags } from '@/lib/featureFlags';
import { HeaderV2, ListFaceV2, lookV2Root, NoticeV2, ResultCardV2, ScanFaceV2, SignedOutV2, TabsV2, UndoBarV2 } from './DoorLookV2';

/*
 * The door scanner (layout C): a Scan tab (camera, the one answer, the code box) and a
 * Tonight's list tab (first name, quantity, In / Not in). Flag ticketDoorCode OFF: the list is
 * read-only and the code box takes the QR token only, exactly as v1. ON: the code box also takes
 * the 6-character short code (ticket_check_in_by_code_v3, rate-limited) and every Not in row has
 * a Check in button (ticket_check_in_by_id_v3, never rate-limited), so too_many_attempts always
 * has a way forward.
 */

type Tab = 'scan' | 'list';
/** from = where the check was started: a list check-in shows its answer on the list. */
interface Shown { kind: DoorResult; c: CheckIn | null; from?: Tab }

/** Shown after Check again clears a check-in refusal: names only controls that are then on screen. */
const RECHECK_OK_NOTE = 'You can check tickets now. Scan or type the code again.';

export function DoorScreen({ r4 = false }: { r4?: boolean }) {
  const { seriesId = '' } = useParams();
  // The night name is a nicety: door-only staff may not be allowed this read, and then the header says just "Door".
  const ws = useEventWorkspace(seriesId);
  // The scanner waits for the first event read, so it never opens days early. Offline or a failed read: the door as ever.
  // A later retry (back to the tab, signal back) reports "pending" again: an open scanner is never taken away for it.
  const [doorShown, setDoorShown] = useState<string | null>(null);
  const waiting = ws.isPending && ws.fetchStatus === 'fetching' && doorShown !== seriesId;
  const zone = ws.data?.series.timezone;
  const closed = ws.data && nightNotOpenYet(listedNights(ws.data.dates), { festival: ws.data.series.format === 'festival', hasMore: ws.data.hasMore, zone });
  if (waiting) return <DoorNotice seriesId={seriesId} line={<>Loading&hellip;</>} />;
  if (closed) {
    return <DoorNotice seriesId={seriesId} nightName={ws.data?.series.name} testId="door-not-open" title="NOT OPEN YET" line={<>Check in opens on {nightWord(closed.date)}.</>} />;
  }
  if (doorShown !== seriesId) setDoorShown(seriesId);
  return <Door seriesId={seriesId} nightName={ws.data?.series.name} zone={zone} r4={r4} />;
}

/** The door with no camera, code box or list: the first load, and days before the night. */
function DoorNotice({ seriesId, nightName, testId = 'door-loading', title, line }: { seriesId: string; nightName?: string | null; testId?: string; title?: string; line: React.ReactNode }) {
  const v2 = flags.organiserLookNight;
  return (
    <div className={v2 ? 'p3-door-v2' : 'p3-theme p3-frame p3-door'} style={v2 ? lookV2Root : undefined} data-testid="door-screen">
      {v2 ? <HeaderV2 seat={false} seriesId={seriesId} nightName={nightName} /> : (
        <header className="p3-top p3-door-top">
          <Link className="p3-link" to={P3_PATHS.event(seriesId)} data-testid="door-back">&larr; Event</Link>
          <h1 data-testid="door-title">{nightName?.trim() ? <>{nightName.trim()}<small> &middot; Door</small></> : 'Door'}</h1>
        </header>
      )}
      <main className="p3-door-main">
        {v2 ? <NoticeV2 testId={testId} title={title} line={line} /> : (
          <div className="p3-door-pad">
            <div className="p3-card" data-testid={testId}>{title && <strong>{title}</strong>}<p className="p3-note">{line}</p></div>
          </div>
        )}
      </main>
    </div>
  );
}

/**
 * A door-seat holder (organiser R4 slice a): someone an organiser invited by link to work the door for
 * one night, with no organiser role. Their door screen (/door/:seriesId) has no way into the
 * organiser area: every way out goes to the site's home page instead.
 */
const SeatOnly = createContext(false);
const SITE_HOME = { to: '/', label: 'Back to Bachata Calendar' } as const;

/** The toast after a Search-tab tick on the R4 look (boards R4DoorSearch): "<name> is in. N of M in." */
interface Toast { id: number; text: string }
/**
 * Door Undo (R4 slice c): the last list check-in that let someone in, while it can be taken back.
 * Only a list tick carries the ticket id; a scanned or typed code's answer has none (the v3
 * check-in replies do not return it), so Undo shows after a list check-in only.
 */
interface Undo { ticketId: string; name: string | null; text: string; phase: 'ready' | 'running' | UndoKind }

export function Door({ seatOnly = false, ...p }: DoorProps & { seatOnly?: boolean }) {
  return <SeatOnly.Provider value={seatOnly}><DoorInner {...p} /></SeatOnly.Provider>;
}
interface DoorProps { seriesId: string; deps?: ScannerDeps; shortCodes?: boolean; nightName?: string | null; zone?: string | null; r4?: boolean }
function DoorInner({ seriesId, deps = browserDeps, shortCodes = ticketDoorCode, nightName = null, zone, r4 = false }: DoorProps) {
  const seat = useContext(SeatOnly);
  const { user } = useAuth();
  const uid = user?.id;
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: doorKeys.list(user?.id, seriesId),
    queryFn: () => fetchDoorList(seriesId),
    enabled: !!user?.id && !!seriesId,
    staleTime: 15_000,
    retry: 1,
    // Offline the default networkMode would leave the list paused on "Loading" for ever; run it so it
    // fails fast into "Check the signal, then try again" (p3-prefix-d r1 S2).
    networkMode: 'always',
  });
  const [tab, setTab] = useState<Tab>('scan');
  const [shown, setShown] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  /** The list row whose Check in is in flight (its pending state). */
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [counts, setCounts] = useState<{ in: number; total: number } | null>(null);
  const [rechecking, setRechecking] = useState(false);
  const [recheckNote, setRecheckNote] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const undoRef = useRef(false);
  useEffect(() => {
    // a toast carrying Undo stays until OK: 4 seconds is too short to notice a wrong tick
    if (!toast || undo) return undefined;
    const t = window.setTimeout(() => setToast((x) => (x?.id === toast.id ? null : x)), 4000);
    return () => window.clearTimeout(t);
  }, [toast, undo]);
  const gate = useRef(createScanGate());
  const busyRef = useRef(false);
  // the code whose answer is on screen: held in front of the camera it never re-fires (an ok
  // would turn into ALREADY IN after 2.5 s); Scan next or another code clears it
  const onScreen = useRef<string | null>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  const listCounts = list.data && list.data.inCount != null && list.data.totalCount != null ? { in: list.data.inCount, total: list.data.totalCount } : null;
  const shownCounts = counts ?? listCounts;
  const notAllowed = list.data?.result === 'not_allowed' || shown?.kind === 'not_allowed';
  const noneSold = list.data?.result === 'ok' && list.data.totalCount === 0;
  const out = signedOut || isSignedOut(list.error);
  // The answer's clock words ("Scanned at 21:42") are read on the event's clock.
  const zoned = shown?.c ? { ...shown, c: { ...shown.c, zone } } : shown;

  const run = useCallback(async (code: string, call: () => Promise<CheckIn>, from: Tab = 'scan', ticketId: string | null = null) => {
    // one check at a time, whatever started it: no double submit
    if (busyRef.current || undoRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setUndo(null);
    try {
      const c = await call();
      setRecheckNote(null);
      onScreen.current = code;
      // R4 Search: a tick that let someone in is a toast over the list, not a result card
      if (r4 && from === 'list' && c.result === 'ok') {
        setShown(null);
        setToast({ id: Date.now(), text: r4ToastText(c) });
      } else setShown({ kind: c.result, c, from });
      if (ticketId && c.result === 'ok') setUndo({ ticketId, name: c.first_name, text: r4ToastText(c), phase: 'ready' });
      buzz(RESULT_TABLE[c.result].vibrate);
      if (c.in_count != null && c.total_count != null) setCounts({ in: c.in_count, total: c.total_count });
      if (c.result === 'ok' || c.result === 'already_in') void qc.invalidateQueries({ queryKey: doorKeys.list(uid, seriesId) });
    } catch (e) {
      if (isSignedOut(e)) setSignedOut(true);
      else {
        setShown({ kind: 'no_signal', c: null });
        setTab('list');
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
      setPendingId(null);
    }
  }, [qc, seriesId, uid, r4]);

  const onCamera = useCallback((raw: string) => {
    const code = parseCode(raw);
    if (!code || busyRef.current || code === onScreen.current || !gate.current.accept(code)) return;
    void run(code, () => checkInTicket(code, seriesId));
  }, [run, seriesId]);

  const video = useRef<HTMLVideoElement>(null);
  const keep = !shown || RESULT_TABLE[shown.kind].keepScanning;
  const camOn = tab === 'scan' && !notAllowed && !noneSold && !out && keep;
  const { state: cam, start: startCamera, denials } = useScanner(video, camOn, onCamera, deps);

  // a camera that is blocked or missing will not come back by itself: open the list once
  const opened = useRef(false);
  useEffect(() => {
    if ((cam === 'none' || cam === 'failed') && !opened.current) { opened.current = true; setTab('list'); }
  }, [cam]);

  // "Check again" on the refused card: one list read, no check-in write. Ok replaces the card;
  // refused or a network error leaves it as it was (no toast).
  // A refusal from a check-in (typed or scanned code) is cleared too, so the scanner and code box
  // come back with a note saying so. Offline shows a one-line message under the button.
  const recheck = useCallback(async () => {
    setRechecking(true);
    setRecheckNote(null);
    try {
      const r = await list.refetch();
      if (r.isError) setRecheckNote('No signal, try again');
      else if (r.data?.result === 'ok') {
        if (shown?.kind === 'not_allowed') {
          // access is back: drop the check-in refusal so the scanner and code box return
          setShown(null);
          gate.current.reset();
          setTab('scan'); // the list tab has no code box: go where the note points
          setRecheckNote(RECHECK_OK_NOTE);
        }
        onScreen.current = null;
      }
    } catch { setRecheckNote('No signal, try again'); } finally { setRechecking(false); }
  }, [list, shown]);

  const act = (a: NextAction) => {
    if (a === 'scan') { setShown(null); onScreen.current = null; gate.current.reset(); setTab('scan'); }
    if (a === 'list') setTab('list');
    if (a === 'type') {
      setShown(null);
      onScreen.current = null;
      setTab('scan');
      requestAnimationFrame(() => codeInput.current?.focus({ preventScroll: true }));
    }
  };
  const submitCode = (t: TypedCode) => {
    gate.current.reset();
    setTab('scan');
    void run(t.code, () => (t.kind === 'short' ? checkInByCode(t.code, seriesId) : checkInTicket(t.code, seriesId)));
  };
  const checkInRow = (ticketId: string) => {
    // an Undo in flight blocks a tick too (run would bail and leave the row pending)
    if (busyRef.current || undoRef.current) return;
    setPendingId(ticketId);
    void run(`id:${ticketId}`, () => checkInById(ticketId, seriesId), 'list', ticketId);
  };
  const undoLast = async () => {
    // one Undo at a time, and never while a check is running: a double tap sends one call
    if (!undo || undoRef.current || busyRef.current) return;
    undoRef.current = true;
    const { ticketId, name } = undo;
    setUndo((u) => (u ? { ...u, phase: 'running' } : u));
    let phase: UndoKind;
    try {
      const a = await undoCheckIn(ticketId, seriesId);
      phase = a.kind;
      if (a.in_count != null && a.total_count != null) setCounts({ in: a.in_count, total: a.total_count });
      if (a.kind === 'undone' || a.kind === 'already') {
        setShown(null);
        void qc.invalidateQueries({ queryKey: doorKeys.list(uid, seriesId) });
      }
    } catch (e) {
      if (isSignedOut(e)) { setSignedOut(true); undoRef.current = false; setUndo(null); return; }
      phase = 'error';
    }
    undoRef.current = false;
    setUndo((u) => (u && u.ticketId === ticketId ? { ...u, name, phase } : u));
  };
  const closeUndo = () => { if (!undoRef.current) { setUndo(null); setToast(null); } };

  const v2 = flags.organiserLookNight;
  return (
    <div className={v2 ? 'p3-door-v2' : `p3-theme p3-frame p3-door${r4 ? ' r4-door' : ''}`} style={v2 ? lookV2Root : undefined} data-testid="door-screen" data-look={v2 ? 'v2' : r4 ? 'r4' : undefined}>
      {v2 ? <HeaderV2 seat={seat} seriesId={seriesId} nightName={nightName} /> : r4 ? (
        <>
          <div className="r4-door-exit">
            <Link className="r4-door-exit-link" to={seat ? SITE_HOME.to : P3_PATHS.event(seriesId)} data-testid="door-back">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 6-6 6 6 6" /></svg>
              {seat ? SITE_HOME.label : 'Back to the event'}
            </Link>
          </div>
          <header className="r4-door-head">
            <h1 data-testid="door-title">{nightName?.trim() ? <>{nightName.trim()} <small>Door</small></> : 'Door'}</h1>
            {!out && !notAllowed && <Counter counts={shownCounts} bare />}
          </header>
        </>
      ) : (
        <header className="p3-top p3-door-top">
          <Link className="p3-link" to={seat ? SITE_HOME.to : P3_PATHS.event(seriesId)} data-testid="door-back">&larr; {seat ? 'Bachata Calendar' : 'Event'}</Link>
          <h1 data-testid="door-title">{nightName?.trim() ? <>{nightName.trim()}<small> &middot; Door</small></> : 'Door'}</h1>
        </header>
      )}
      {v2 ? <TabsV2 tab={tab} setTab={setTab} /> : <nav className="p3-door-tabs" aria-label="Door">
        <button type="button" aria-current={tab === 'scan' ? 'page' : undefined} onClick={() => setTab('scan')} data-testid="door-tab-scan">Scan</button>
        <button type="button" aria-current={tab === 'list' ? 'page' : undefined} onClick={() => setTab('list')} data-testid="door-tab-list">
          Search
        </button>
      </nav>}
      <main className="p3-door-main">
        {/* only on Scan with a code box: the note says "Scan or type the code again" (review 1439 r3 F1, F2) */}
        {!out && !notAllowed && !noneSold && tab === 'scan' && recheckNote && <p className="p3-note p3-door-pad p3-door-recheck-note" role="status" data-testid="door-recheck-note">{recheckNote}</p>}
        {out && v2 ? <SignedOutV2 /> : out ? (
          <div className="p3-card p3-door-pad" data-testid="door-signed-out">
            <strong>You were signed out</strong>
            <p className="p3-note">Sign in again to check tickets.</p>
            <button type="button" className="p3-btn p3-door-wide" onClick={() => window.location.reload()}>Sign in again</button>
          </div>
        ) : tab === 'scan' ? (
          <ScanTab
            video={video} cam={cam} counts={shownCounts} shown={zoned} busy={busy} notAllowed={notAllowed}
            noneSold={noneSold} seriesId={seriesId} act={act} codeInput={codeInput} onCode={submitCode} shortCodes={shortCodes}
            startCamera={startCamera} tries={denials} openList={() => setTab('list')}
            recheck={recheck} rechecking={rechecking} recheckNote={recheckNote} r4={r4}
          />
        ) : (
          <ListTab
            retryCamera={() => { setTab('scan'); startCamera(); }}
            recheck={recheck} rechecking={rechecking} recheckNote={recheckNote}
            list={list} shown={zoned} cam={cam} busy={busy} codeInput={codeInput} onCode={submitCode} act={act} seriesId={seriesId}
            shortCodes={shortCodes} pendingId={pendingId} onCheckIn={checkInRow} notAllowed={notAllowed} r4={r4} zone={zone}
          />
        )}
      </main>
      {undo && tab === 'list' && !out && <UndoBar undo={undo} onUndo={() => { void undoLast(); }} onClose={closeUndo} />}
      {r4 && toast && !undo && tab === 'list' && (
        <div className="r4-door-toast" role="status" data-testid="door-toast">
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} data-testid="door-toast-close">OK</button>
        </div>
      )}
    </div>
  );
}

/** Undo after a list check-in: the check-in line, then Undo (44px); after it, the answer in plain words. */
function UndoBar({ undo, onUndo, onClose }: { undo: Undo; onUndo: () => void; onClose: () => void }) {
  const running = undo.phase === 'running';
  const canTap = undo.phase === 'ready' || running || undo.phase === 'error';
  const ph = undo.phase;
  const text = ph === 'ready' || ph === 'running' ? undo.text : undoText(ph, undo.name);
  if (flags.organiserLookNight) {
    return <UndoBarV2 text={text} phase={ph} running={running} canTap={canTap} onUndo={onUndo} onClose={onClose} label={running ? <>Undoing&hellip;</> : ph === 'error' ? UNDO_RETRY_LABEL : UNDO_LABEL} />;
  }
  return (
    <div className="p3-door-undo" role="status" data-testid="door-undo" data-phase={undo.phase}>
      <span data-testid="door-undo-text">{text}</span>
      <span className="p3-door-undo-acts">
        {canTap && (
          <button
            type="button" className="p3-door-undo-btn" data-testid="door-undo-btn" disabled={running} aria-busy={running || undefined}
            onClick={onUndo}
          >{running ? <>Undoing&hellip;</> : undo.phase === 'error' ? UNDO_RETRY_LABEL : UNDO_LABEL}</button>
        )}
        <button type="button" className="p3-door-undo-ok" onClick={onClose} disabled={running} data-testid="door-undo-close">OK</button>
      </span>
    </div>
  );
}

function Counter({ counts, bare = false }: { counts: { in: number; total: number } | null; bare?: boolean }) {
  const t = counterText(counts?.in, counts?.total);
  if (!t) return null;
  if (bare) return <span className="r4-door-count" data-testid="door-count">{t}</span>;
  const left = counts ? counts.total - counts.in : 0;
  return (
    <span className="p3-door-count" data-testid="door-count">
      {t}{left > 0 && <small> &middot; {left} to come</small>}
    </span>
  );
}

interface ScanProps {
  video: React.RefObject<HTMLVideoElement>; cam: CameraState; counts: { in: number; total: number } | null;
  shown: Shown | null; busy: boolean; notAllowed: boolean; noneSold: boolean; seriesId: string;
  act: (a: NextAction) => void; codeInput: React.RefObject<HTMLInputElement>; onCode: (code: TypedCode) => void; shortCodes: boolean;
  startCamera: () => void; tries: number; openList: () => void;
  recheck: () => void; rechecking: boolean; recheckNote: string | null; r4?: boolean;
}

function ScanTab({ video, cam, startCamera, tries, openList, counts, shown, busy, notAllowed, noneSold, seriesId, act, codeInput, onCode, shortCodes, recheck, rechecking, recheckNote, r4 = false }: ScanProps) {
  const seat = useContext(SeatOnly);
  if (flags.organiserLookNight) {
    return <ScanFaceV2 video={video} cam={cam} counts={counts} shown={shown} busy={busy} notAllowed={notAllowed} noneSold={noneSold} seriesId={seriesId} act={act} codeInput={codeInput} onCode={onCode} shortCodes={shortCodes} startCamera={startCamera} tries={tries} openList={openList} recheck={recheck} rechecking={rechecking} recheckNote={recheckNote} seat={seat} />;
  }
  if (notAllowed) return <div className="p3-door-pad"><ResultCard shown={shown?.kind === 'not_allowed' ? shown : { kind: 'not_allowed', c: null }} act={act} recheck={recheck} rechecking={rechecking} recheckNote={recheckNote} r4={r4} /></div>;
  if (noneSold) return <EmptySold seriesId={seriesId} />;
  const helpShown = (cam === 'ask' || cam === 'denied') && !shown;
  return (
    <>
      {helpShown && (
        <CameraHelp cam={cam} tries={tries} startCamera={startCamera} openList={openList} counts={counts} />
      )}
      {!helpShown && !r4 && <div className="p3-door-pad p3-door-countrow"><Counter counts={counts} /></div>}
      <div className={`p3-door-cam${shown ? ' p3-door-cam-short' : ''}${helpShown ? ' p3-door-cam-gone' : ''}`} data-testid="door-camera" data-cam={cam}>
        <video ref={video} playsInline muted aria-hidden="true" />
        {cam === 'on' ? (
          <div className="p3-door-finder" aria-hidden="true"><i /><i /><i /><i /></div>
        ) : (
          <div className="p3-door-camwords-box">
            <p className="p3-door-camwords" data-testid="door-cam-words">{CAMERA_WORDS[cam]}</p>
            {(cam === 'none' || cam === 'failed') && (
              <button type="button" className="p3-btn p3-door-tap" onClick={startCamera} data-testid="door-cam-retry">{CAMERA_RETRY_LABEL}</button>
            )}
          </div>
        )}
        {cam === 'on' && !shown && <p className="p3-door-hint">{r4 ? 'Point at the ticket code' : 'Point the camera at the QR code'}</p>}
      </div>
      <div className="p3-door-pad" aria-live="polite">
        {busy ? (
          <div className="p3-card" data-testid="door-checking"><strong>Checking&hellip;</strong></div>
        ) : shown ? (
          <ResultCard shown={shown} act={act} r4={r4} />
        ) : (
          <CodeBox inputRef={codeInput} busy={busy} onCode={onCode} shortCodes={shortCodes} />
        )}
      </div>
    </>
  );
}

/** The calm card before the camera question, and the plain steps after a "Don't allow". Code box and list stay below. */
function CameraHelp({ cam, tries, startCamera, openList, counts }: { cam: 'ask' | 'denied'; tries: number; startCamera: () => void; openList: () => void; counts: { in: number; total: number } | null }) {
  const steps = cameraSteps(detectBrowser(typeof navigator === 'undefined' ? '' : navigator.userAgent));
  return (
    <div className="p3-door-pad">
      <Counter counts={counts} />
      <section className="p3-card p3-door-help" data-testid="door-cam-help" data-cam={cam}>
        {cam === 'ask' ? (
          <>
            <strong>To scan tickets, this page needs your camera.</strong>
            <p className="p3-note">Tap Start camera, then tap Allow.</p>
            <button type="button" className="p3-btn p3-door-wide p3-door-tap" onClick={startCamera} data-testid="door-cam-start">{CAMERA_START_LABEL}</button>
          </>
        ) : (
          <>
            <strong>{tries > 1 ? CAMERA_STILL_BLOCKED : 'The camera is blocked for this page.'}</strong>
            <ol className="p3-door-steps" data-testid="door-cam-steps">{steps.map((t) => <li key={t}>{t}</li>)}</ol>
            <p className="p3-note">{CAMERA_INAPP_LINE}</p>
            <button type="button" className="p3-btn p3-door-wide p3-door-tap" onClick={startCamera} data-testid="door-cam-retry">{CAMERA_RETRY_LABEL}</button>
          </>
        )}
        <p className="p3-note">No camera? Type the code below, or <button type="button" className="p3-door-linkbtn" onClick={openList} data-testid="door-cam-openlist">open tonight&rsquo;s list</button>.</p>
      </section>
    </div>
  );
}

function ResultCard({ shown, act, recheck, rechecking, recheckNote, r4 = false }: { shown: Shown; act: (a: NextAction) => void; recheck?: () => void; rechecking?: boolean; recheckNote?: string | null; r4?: boolean }) {
  const seat = useContext(SeatOnly);
  const row = RESULT_TABLE[shown.kind];
  const who = personOf(shown.c);
  const head = useRef<HTMLElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, [shown]);
  if (flags.organiserLookNight) return <ResultCardV2 shown={shown} act={act} recheck={recheck} rechecking={rechecking} recheckNote={recheckNote} seat={seat} />;
  const acts = row.actions.filter((a) => a !== 'none');
  return (
    <section className="p3-door-res" data-testid="door-result" data-state={shown.kind}>
      <div className={`p3-door-band p3-door-band-${row.band}`}>
        {r4 && <R4BandIcon band={row.band} />}
        <b ref={head} tabIndex={-1} data-testid="door-headline">{row.headline}</b>
        <span data-testid="door-sub">{row.sub(shown.c)}</span>
      </div>
      <div className="p3-door-body">
        {who && (
          <>
            <div className="p3-door-who" data-testid="door-who">{who.name}</div>
            {who.meta && <div className="p3-note">{who.meta}</div>}
          </>
        )}
        <p className="p3-door-do" data-testid="door-detail">{row.detail(shown.c)}</p>
        {shown.kind === 'not_allowed' && recheck && (
          <div className="p3-door-acts">
            <button type="button" className="p3-btn p3-door-big" onClick={recheck} disabled={rechecking} data-testid="door-act-recheck">
              {rechecking ? 'Checking\u2026' : 'Check again'}
            </button>
            <Link className="p3-btn p3-btn-line p3-door-big" to={seat ? SITE_HOME.to : P3_PATHS.events} data-testid="door-notallowed-back">{seat ? SITE_HOME.label : 'Back to events'}</Link>
          </div>
        )}
        {shown.kind === 'not_allowed' && recheck && recheckNote && (
          <p className="p3-note p3-door-recheck-note" role="alert" data-testid="door-recheck-note">{recheckNote}</p>
        )}
        {acts.length > 0 && (
          <div className="p3-door-acts">
            {acts.map((a, i) => (
              <button key={a} type="button" className={`p3-btn p3-door-big${i < acts.length - 1 ? ' p3-btn-line' : ''}`} onClick={() => act(a)} data-testid={`door-act-${a}`}>
                {ACTION_LABEL[a]}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** Board R4DoorScan: a tick in a circle for let in, a stop sign for the rest. */
function R4BandIcon({ band }: { band: string }) {
  return (
    <svg className="r4-door-band-icon" aria-hidden="true" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      {band === 'ok' ? <path d="m8 12.5 3 3 5-6" /> : band === 'warn' ? <><path d="M12 7.5v5" /><path d="M12 16.2v.3" /></> : <path d="m9 9 6 6m0-6-6 6" />}
    </svg>
  );
}

function CodeBox({ inputRef, busy, onCode, shortCodes }: { inputRef: React.RefObject<HTMLInputElement>; busy: boolean; onCode: (code: TypedCode) => void; shortCodes: boolean }) {
  const id = useId();
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const block = codeBoxBlock(text, busy, shortCodes);
  return (
    <form
      className="p3-door-codebox"
      data-testid="door-codebox"
      onSubmit={(e) => {
        e.preventDefault();
        const code = classifyCode(text, shortCodes);
        // empty or malformed input sends nothing; the reason shows under the box
        if (block || !code) { if (shortCodes) setTried(true); return; }
        setText('');
        setTried(false);
        onCode(code);
      }}
    >
      <label htmlFor={id} className="p3-door-label">
        {shortCodes ? <>Ticket code (6 letters and numbers, from the buyer&rsquo;s ticket email)</> : <>Ticket code (from the buyer&rsquo;s ticket email)</>}
      </label>
      <div className="p3-door-coderow">
        <input
          id={id} ref={inputRef} className="p3-in p3-door-in" value={text} onChange={(e) => setText(e.target.value)}
          placeholder={shortCodes ? 'K7M 2QX' : undefined}
          autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
          aria-describedby={block ? `${id}-why` : undefined} data-testid="door-code-input"
        />
        <button type="submit" className="p3-btn p3-door-check" aria-disabled={block ? 'true' : undefined} data-testid="door-code-check">
          {busy && shortCodes ? <>Checking&hellip;</> : shortCodes ? 'Check in' : 'Check'}
        </button>
      </div>
      {block && (text || tried) && <p id={`${id}-why`} className="p3-note" data-testid="door-code-why">{block}</p>}
    </form>
  );
}

function EmptySold({ seriesId }: { seriesId: string }) {
  const seat = useContext(SeatOnly);
  return (
    <div className="p3-door-pad">
      <div className="p3-door-count" data-testid="door-count">0 of 0 in</div>
      <div className="p3-card p3-door-empty" data-testid="door-empty">
        <strong>No tickets sold yet</strong>
        {seat ? <p className="p3-note">There is nothing to scan until someone buys a ticket.</p> : (
          <>
            <p className="p3-note">There is nothing to scan until someone buys. Set up tickets and share the event from the event page.</p>
            <Link className="p3-btn p3-door-wide p3-door-btnlink" to={P3_PATHS.event(seriesId)}>Go to the event page</Link>
          </>
        )}
      </div>
    </div>
  );
}

interface ListProps {
  list: { data?: DoorList; isPending: boolean; isError: boolean; refetch: () => unknown; isFetching: boolean };
  shown: Shown | null; cam: CameraState; busy: boolean;
  codeInput: React.RefObject<HTMLInputElement>; onCode: (code: TypedCode) => void; act: (a: NextAction) => void; seriesId: string;
  shortCodes: boolean; pendingId: string | null; onCheckIn: (ticketId: string) => void; notAllowed: boolean;
  retryCamera: () => void; recheck: () => void; rechecking: boolean; recheckNote: string | null; r4?: boolean; zone?: string | null;
}

function ListTab({ list, shown, cam, busy, codeInput, onCode, act, seriesId, shortCodes, pendingId, onCheckIn, notAllowed, retryCamera, recheck, rechecking, recheckNote, r4 = false, zone }: ListProps) {
  const [q, setQ] = useState('');
  const searchId = useId();
  const rows = list.data?.rows;
  const term = q.trim().toLowerCase();
  const hits = useMemo(() => (term ? (rows ?? []).filter((r) => (r.firstName ?? '').toLowerCase().includes(term)) : rows ?? []), [rows, term]);
  const offline = shown?.kind === 'no_signal';
  const loadedAt = list.data ? londonClock(new Date(list.data.loadedAt).toISOString(), undefined, zone) : null;
  const seat = useContext(SeatOnly);
  if (flags.organiserLookNight) {
    return <ListFaceV2 zone={zone} list={list} shown={shown} cam={cam} busy={busy} codeInput={codeInput} onCode={onCode} act={act} seriesId={seriesId} shortCodes={shortCodes} pendingId={pendingId} onCheckIn={onCheckIn} notAllowed={notAllowed} retryCamera={retryCamera} recheck={recheck} rechecking={rechecking} recheckNote={recheckNote} seat={seat} />;
  }

  const top = (
    <>
      {offline && (
        <div className="p3-door-banner" role="status" data-testid="door-offline-banner">
          NO SIGNAL &mdash; codes cannot be checked right now.{loadedAt ? ` This list was loaded at ${loadedAt}.` : ''} Find the name below, then scan again when signal is back.
        </div>
      )}
      {shown?.kind === 'too_many_attempts' && shown.from !== 'list' && !(list.isError && !list.data) && (
        <div className="p3-door-banner" role="status" data-testid="door-paused-banner">
          {RESULT_TABLE.too_many_attempts.sub(null)}. Find the name below and tap Check in.
        </div>
      )}
      {shown && shown.from === 'list' && shown.kind !== 'no_signal' && (
        <div className="p3-door-pad"><ResultCard shown={shown} act={act} r4={r4} /></div>
      )}
      {cameraDead(cam) && (
        <div className="p3-door-pad p3-door-stack">
          <p className="p3-door-camnote" data-testid="door-cam-dead">{CAMERA_WORDS[cam as 'denied']}</p>
          {(cam === 'none' || cam === 'failed') && (
            <button type="button" className="p3-btn p3-door-wide p3-door-tap" onClick={retryCamera} data-testid="door-cam-retry">{CAMERA_RETRY_LABEL}</button>
          )}
          <CodeBox inputRef={codeInput} busy={busy} onCode={onCode} shortCodes={shortCodes} />
        </div>
      )}
    </>
  );

  if (list.isPending) {
    return <>{top}<div className="p3-door-pad"><div className="p3-card" data-testid="door-list-loading"><strong>Loading tonight&rsquo;s list&hellip;</strong>
      <button type="button" className="p3-btn p3-btn-line p3-door-wide" onClick={() => act('scan')}>Back to scanning</button></div></div></>;
  }
  if (list.isError && !list.data) {
    return <>{top}<div className="p3-door-pad"><div className="p3-card" data-testid="door-list-error"><strong>Could not load tonight&rsquo;s list</strong>
      <p className="p3-note">Check the signal, then try again. Scanning still works when it is back.</p>
      <button type="button" className="p3-btn p3-door-wide" onClick={() => void list.refetch()} disabled={list.isFetching}>Try again</button></div></div></>;
  }
  const d = list.data!;
  if (d.result === 'not_allowed' || notAllowed) {
    return <div className="p3-door-pad"><ResultCard shown={{ kind: 'not_allowed', c: null }} act={act} recheck={recheck} rechecking={rechecking} recheckNote={recheckNote} r4={r4} /></div>;
  }
  if (d.result === 'wrong_night') {
    return <>{top}<div className="p3-door-pad"><div className="p3-card" data-testid="door-list-no-night"><strong>No night of this event is on now</strong>
      <p className="p3-note">Every night of this event has ended, so there is no list to check.</p>
      <button type="button" className="p3-btn p3-btn-line p3-door-wide" onClick={() => act('scan')}>Back to scanning</button></div></div></>;
  }
  if (!rows?.length) return <>{top}<EmptySold seriesId={seriesId} /></>;
  if (r4) {
    return (
      <>
        {top}
        <div className="p3-door-pad r4-door-search">
          <label htmlFor={searchId} className="r4-door-label">Type a name</label>
          <div className="r4-door-field">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#696969" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input id={searchId} type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" data-testid="door-search" />
          </div>
          {counterText(d.inCount, d.totalCount) && <p className="r4-door-in" data-testid="door-list-note">{counterText(d.inCount, d.totalCount)}</p>}
          {d.truncated && <p className="r4-door-foot" data-testid="door-truncated">Showing the first 500 tickets. Type a name to find someone further down.</p>}
          {hits.length ? (
            <ul className="r4-door-list" data-testid="door-list">
              {hits.map((r) => {
                const name = r.firstName ?? 'No name given';
                const canTick = shortCodes && !r.checkedInAt;
                const inner = (
                  <>
                    <span className="r4-door-nm">{name}{r.quantity && r.quantity > 1 ? <small> &times;{r.quantity}</small> : null}{r.typeName && <small className="r4-door-type">{r.typeName}</small>}</span>
                    {r.checkedInAt && <span className="r4-door-pill" data-testid="door-row-status">In</span>}
                    {pendingId === r.ticketId ? <span className="r4-door-wait">Checking&hellip;</span> : (
                      <span className={`r4-door-tick${r.checkedInAt ? ' r4-door-tick-on' : ''}`} aria-hidden="true">
                        {r.checkedInAt && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
                      </span>
                    )}
                  </>
                );
                return (
                  <li key={r.ticketId} data-testid="door-row">
                    {canTick ? (
                      <button
                        type="button" className="r4-door-row" aria-pressed="false" data-testid="door-row-checkin"
                        aria-disabled={busy ? 'true' : undefined} aria-label={`Tick in ${name}`}
                        onClick={() => { if (!busy) onCheckIn(r.ticketId); }}
                      >{inner}</button>
                    ) : (
                      <div className="r4-door-row" aria-label={r.checkedInAt ? `${name}, in` : `${name}, not in`}>{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="r4-door-card" data-testid="door-no-match">
              <strong>No one called &ldquo;{q.trim()}&rdquo; on the list</strong>
              <p className="r4-door-foot" data-testid="door-no-match-next">Check the spelling, or type just the first letters. If they have a ticket code, scan it on the Scan tab.</p>
              <button type="button" className="r4-door-quiet" onClick={() => setQ('')}>Clear search</button>
            </div>
          )}
          <p className="r4-door-foot" data-testid="door-list-how">
            {shortCodes
              ? (busy ? <>Checking the last ticket&hellip; wait for the answer.</> : 'Tap a name to tick them in. Tapped the wrong name? Tap Undo straight after.')
              : 'To let someone in, scan their code on the Scan tab. This list shows who is in.'}
          </p>
        </div>
      </>
    );
  }
  return (
    <>
      {top}
      <div className="p3-door-pad p3-door-stack">
        <label htmlFor={searchId} className="p3-door-label">Search first name{d.totalCount != null ? ` (${d.totalCount} tickets tonight)` : ''}</label>
        <input id={searchId} className="p3-in" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" data-testid="door-search" />
        <p className="p3-note" data-testid="door-list-note">
          {counterText(d.inCount, d.totalCount)} &middot; A&ndash;Z &middot; first name only. One row per ticket; &times;2 means an order of 2.
          {shortCodes ? ' When the person is at the door, tap Check in on their row.' : ' Read only: to check someone in, scan or type their code.'}
        </p>
        {shortCodes && busy && <p className="p3-note" data-testid="door-row-why">Checking the last ticket&hellip; wait for the answer.</p>}
        {d.truncated && <p className="p3-note" data-testid="door-truncated">Showing the first 500 tickets. Search to find a name further down.</p>}
      </div>
      {hits.length ? (
        <ul className="p3-door-list" data-testid="door-list">
          {hits.map((r) => (
            <li key={r.ticketId} className="p3-door-row" data-testid="door-row">
              <span className="p3-door-nm">{r.firstName ?? 'No name given'}{r.typeName && <small>{r.typeName}</small>}</span>
              <span className="p3-door-q" aria-label={r.quantity ? `order of ${r.quantity}` : undefined}>{r.quantity ? <>&times;{r.quantity}</> : null}</span>
              {shortCodes && !r.checkedInAt ? (
                <button
                  type="button" className="p3-btn p3-door-rowbtn" data-testid="door-row-checkin"
                  aria-disabled={busy ? 'true' : undefined}
                  aria-label={`Check in ${r.firstName ?? 'no name given'}`}
                  onClick={() => { if (!busy) onCheckIn(r.ticketId); }}
                >
                  {pendingId === r.ticketId ? <>Checking&hellip;</> : 'Check in'}
                </button>
              ) : (
                <span className={`p3-door-st${r.checkedInAt ? ' p3-door-st-in' : ''}`} data-testid="door-row-status">{r.checkedInAt ? 'In' : 'Not in'}</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="p3-door-pad"><div className="p3-card" data-testid="door-no-match">
          <strong>No one called &ldquo;{q.trim()}&rdquo; on the list</strong>
          <p className="p3-note" data-testid="door-no-match-next">Check the spelling, or search just the first letters. If they have a ticket code, scan it or type it on the Scan tab.</p>
          <button type="button" className="p3-btn p3-btn-line p3-door-wide" onClick={() => setQ('')}>Clear search</button>
        </div></div>
      )}
    </>
  );
}

export default DoorScreen;
