import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { Link } from 'react-router-dom';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import {
  ACTION_LABEL, CAMERA_INAPP_LINE, CAMERA_RETRY_LABEL, CAMERA_START_LABEL, CAMERA_STILL_BLOCKED, CAMERA_WORDS, RESULT_TABLE,
  cameraDead, cameraSteps, classifyCode, codeBoxBlock, counterText, detectBrowser, londonClock, personOf,
  type CameraState, type CheckIn, type DoorResult, type NextAction, type TypedCode,
} from '@/modules/organiser/p3/door/model';
import type { DoorList } from '@/modules/organiser/p3/door/data';
import '@/modules/organiser/p3/v2/eventShell.css';
import '@/modules/organiser/p3/v2/nightBody.css';
import '@/modules/organiser/p3/v2/nightHub.css';
import '@/modules/organiser/p3/theme';

/** Door scanner in the Weekly screen's layout (flag organiserLookNight). Same props as ScanTab / ResultCard / ListTab in DoorScreen.tsx; light only. */
export interface ShownV2 { kind: DoorResult; c: CheckIn | null; from?: 'scan' | 'list' }
type Counts = { in: number; total: number } | null;
const SITE_HOME = { to: '/', label: 'Back to Bachata Calendar' } as const;
const BAND: Record<string, string> = { ok: '#17713a', warn: '#b9481a', bad: '#b3261e', grey: '#6b5f57' };
const PAGE = 'ev2 ev2-look evs-page wk wk-door';

export const lookV2Root: CSSProperties = { minHeight: '100vh', background: '#fff', color: '#1d0a03', fontFamily: "'Inter Variable', system-ui, sans-serif", paddingBottom: 110 };

/** One block of the page: the Weekly screen's sides, gaps and type. */
const Page = ({ children }: { children: ReactNode }) => <div className={PAGE}><div className="nb-root">{children}</div></div>;

/** The Weekly screen's sticky bar: white left, dark right; one button takes the width. */
function Foot({ children, one }: { children: ReactNode; one: boolean }) {
  return <div className="evs-foot"><div className={one ? 'evs-btns wk-one' : 'evs-btns'}>{children}</div></div>;
}

export function HeaderV2({ seat, seriesId, nightName }: { seat: boolean; seriesId: string; nightName?: string | null }) {
  const name = nightName?.trim();
  return (
    <header className={`${PAGE} wk-door-head`}>
      <div className="evs-top">
        <Link className="evs-back" to={seat ? SITE_HOME.to : P3_PATHS.event(seriesId)} data-testid="door-back">{'\u2039'} {seat ? SITE_HOME.label : 'Event'}</Link>
        <span />
      </div>
      <div className="evs-date">
        <div className="evs-mid"><h1 className="evs-l1" data-testid="door-title">Door</h1>{name && <div className="evs-l2">{name}</div>}</div>
      </div>
    </header>
  );
}

export function TabsV2({ tab, setTab }: { tab: 'scan' | 'list'; setTab: (t: 'scan' | 'list') => void }) {
  const t = (id: 'scan' | 'list', label: string) => (
    <button type="button" className="nb-chip" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)} data-testid={`door-tab-${id}`}>{label}</button>
  );
  return (
    <nav aria-label="Door" className={PAGE}>
      <div className="nb-root"><div className="nb-chips">{t('scan', 'Scan')}{t('list', 'Search')}</div></div>
    </nav>
  );
}

/** The closed or loading door in the Weekly screen's type and sides (no card). */
export function NoticeV2({ testId, title, line }: { testId: string; title?: string; line: ReactNode }) {
  return (
    <div className={PAGE} data-testid={testId}>
      <div className="nb-root">
        {title && <h2 className="wk-door-h">{title}</h2>}
        <p className="nb-why">{line}</p>
      </div>
    </div>
  );
}

export function SignedOutV2() {
  return (
    <div className={PAGE} data-testid="door-signed-out">
      <div className="nb-root">
        <h2 className="wk-door-h">You were signed out</h2>
        <p className="nb-why">Sign in again to check tickets.</p>
      </div>
      <Foot one><button type="button" className="evs-btn evs-share" onClick={() => window.location.reload()}>Sign in again</button></Foot>
    </div>
  );
}

export function UndoBarV2({ text, phase, running, canTap, label, onUndo, onClose }: { text: string; phase: string; running: boolean; canTap: boolean; label: ReactNode; onUndo: () => void; onClose: () => void }) {
  return (
    <div role="status" data-testid="door-undo" data-phase={phase} className="wk-door-undo">
      <span data-testid="door-undo-text">{text}</span>
      {canTap && <button type="button" data-testid="door-undo-btn" disabled={running} aria-busy={running || undefined} onClick={onUndo}>{label}</button>}
      <button type="button" data-testid="door-undo-close" disabled={running} onClick={onClose}>OK</button>
    </div>
  );
}

function CodeBoxV2({ inputRef, busy, onCode, shortCodes }: { inputRef: RefObject<HTMLInputElement>; busy: boolean; onCode: (c: TypedCode) => void; shortCodes: boolean }) {
  const id = useId();
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const block = codeBoxBlock(text, busy, shortCodes);
  return (
    <form data-testid="door-codebox" onSubmit={(e) => {
      e.preventDefault();
      const code = classifyCode(text, shortCodes);
      if (block || !code) { if (shortCodes) setTried(true); return; }
      setText(''); setTried(false); onCode(code);
    }}>
      <label htmlFor={id} className="p3-field">
        {shortCodes ? <>Ticket code (6 letters and numbers, from the buyer&rsquo;s ticket email)</> : <>Ticket code (from the buyer&rsquo;s ticket email)</>}
      </label>
      <div className="wk-door-code">
        <input id={id} ref={inputRef} className="p3-in" value={text} onChange={(e) => setText(e.target.value)} placeholder={shortCodes ? 'K7M 2QX' : undefined}
          autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" aria-describedby={block ? `${id}-why` : undefined} data-testid="door-code-input" />
        <button type="submit" className="nb-chip" aria-disabled={block ? 'true' : undefined} data-testid="door-code-check">
          {busy && shortCodes ? <>Checking&hellip;</> : shortCodes ? 'Check in' : 'Check'}
        </button>
      </div>
      {block && (text || tried) && <p id={`${id}-why`} data-testid="door-code-why" className="nb-why">{block}</p>}
    </form>
  );
}

export function ResultCardV2({ shown, act, recheck, rechecking, recheckNote, seat }: { shown: ShownV2; act: (a: NextAction) => void; recheck?: () => void; rechecking?: boolean; recheckNote?: string | null; seat: boolean }) {
  const row = RESULT_TABLE[shown.kind];
  const who = personOf(shown.c);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, [shown]);
  const acts = row.actions.filter((a) => a !== 'none');
  return (
    <section data-testid="door-result" data-state={shown.kind} className="wk-door-res" style={{ borderLeftColor: BAND[row.band] ?? BAND.grey }}>
      <h2 ref={head} tabIndex={-1} data-testid="door-headline" className="wk-door-h">{row.headline}</h2>
      <p data-testid="door-sub" className="nb-why">{row.sub(shown.c)}</p>
      {who && <><p data-testid="door-who" className="wk-door-who">{who.name}</p>{who.meta && <p className="nb-why">{who.meta}</p>}</>}
      <p data-testid="door-detail">{row.detail(shown.c)}</p>
      {shown.kind === 'not_allowed' && recheck && (
        <>
          <button type="button" className="wk-wide wk-door-dark" onClick={recheck} disabled={rechecking} data-testid="door-act-recheck">{rechecking ? 'Checking\u2026' : 'Check again'}</button>
          <Link className="wk-wide" to={seat ? SITE_HOME.to : P3_PATHS.events} data-testid="door-notallowed-back">{seat ? SITE_HOME.label : 'Back to events'}</Link>
          {recheckNote && <p role="alert" data-testid="door-recheck-note" className="nb-why">{recheckNote}</p>}
        </>
      )}
      {acts.map((a, i) => <button key={a} type="button" className={i === 0 ? 'wk-wide wk-door-dark' : 'wk-wide'} onClick={() => act(a)} data-testid={`door-act-${a}`}>{ACTION_LABEL[a]}</button>)}
    </section>
  );
}

function EmptyV2({ seat, seriesId }: { seat: boolean; seriesId: string }) {
  return (
    <div className={PAGE} data-testid="door-empty">
      <div className="nb-root">
        <p data-testid="door-count" className="nb-why">0 of 0 in</p>
        <h2 className="wk-door-h">No tickets sold yet</h2>
        <p className="nb-why">{seat ? 'There is nothing to scan until someone buys a ticket.' : 'There is nothing to scan until someone buys. Set up tickets and share the event from the event page.'}</p>
      </div>
      {!seat && <Foot one><Link to={P3_PATHS.event(seriesId)} className="evs-btn evs-share">Go to the event page</Link></Foot>}
    </div>
  );
}

function BigCount({ counts }: { counts: Counts }) {
  const t = counterText(counts?.in, counts?.total);
  if (!t || !counts) return null;
  const left = counts.total - counts.in;
  return (
    <>
      <div className="nh-tiles" data-cols={2}>
        <div className="nh-tile"><span className="nh-num" data-testid="door-big">{counts.in}</span><span className="nh-lab">Came in</span></div>
        <div className="nh-tile"><span className="nh-num">{Math.max(left, 0)}</span><span className="nh-lab">Still to come</span></div>
      </div>
      <p data-testid="door-count" className="nb-why wk-door-count">{t}</p>
    </>
  );
}

export interface ScanFaceV2Props {
  video: RefObject<HTMLVideoElement>; cam: CameraState; counts: Counts; shown: ShownV2 | null; busy: boolean; notAllowed: boolean; noneSold: boolean; seriesId: string;
  act: (a: NextAction) => void; codeInput: RefObject<HTMLInputElement>; onCode: (c: TypedCode) => void; shortCodes: boolean;
  startCamera: () => void; tries: number; openList: () => void; recheck: () => void; rechecking: boolean; recheckNote: string | null; seat: boolean;
}

export function ScanFaceV2(p: ScanFaceV2Props) {
  const { cam, shown, seat, video } = p;
  if (p.notAllowed) return <Page><ResultCardV2 shown={shown?.kind === 'not_allowed' ? shown : { kind: 'not_allowed', c: null }} act={p.act} recheck={p.recheck} rechecking={p.rechecking} recheckNote={p.recheckNote} seat={seat} /></Page>;
  if (p.noneSold) return <EmptyV2 seat={seat} seriesId={p.seriesId} />;
  const helpShown = (cam === 'ask' || cam === 'denied') && !shown;
  const steps = cameraSteps(detectBrowser(typeof navigator === 'undefined' ? '' : navigator.userAgent));
  return (
    <div className={PAGE}>
      <div className="nb-root">
        <BigCount counts={p.counts} />
        {helpShown && (
          <section data-testid="door-cam-help" data-cam={cam}>
            {cam === 'ask' ? (
              <>
                <h2 className="wk-door-h">To scan tickets, this page needs your camera.</h2>
                <p className="nb-why">Tap Start camera, then tap Allow.</p>
              </>
            ) : (
              <>
                <h2 className="wk-door-h">{p.tries > 1 ? CAMERA_STILL_BLOCKED : 'The camera is blocked for this page.'}</h2>
                <ol data-testid="door-cam-steps" className="wk-door-steps">{steps.map((t) => <li key={t}>{t}</li>)}</ol>
                <p className="nb-why">{CAMERA_INAPP_LINE}</p>
              </>
            )}
            <p className="nb-why">No camera? Type the code below, or <button type="button" className="wk-door-word" onClick={p.openList} data-testid="door-cam-openlist">open tonight&rsquo;s list</button>.</p>
          </section>
        )}
        <div data-testid="door-camera" data-cam={cam} className="wk-door-cam" style={{ display: helpShown ? 'none' : 'block', height: shown ? 140 : 260 }}>
          <video ref={video} playsInline muted aria-hidden="true" />
          {cam === 'on' ? (
            !shown && <p className="wk-door-point">Point at a ticket</p>
          ) : (
            <div className="wk-door-camwords">
              <p data-testid="door-cam-words">{CAMERA_WORDS[cam as 'ask']}</p>
              {(cam === 'none' || cam === 'failed') && <button type="button" className="wk-wide" onClick={p.startCamera} data-testid="door-cam-retry">{CAMERA_RETRY_LABEL}</button>}
            </div>
          )}
        </div>
        <div aria-live="polite">
          {p.busy ? <div className="wk-door-res" data-testid="door-checking"><h2 className="wk-door-h">Checking&hellip;</h2></div>
            : shown ? <ResultCardV2 shown={shown} act={p.act} seat={seat} />
            : <CodeBoxV2 inputRef={p.codeInput} busy={p.busy} onCode={p.onCode} shortCodes={p.shortCodes} />}
        </div>
      </div>
      <Foot one={!helpShown}>
        <button type="button" className="evs-btn evs-see" onClick={p.openList} data-testid="door-find-name">Find by name</button>
        {helpShown && <button type="button" className="evs-btn evs-share" onClick={p.startCamera} data-testid={cam === 'ask' ? 'door-cam-start' : 'door-cam-retry'}>{cam === 'ask' ? CAMERA_START_LABEL : CAMERA_RETRY_LABEL}</button>}
      </Foot>
    </div>
  );
}

export interface ListFaceV2Props {
  list: { data?: DoorList; isPending: boolean; isError: boolean; refetch: () => unknown; isFetching: boolean };
  shown: ShownV2 | null; cam: CameraState; busy: boolean; codeInput: RefObject<HTMLInputElement>; onCode: (c: TypedCode) => void; act: (a: NextAction) => void; seriesId: string;
  shortCodes: boolean; pendingId: string | null; onCheckIn: (id: string) => void; notAllowed: boolean; retryCamera: () => void; recheck: () => void; rechecking: boolean; recheckNote: string | null; seat: boolean; zone?: string | null;
}

export function ListFaceV2(p: ListFaceV2Props) {
  const { list, shown, seat, shortCodes, busy } = p;
  const [q, setQ] = useState('');
  const searchId = useId();
  const rows = list.data?.rows;
  const term = q.trim().toLowerCase();
  const hits = useMemo(() => (term ? (rows ?? []).filter((r) => (r.firstName ?? '').toLowerCase().includes(term)) : rows ?? []), [rows, term]);
  const loadedAt = list.data ? londonClock(new Date(list.data.loadedAt).toISOString(), undefined, p.zone) : null;
  const card = (testId: string, title: string, note: string, btn: ReactNode) => (
    <Page><div data-testid={testId}><h2 className="wk-door-h">{title}</h2><p className="nb-why">{note}</p>{btn}</div></Page>
  );
  const back = <button type="button" className="wk-wide" onClick={() => p.act('scan')}>Back to scanning</button>;
  const resultShown = shown && shown.from === 'list' && shown.kind !== 'no_signal';
  const top = (
    <>
      {shown?.kind === 'no_signal' && <Page><div className="wk-door-res" role="status" data-testid="door-offline-banner">NO SIGNAL &mdash; codes cannot be checked right now.{loadedAt ? ` This list was loaded at ${loadedAt}.` : ''} Find the name below, then scan again when signal is back.</div></Page>}
      {shown?.kind === 'too_many_attempts' && shown.from !== 'list' && !(list.isError && !list.data) && <Page><div className="wk-door-res" role="status" data-testid="door-paused-banner">{RESULT_TABLE.too_many_attempts.sub(null)}. Find the name below and tap Check in.</div></Page>}
      {resultShown && <Page><ResultCardV2 shown={shown} act={p.act} seat={seat} /></Page>}
      {cameraDead(p.cam) && (
        <Page>
          <p data-testid="door-cam-dead" className="nb-why">{CAMERA_WORDS[p.cam as 'denied']}</p>
          {(p.cam === 'none' || p.cam === 'failed') && <button type="button" className="wk-wide" onClick={p.retryCamera} data-testid="door-cam-retry">{CAMERA_RETRY_LABEL}</button>}
          <CodeBoxV2 inputRef={p.codeInput} busy={busy} onCode={p.onCode} shortCodes={shortCodes} />
        </Page>
      )}
    </>
  );
  if (list.isPending) return <>{top}{card('door-list-loading', 'Loading tonight\u2019s list\u2026', 'One moment. You can go back to scanning.', back)}</>;
  if (list.isError && !list.data) return <>{top}{card('door-list-error', 'Could not load tonight\u2019s list', 'Check the signal, then try again. Scanning still works when it is back.', <button type="button" className="wk-wide wk-door-dark" onClick={() => void list.refetch()} disabled={list.isFetching}>Try again</button>)}</>;
  const d = list.data!;
  if (d.result === 'not_allowed' || p.notAllowed) return <Page><ResultCardV2 shown={{ kind: 'not_allowed', c: null }} act={p.act} recheck={p.recheck} rechecking={p.rechecking} recheckNote={p.recheckNote} seat={seat} /></Page>;
  if (d.result === 'wrong_night') return <>{top}{card('door-list-no-night', 'No night of this event is on now', 'Every night of this event has ended, so there is no list to check.', back)}</>;
  if (!rows?.length) return <>{top}<EmptyV2 seat={seat} seriesId={p.seriesId} /></>;
  return (
    <>
      {top}
      <Page>
        <BigCount counts={d.inCount != null && d.totalCount != null ? { in: d.inCount, total: d.totalCount } : null} />
        <div>
          <label htmlFor={searchId} className="p3-field">Search first name{d.totalCount != null ? ` (${d.totalCount} tickets tonight)` : ''}</label>
          <input id={searchId} type="search" className="p3-in wk-door-search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" data-testid="door-search" />
          <p data-testid="door-list-note" className="nb-why">{counterText(d.inCount, d.totalCount)} &middot; A&ndash;Z &middot; first name only. One row per ticket; &times;2 means an order of 2.{shortCodes ? ' When the person is at the door, tap Check in on their row.' : ' Read only: to check someone in, scan or type their code.'}</p>
          {shortCodes && busy && <p data-testid="door-row-why" className="nb-why">Checking the last ticket&hellip; wait for the answer.</p>}
          {d.truncated && <p data-testid="door-truncated" className="nb-why">Showing the first 500 tickets. Search to find a name further down.</p>}
        </div>
        {hits.length ? (
          <ul data-testid="door-list" className="wk-door-list">
            {hits.map((r) => (
              <li key={r.ticketId} data-testid="door-row" data-in={r.checkedInAt ? 'true' : undefined}>
                <span className="wk-door-name"><b>{r.firstName ?? 'No name given'}</b>{r.typeName && <small>{r.typeName}</small>}</span>
                <span aria-label={r.quantity ? `order of ${r.quantity}` : undefined}>{r.quantity ? <>&times;{r.quantity}</> : null}</span>
                {shortCodes && !r.checkedInAt ? (
                  <button type="button" data-testid="door-row-checkin" aria-disabled={busy ? 'true' : undefined} aria-label={`Check in ${r.firstName ?? 'no name given'}`} onClick={() => { if (!busy) p.onCheckIn(r.ticketId); }}>
                    {p.pendingId === r.ticketId ? <>Checking&hellip;</> : 'Check in'}
                  </button>
                ) : <span data-testid="door-row-status" className="wk-door-status">{r.checkedInAt ? 'In' : 'Not in'}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <div data-testid="door-no-match">
            <h2 className="wk-door-h">No one called &ldquo;{q.trim()}&rdquo; on the list</h2>
            <p data-testid="door-no-match-next" className="nb-why">Check the spelling, or search just the first letters. If they have a ticket code, scan it or type it on the Scan tab.</p>
            <button type="button" className="wk-wide" onClick={() => setQ('')}>Clear search</button>
          </div>
        )}
      </Page>
    </>
  );
}
