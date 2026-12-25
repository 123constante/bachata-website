import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { Link } from 'react-router-dom';
import { P3_PATHS } from '../shell/paths';
import {
  ACTION_LABEL, CAMERA_INAPP_LINE, CAMERA_RETRY_LABEL, CAMERA_START_LABEL, CAMERA_STILL_BLOCKED, CAMERA_WORDS, RESULT_TABLE,
  cameraDead, cameraSteps, classifyCode, codeBoxBlock, counterText, detectBrowser, londonClock, personOf,
  type CameraState, type CheckIn, type DoorResult, type NextAction, type TypedCode,
} from './model';
import type { DoorList } from './data';

/** Door scanner, new look (flag organiserLookNight). Same props as ScanTab / ResultCard / ListTab in DoorScreen.tsx; all styles inline, light only. */
export interface ShownV2 { kind: DoorResult; c: CheckIn | null; from?: 'scan' | 'list' }
type Counts = { in: number; total: number } | null;
const SITE_HOME = { to: '/', label: 'Back to Bachata Calendar' } as const;
const INK = '#1d0a03'; const MUTED = '#5f5248'; const LINE = '#e4dbd2'; const ACC = '#a8461a';
const BAND: Record<string, string> = { ok: '#1f7a3d', warn: ACC, bad: '#b3261e', grey: MUTED };
const CARD: CSSProperties = { background: '#fff', border: `1px solid ${LINE}`, borderRadius: 20, padding: 20, color: INK, boxSizing: 'border-box' };
const HEAD: CSSProperties = { color: INK, fontSize: 28, fontWeight: 700, lineHeight: 1.15, margin: 0 };
const SUB: CSSProperties = { fontSize: 16, color: MUTED, margin: '8px 0 0' };
const BTN: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 52, marginTop: 14, border: 0, borderRadius: 99, background: '#1d0a03', color: '#ffffff', fontSize: 17, fontWeight: 600, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box', cursor: 'pointer' };
const QUIET: CSSProperties = { ...BTN, background: '#fff', color: '#1d0a03', border: `1px solid ${LINE}` };
const LINKBTN: CSSProperties = { minHeight: 44, padding: '0 4px', border: 0, background: 'none', color: ACC, textDecoration: 'underline', fontSize: 16, fontFamily: 'inherit', cursor: 'pointer' };
const PAD: CSSProperties = { padding: '0 16px', marginTop: 20 };
const BANNER: CSSProperties = { margin: '16px 16px 0', padding: '14px 16px', border: `1px solid ${LINE}`, borderLeft: `6px solid ${ACC}`, borderRadius: 15, fontSize: 16, color: INK };

export const lookV2Root: CSSProperties = { minHeight: '100vh', background: '#fff', color: INK, fontFamily: "'Inter Variable', system-ui, sans-serif", paddingBottom: 40 };

export function HeaderV2({ seat, seriesId, nightName }: { seat: boolean; seriesId: string; nightName?: string | null }) {
  const name = nightName?.trim();
  return (
    <header style={{ padding: '14px 16px 0' }}>
      <Link to={seat ? SITE_HOME.to : P3_PATHS.event(seriesId)} data-testid="door-back" style={{ ...LINKBTN, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>&larr; {seat ? SITE_HOME.label : 'Back to the event'}</Link>
      <h1 data-testid="door-title" style={{ ...HEAD, marginTop: 4 }}>{name ? <>{name} <small style={{ fontSize: 16, color: MUTED, fontWeight: 600 }}>Door</small></> : 'Door'}</h1>
    </header>
  );
}

export function TabsV2({ tab, setTab }: { tab: 'scan' | 'list'; setTab: (t: 'scan' | 'list') => void }) {
  const t = (id: 'scan' | 'list', label: string) => (
    <button type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)} data-testid={`door-tab-${id}`}
      style={{ flex: 1, minHeight: 48, border: 0, borderBottom: `3px solid ${tab === id ? '#f0703a' : 'transparent'}`, background: 'none', color: tab === id ? INK : MUTED, fontSize: 17, fontWeight: tab === id ? 700 : 600, fontFamily: 'inherit', cursor: 'pointer' }}>{label}</button>
  );
  return <nav aria-label="Door" style={{ display: 'flex', margin: '12px 16px 0', borderBottom: `1px solid ${LINE}` }}>{t('scan', 'Scan')}{t('list', 'Search')}</nav>;
}

export function SignedOutV2() {
  return (
    <div style={{ ...CARD, margin: '20px 16px 0' }} data-testid="door-signed-out">
      <h2 style={{ ...HEAD, fontSize: 22 }}>You were signed out</h2>
      <p style={SUB}>Sign in again to check tickets.</p>
      <button type="button" style={BTN} onClick={() => window.location.reload()}>Sign in again</button>
    </div>
  );
}

export function UndoBarV2({ text, phase, running, canTap, label, onUndo, onClose }: { text: string; phase: string; running: boolean; canTap: boolean; label: ReactNode; onUndo: () => void; onClose: () => void }) {
  return (
    <div role="status" data-testid="door-undo" data-phase={phase} style={{ position: 'fixed', left: 12, right: 12, bottom: 12, background: '#fff', border: `1px solid ${LINE}`, borderRadius: 20, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', color: INK, fontSize: 16 }}>
      <span data-testid="door-undo-text" style={{ flex: '1 1 160px' }}>{text}</span>
      {canTap && <button type="button" data-testid="door-undo-btn" disabled={running} aria-busy={running || undefined} onClick={onUndo} style={{ ...LINKBTN, minWidth: 64 }}>{label}</button>}
      <button type="button" data-testid="door-undo-close" disabled={running} onClick={onClose} style={{ ...LINKBTN, minWidth: 44 }}>OK</button>
    </div>
  );
}

function CodeBoxV2({ inputRef, busy, onCode, shortCodes }: { inputRef: RefObject<HTMLInputElement>; busy: boolean; onCode: (c: TypedCode) => void; shortCodes: boolean }) {
  const id = useId();
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const block = codeBoxBlock(text, busy, shortCodes);
  return (
    <form data-testid="door-codebox" style={{ marginTop: 20 }} onSubmit={(e) => {
      e.preventDefault();
      const code = classifyCode(text, shortCodes);
      if (block || !code) { if (shortCodes) setTried(true); return; }
      setText(''); setTried(false); onCode(code);
    }}>
      <label htmlFor={id} style={{ display: 'block', fontSize: 16, color: MUTED, marginBottom: 8 }}>
        {shortCodes ? <>Ticket code (6 letters and numbers, from the buyer&rsquo;s ticket email)</> : <>Ticket code (from the buyer&rsquo;s ticket email)</>}
      </label>
      <div style={{ display: 'flex', gap: 8 }}>
        <input id={id} ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} placeholder={shortCodes ? 'K7M 2QX' : undefined}
          autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" aria-describedby={block ? `${id}-why` : undefined} data-testid="door-code-input"
          style={{ flex: 1, minWidth: 0, minHeight: 52, padding: '0 14px', border: `1px solid ${LINE}`, borderRadius: 15, fontSize: 17, fontFamily: 'inherit', color: INK, background: '#fff', boxSizing: 'border-box' }} />
        <button type="submit" aria-disabled={block ? 'true' : undefined} data-testid="door-code-check" style={{ ...QUIET, width: 'auto', marginTop: 0, padding: '0 18px', opacity: block ? 0.6 : 1 }}>
          {busy && shortCodes ? <>Checking&hellip;</> : shortCodes ? 'Check in' : 'Check'}
        </button>
      </div>
      {block && (text || tried) && <p id={`${id}-why`} data-testid="door-code-why" style={SUB}>{block}</p>}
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
    <section data-testid="door-result" data-state={shown.kind} style={{ ...CARD, borderLeft: `8px solid ${BAND[row.band] ?? MUTED}` }}>
      <h2 ref={head} tabIndex={-1} data-testid="door-headline" style={HEAD}>{row.headline}</h2>
      <p data-testid="door-sub" style={SUB}>{row.sub(shown.c)}</p>
      {who && <><p data-testid="door-who" style={{ fontSize: 22, fontWeight: 700, margin: '14px 0 0' }}>{who.name}</p>{who.meta && <p style={SUB}>{who.meta}</p>}</>}
      <p data-testid="door-detail" style={{ fontSize: 17, margin: '12px 0 0' }}>{row.detail(shown.c)}</p>
      {shown.kind === 'not_allowed' && recheck && (
        <>
          <button type="button" style={BTN} onClick={recheck} disabled={rechecking} data-testid="door-act-recheck">{rechecking ? 'Checking\u2026' : 'Check again'}</button>
          <Link style={QUIET} to={seat ? SITE_HOME.to : P3_PATHS.events} data-testid="door-notallowed-back">{seat ? SITE_HOME.label : 'Back to events'}</Link>
          {recheckNote && <p role="alert" data-testid="door-recheck-note" style={SUB}>{recheckNote}</p>}
        </>
      )}
      {acts.map((a, i) => <button key={a} type="button" style={i === 0 ? BTN : QUIET} onClick={() => act(a)} data-testid={`door-act-${a}`}>{ACTION_LABEL[a]}</button>)}
    </section>
  );
}

function EmptyV2({ seat, seriesId }: { seat: boolean; seriesId: string }) {
  return (
    <div style={PAD}>
      <p data-testid="door-count" style={SUB}>0 of 0 in</p>
      <div style={{ ...CARD, marginTop: 12 }} data-testid="door-empty">
        <h2 style={{ ...HEAD, fontSize: 22 }}>No tickets sold yet</h2>
        {seat ? <p style={SUB}>There is nothing to scan until someone buys a ticket.</p> : (
          <>
            <p style={SUB}>There is nothing to scan until someone buys. Set up tickets and share the event from the event page.</p>
            <Link to={P3_PATHS.event(seriesId)} style={BTN}>Go to the event page</Link>
          </>
        )}
      </div>
    </div>
  );
}

function BigCount({ counts }: { counts: Counts }) {
  const t = counterText(counts?.in, counts?.total);
  if (!t || !counts) return null;
  const left = counts.total - counts.in;
  return (
    <div style={{ ...PAD, marginTop: 16 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <span data-testid="door-big" style={{ fontSize: 72, fontWeight: 700, lineHeight: 1 }}>{counts.in}</span>
        <span style={{ fontSize: 20, color: MUTED }}>came in</span>
      </div>
      <p data-testid="door-count" style={SUB}>{t}{left > 0 ? ` \u00b7 ${left} still to come` : ''}</p>
    </div>
  );
}

export interface ScanFaceV2Props {
  video: RefObject<HTMLVideoElement>; cam: CameraState; counts: Counts; shown: ShownV2 | null; busy: boolean; notAllowed: boolean; noneSold: boolean; seriesId: string;
  act: (a: NextAction) => void; codeInput: RefObject<HTMLInputElement>; onCode: (c: TypedCode) => void; shortCodes: boolean;
  startCamera: () => void; tries: number; openList: () => void; recheck: () => void; rechecking: boolean; recheckNote: string | null; seat: boolean;
}

export function ScanFaceV2(p: ScanFaceV2Props) {
  const { cam, shown, seat } = p;
  if (p.notAllowed) return <div style={PAD}><ResultCardV2 shown={shown?.kind === 'not_allowed' ? shown : { kind: 'not_allowed', c: null }} act={p.act} recheck={p.recheck} rechecking={p.rechecking} recheckNote={p.recheckNote} seat={seat} /></div>;
  if (p.noneSold) return <EmptyV2 seat={seat} seriesId={p.seriesId} />;
  const helpShown = (cam === 'ask' || cam === 'denied') && !shown;
  const steps = cameraSteps(detectBrowser(typeof navigator === 'undefined' ? '' : navigator.userAgent));
  return (
    <>
      <BigCount counts={p.counts} />
      {helpShown && (
        <section style={{ ...CARD, margin: '20px 16px 0' }} data-testid="door-cam-help" data-cam={cam}>
          {cam === 'ask' ? (
            <>
              <h2 style={{ ...HEAD, fontSize: 22 }}>To scan tickets, this page needs your camera.</h2>
              <p style={SUB}>Tap Start camera, then tap Allow.</p>
              <button type="button" style={BTN} onClick={p.startCamera} data-testid="door-cam-start">{CAMERA_START_LABEL}</button>
            </>
          ) : (
            <>
              <h2 style={{ ...HEAD, fontSize: 22 }}>{p.tries > 1 ? CAMERA_STILL_BLOCKED : 'The camera is blocked for this page.'}</h2>
              <ol data-testid="door-cam-steps" style={{ fontSize: 16, paddingLeft: 22 }}>{steps.map((t) => <li key={t}>{t}</li>)}</ol>
              <p style={SUB}>{CAMERA_INAPP_LINE}</p>
              <button type="button" style={BTN} onClick={p.startCamera} data-testid="door-cam-retry">{CAMERA_RETRY_LABEL}</button>
            </>
          )}
          <p style={SUB}>No camera? Type the code below, or <button type="button" style={LINKBTN} onClick={p.openList} data-testid="door-cam-openlist">open tonight&rsquo;s list</button>.</p>
        </section>
      )}
      <div data-testid="door-camera" data-cam={cam} style={{ display: helpShown ? 'none' : 'block', position: 'relative', margin: '20px 16px 0', height: shown ? 140 : 280, borderRadius: 20, overflow: 'hidden', background: '#f6f1ec', border: `1px solid ${LINE}` }}>
        <video ref={p.video} playsInline muted aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        {cam === 'on' ? (
          !shown && <p style={{ position: 'absolute', left: 0, right: 0, bottom: 14, textAlign: 'center', margin: 0, fontSize: 20, fontWeight: 700, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,.7)' }}>Point at a ticket</p>
        ) : (
          <div style={{ position: 'relative', padding: 20, textAlign: 'center' }}>
            <p data-testid="door-cam-words" style={{ ...SUB, color: INK }}>{CAMERA_WORDS[cam as 'ask']}</p>
            {(cam === 'none' || cam === 'failed') && <button type="button" style={BTN} onClick={p.startCamera} data-testid="door-cam-retry">{CAMERA_RETRY_LABEL}</button>}
          </div>
        )}
      </div>
      <div style={PAD} aria-live="polite">
        {p.busy ? <div style={CARD} data-testid="door-checking"><h2 style={{ ...HEAD, fontSize: 22 }}>Checking&hellip;</h2></div>
          : shown ? <ResultCardV2 shown={shown} act={p.act} seat={seat} />
          : <CodeBoxV2 inputRef={p.codeInput} busy={p.busy} onCode={p.onCode} shortCodes={p.shortCodes} />}
        {!helpShown && <button type="button" style={QUIET} onClick={p.openList} data-testid="door-find-name">Find by name</button>}
      </div>
    </>
  );
}

export interface ListFaceV2Props {
  list: { data?: DoorList; isPending: boolean; isError: boolean; refetch: () => unknown; isFetching: boolean };
  shown: ShownV2 | null; cam: CameraState; busy: boolean; codeInput: RefObject<HTMLInputElement>; onCode: (c: TypedCode) => void; act: (a: NextAction) => void; seriesId: string;
  shortCodes: boolean; pendingId: string | null; onCheckIn: (id: string) => void; notAllowed: boolean; retryCamera: () => void; recheck: () => void; rechecking: boolean; recheckNote: string | null; seat: boolean;
}

export function ListFaceV2(p: ListFaceV2Props) {
  const { list, shown, seat, shortCodes, busy } = p;
  const [q, setQ] = useState('');
  const searchId = useId();
  const rows = list.data?.rows;
  const term = q.trim().toLowerCase();
  const hits = useMemo(() => (term ? (rows ?? []).filter((r) => (r.firstName ?? '').toLowerCase().includes(term)) : rows ?? []), [rows, term]);
  const loadedAt = list.data ? londonClock(new Date(list.data.loadedAt).toISOString()) : null;
  const card = (testId: string, title: string, note: string, btn: ReactNode) => (
    <div style={PAD}><div style={CARD} data-testid={testId}><h2 style={{ ...HEAD, fontSize: 22 }}>{title}</h2><p style={SUB}>{note}</p>{btn}</div></div>
  );
  const back = <button type="button" style={QUIET} onClick={() => p.act('scan')}>Back to scanning</button>;
  const top = (
    <>
      {shown?.kind === 'no_signal' && <div style={BANNER} role="status" data-testid="door-offline-banner">NO SIGNAL &mdash; codes cannot be checked right now.{loadedAt ? ` This list was loaded at ${loadedAt}.` : ''} Find the name below, then scan again when signal is back.</div>}
      {shown?.kind === 'too_many_attempts' && shown.from !== 'list' && !(list.isError && !list.data) && <div style={BANNER} role="status" data-testid="door-paused-banner">{RESULT_TABLE.too_many_attempts.sub(null)}. Find the name below and tap Check in.</div>}
      {shown && shown.from === 'list' && shown.kind !== 'no_signal' && <div style={PAD}><ResultCardV2 shown={shown} act={p.act} seat={seat} /></div>}
      {cameraDead(p.cam) && (
        <div style={PAD}>
          <p data-testid="door-cam-dead" style={SUB}>{CAMERA_WORDS[p.cam as 'denied']}</p>
          {(p.cam === 'none' || p.cam === 'failed') && <button type="button" style={BTN} onClick={p.retryCamera} data-testid="door-cam-retry">{CAMERA_RETRY_LABEL}</button>}
          <CodeBoxV2 inputRef={p.codeInput} busy={busy} onCode={p.onCode} shortCodes={shortCodes} />
        </div>
      )}
    </>
  );
  if (list.isPending) return <>{top}{card('door-list-loading', 'Loading tonight\u2019s list\u2026', 'One moment. You can go back to scanning.', back)}</>;
  if (list.isError && !list.data) return <>{top}{card('door-list-error', 'Could not load tonight\u2019s list', 'Check the signal, then try again. Scanning still works when it is back.', <button type="button" style={BTN} onClick={() => void list.refetch()} disabled={list.isFetching}>Try again</button>)}</>;
  const d = list.data!;
  if (d.result === 'not_allowed' || p.notAllowed) return <div style={PAD}><ResultCardV2 shown={{ kind: 'not_allowed', c: null }} act={p.act} recheck={p.recheck} rechecking={p.rechecking} recheckNote={p.recheckNote} seat={seat} /></div>;
  if (d.result === 'wrong_night') return <>{top}{card('door-list-no-night', 'No night of this event is on now', 'Every night of this event has ended, so there is no list to check.', back)}</>;
  if (!rows?.length) return <>{top}<EmptyV2 seat={seat} seriesId={p.seriesId} /></>;
  return (
    <>
      {top}
      <BigCount counts={d.inCount != null && d.totalCount != null ? { in: d.inCount, total: d.totalCount } : null} />
      <div style={PAD}>
        <label htmlFor={searchId} style={{ display: 'block', fontSize: 16, color: MUTED, marginBottom: 8 }}>Search first name{d.totalCount != null ? ` (${d.totalCount} tickets tonight)` : ''}</label>
        <input id={searchId} type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" data-testid="door-search" style={{ width: '100%', minHeight: 52, padding: '0 14px', border: `1px solid ${LINE}`, borderRadius: 15, fontSize: 17, fontFamily: 'inherit', boxSizing: 'border-box' }} />
        <p data-testid="door-list-note" style={SUB}>{counterText(d.inCount, d.totalCount)} &middot; A&ndash;Z &middot; first name only. One row per ticket; &times;2 means an order of 2.{shortCodes ? ' When the person is at the door, tap Check in on their row.' : ' Read only: to check someone in, scan or type their code.'}</p>
        {shortCodes && busy && <p data-testid="door-row-why" style={SUB}>Checking the last ticket&hellip; wait for the answer.</p>}
        {d.truncated && <p data-testid="door-truncated" style={SUB}>Showing the first 500 tickets. Search to find a name further down.</p>}
      </div>
      {hits.length ? (
        <ul data-testid="door-list" style={{ listStyle: 'none', margin: '12px 0 0', padding: 0 }}>
          {hits.map((r) => (
            <li key={r.ticketId} data-testid="door-row" style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '6px 16px', borderTop: `1px solid ${LINE}`, fontSize: 17 }}>
              <span style={{ flex: 1, minWidth: 0 }}>{r.firstName ?? 'No name given'}{r.typeName && <small style={{ display: 'block', fontSize: 14, color: MUTED }}>{r.typeName}</small>}</span>
              <span aria-label={r.quantity ? `order of ${r.quantity}` : undefined} style={{ color: MUTED }}>{r.quantity ? <>&times;{r.quantity}</> : null}</span>
              {shortCodes && !r.checkedInAt ? (
                <button type="button" data-testid="door-row-checkin" aria-disabled={busy ? 'true' : undefined} aria-label={`Check in ${r.firstName ?? 'no name given'}`} onClick={() => { if (!busy) p.onCheckIn(r.ticketId); }}
                  style={{ minHeight: 44, minWidth: 96, padding: '0 14px', border: `1px solid ${LINE}`, borderRadius: 15, background: '#fff', color: ACC, fontSize: 16, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer' }}>
                  {p.pendingId === r.ticketId ? <>Checking&hellip;</> : 'Check in'}
                </button>
              ) : <span data-testid="door-row-status" style={{ minWidth: 64, textAlign: 'right', fontWeight: r.checkedInAt ? 700 : 400, color: r.checkedInAt ? '#1f7a3d' : MUTED }}>{r.checkedInAt ? 'In' : 'Not in'}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <div style={PAD}><div style={CARD} data-testid="door-no-match">
          <h2 style={{ ...HEAD, fontSize: 22 }}>No one called &ldquo;{q.trim()}&rdquo; on the list</h2>
          <p data-testid="door-no-match-next" style={SUB}>Check the spelling, or search just the first letters. If they have a ticket code, scan it or type it on the Scan tab.</p>
          <button type="button" style={QUIET} onClick={() => setQ('')}>Clear search</button>
        </div></div>
      )}
    </>
  );
}
