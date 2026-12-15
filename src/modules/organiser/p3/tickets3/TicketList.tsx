import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { eventLock } from '../../shared/eventState';
import { WorkspaceGate } from '../screens/EventPage';
import { useManagedTypes, useSeriesTypes, useSummary } from '../tickets/data';
import { P3_PATHS } from '../shell/paths';
import { flags } from '@/lib/featureFlags';
import { KitLoading, KitScreen, StateBlock } from '../../ui/StateKit';
import { ticketListRows, type TicketListRow } from './ticketListModel';
import { allNightsCancelled } from '../v2/eventStatusModel';
import { cancelledNightsOf } from '../r4/r4RefundModel';
import { londonTodayKey } from '@/lib/londonDate';
import type { WorkspaceDate } from '../../shared/seriesModel';
import { TicketListRefundDate, TicketListRefunds } from './TicketListRefunds';
import './ticketList.css';

/** The tickets list shows a button for every cancelled date in the lookback (the event page keeps its cap of 3). */
const REFUND_LIST_MAX_NIGHTS = 60;

/** The empty-list words, one copy: the open line is also handed to TicketListRefunds as its `empty` (P468 r2). */
const EMPTY_COPY = { open: 'No tickets yet. Add your first one and people can buy it.', readOnly: 'This event had no tickets.' } as const;

const TicketsEntry = lazy(() => import('../tickets/TicketsEntry').then((m) => ({ default: m.TicketsEntry })));

type TicketListState =
  | { kind: 'loading' }
  | { kind: 'error'; onRetry: () => void }
  | { kind: 'ready'; rows: TicketListRow[] };

export interface TicketListViewProps {
  seriesName: string;
  backTo: string;
  state: TicketListState;
  /** past / ended event: cards are read-only and there is no Add button */
  readOnly?: boolean;
  onOpen?: (id: string) => void;
  onAdd?: () => void;
  /** one line after a save or remove (router state from the editor) */
  notice?: string;
  /** flag on: the one line above the cards (event over, or every date cancelled) */
  hint?: string;
  /** flag on, every date cancelled: no Add button */
  allCancelled?: boolean;
  /** flag on, event over: opens the buyer list */
  onSeeBuyers?: () => void;
  /** flag organiserMatchSelling, event ended: the finished-event look (spec sell-ended) */
  sellEnded?: { hint: string };
  /** flag organiserRefundOnList: the refund rows under the cards */
  refunds?: ReactNode;
}


/** The new tickets list (screen 1 of the mockup). Pure view: every state is a prop. */
export function TicketListView({ seriesName, backTo, state, readOnly, onOpen, onAdd, notice, hint, allCancelled, onSeeBuyers, refunds, sellEnded }: TicketListViewProps) {
  if (sellEnded && state.kind === 'ready' && state.rows.length > 0) return <TicketListSellEnded seriesName={seriesName} rows={state.rows} hint={sellEnded.hint} onSeeBuyers={onSeeBuyers} refunds={refunds} />;
  return (
    <div className="tix3" data-testid="tix3-page">
      <div className="tix3-top">
        <Link to={backTo} className="tix3-back" data-testid="tix3-back">&larr; Back</Link>
        <h1 className="tix3-title" data-testid="tix3-title">Tickets</h1>
        <div className="tix3-sub" data-testid="tix3-sub">{seriesName}</div>
      </div>
      <div className="tix3-body">
        {notice ? <p className="tix3-hint" role="status" data-testid="tix3-notice">{notice}</p> : null}
        {hint ? <p className="tix3-hint" data-testid="tix3-state-hint">{hint}</p> : null}
        {state.kind === 'loading' ? (
          <div data-testid="tix3-loading" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="tix3-card tix3-skel" />)}
          </div>
        ) : state.kind === 'error' ? (
          <div className="tix3-card" role="alert" data-testid="tix3-error">
            <b className="tix3-name">We couldn&rsquo;t load your tickets</b>
            <span className="tix3-detail">Check your connection, then try again.</span>
            <button type="button" className="tix3-btn" onClick={state.onRetry} data-testid="tix3-retry">Retry</button>
          </div>
        ) : (
          <>
            {state.rows.length === 0 ? (
              !readOnly && (refunds || allCancelled) ? null : <p className="tix3-empty" data-testid="tix3-empty">
                {readOnly ? EMPTY_COPY.readOnly : EMPTY_COPY.open}
              </p>
            ) : state.rows.map((r) => {
              const inner = (
                <>
                  <b className="tix3-name">{r.name} <span className={`tix3-pill tix3-pill-${r.word.replace(/\s/g, '-').toLowerCase()}`} title={r.reason} data-testid={`tix3-word-${r.id}`}>{r.word}</span></b>
                  <span className="tix3-detail" data-testid={`tix3-line-${r.id}`}>{r.line}</span>
                  {r.word !== 'On sale' && <span className="tix3-detail" data-testid={`tix3-reason-${r.id}`}>{r.reason}</span>}
                </>
              );
              return readOnly
                ? <div key={r.id} className="tix3-card" data-testid={`tix3-card-${r.id}`}>{inner}</div>
                : <button key={r.id} type="button" className="tix3-card tix3-card-btn" data-testid={`tix3-card-${r.id}`} onClick={() => onOpen?.(r.id)}>{inner}</button>;
            })}
            {refunds}
            {!readOnly && !allCancelled && <button type="button" className="tix3-btn" onClick={onAdd} data-testid="tix3-add">Add a ticket</button>}
            {readOnly && onSeeBuyers && <button type="button" className="tix3-btn" onClick={onSeeBuyers} data-testid="tix3-see-buyers">See who bought</button>}
          </>
        )}
      </div>
    </div>
  );
}

/** Flag organiserMatchSelling + ended event: the finished-event Tickets screen (spec sell-ended). Look only. */
function TicketListSellEnded({ seriesName, rows, hint, onSeeBuyers, refunds }: { seriesName: string; rows: TicketListRow[]; hint: string; onSeeBuyers?: () => void; refunds?: ReactNode }) {
  return (
    <div className="tix3 tix3-se" data-testid="tix3-page">
      <div className="tix3-se-scroll">
        <div className="tix3-se-nav">
          <Link to={P3_PATHS.events} className="tix3-se-link" data-testid="tix3-back">&lsaquo; My events</Link>
          <span className="tix3-se-tag" data-testid="tix3-se-finished">Finished</span>
        </div>
        <div className="tix3-se-head">
          <strong className="tix3-se-title" data-testid="tix3-title">{seriesName}</strong>
          <small className="tix3-se-sub" data-testid="tix3-sub">Tickets</small>
        </div>
        {rows.map((r) => (
          <div key={r.id} className="tix3-se-tk" data-testid={`tix3-card-${r.id}`}>
            <b className="tix3-se-name">{r.name}{' '}<span className="tix3-se-tag" data-testid={`tix3-word-${r.id}`}>Ended</span></b>
            <small className="tix3-se-line" data-testid={`tix3-line-${r.id}`}>{r.line}</small>
          </div>
        ))}
        {refunds}
        <p className="tix3-se-hint" data-testid="tix3-state-hint">{hint}</p>
        {onSeeBuyers && <button type="button" className="tix3-se-main" onClick={onSeeBuyers} data-testid="tix3-see-buyers">See who bought</button>}
      </div>
    </div>
  );
}

/** Route element for events/:seriesId/tickets while switch ticketEditorV3 is on. */
export function TicketList() {
  return <WorkspaceGate>{(ws) => <Loaded seriesId={ws.series.id} name={ws.series.name ?? ''} orgId={ws.organiserIds?.[0]} dates={ws.dates ?? []} ended={eventLock(ws.series.lifecycle_status) !== null} lifecycle={ws.series.lifecycle_status} />}</WorkspaceGate>;
}

function Loaded({ seriesId, name, orgId, ended, dates, lifecycle }: { lifecycle: string; seriesId: string; name: string; orgId: string | undefined; ended: boolean; dates: readonly WorkspaceDate[] }) {
  const nav = useNavigate();
  const [buyers, setBuyers] = useState(false);
  const loc = useLocation();
  const [notice] = useState(() => (loc.state as { tix3Notice?: string } | null)?.tix3Notice);
  // show the notice once: clear it from history state so a refresh or back-forward does not repeat it
  useEffect(() => { if (notice) nav(loc.pathname, { replace: true, state: null }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // money=false: this list shows no revenue, so owner and manager read the same counts-only answer.
  const types = useSeriesTypes(orgId, seriesId, false);
  const summary = useSummary(orgId, false);
  const managed = useManagedTypes(seriesId, flags.ticketEarlyBird);
  const base = `${P3_PATHS.event(seriesId)}/tickets`;
  // flag organiserRefundOnList: cancelled dates (lookback window) whose refund rows sit under the cards. Flag off = [] = no read.
  const [today] = useState(londonTodayKey);
  const refundOn = flags.organiserRefundOnList && flags.organiserTicketing && flags.organiserCancelRefund;
  const refundNights = refundOn ? cancelledNightsOf(dates, today, REFUND_LIST_MAX_NIGHTS) : [];
  // the open date lives in router state (same route), so phone Back closes it too
  const openedId = (loc.state as { tix3Refund?: string } | null)?.tix3Refund;
  const refundNight = openedId ? refundNights.find((n) => n.occurrenceId === openedId) : undefined;
  const pushed = useRef(false);
  const openRefund = (id: string) => { pushed.current = true; nav(loc.pathname, { state: { tix3Refund: id } }); };
  const closeRefund = () => { if (pushed.current) { pushed.current = false; nav(-1); } else nav(loc.pathname, { replace: true, state: null }); };
  const sellEnded = flags.organiserMatchSelling && lifecycle === 'ended';
  let state: TicketListState;
  if (types.isError) state = { kind: 'error', onRetry: () => { void types.refetch(); } };
  else if (!types.isSuccess || !types.data) state = { kind: 'loading' };
  else {
    const sales = summary.data?.ok ? summary.data.types : undefined;
    state = { kind: 'ready', rows: ticketListRows(types.data.filter((t) => t.status !== 'closed'), sales, managed.data?.types, { eventEnded: ended, earlyFlag: flags.ticketEarlyBird, shortClosed: sellEnded, dates }) };
  }
  if (flags.organiserMatchStates) {
    const back = { label: 'Event', onClick: () => nav(P3_PATHS.event(seriesId)) };
    if (state.kind === 'loading') return <KitLoading layout="hero" back={back} onRetry={() => void types.refetch()} testId="tix3-loading" />;
    if (state.kind === 'error') return <KitScreen back={back} testId="tix3-error"><StateBlock kind="error" onRetry={() => void types.refetch()} /></KitScreen>;
  }
  const lockText = eventLock(lifecycle);
  const cancelledAll = flags.organiserMatchEventPage && !ended && (lifecycle === 'cancelled' || allNightsCancelled(dates));
  const hint = !flags.organiserMatchEventPage ? undefined
    : ended ? (lifecycle === 'ended' ? 'This event is over, so its tickets cannot be changed.' : lockText ?? undefined)
    : cancelledAll ? 'Every date is cancelled, so these tickets are not on sale.' : undefined;
  const canSee = (flags.organiserMatchEventPage || sellEnded) && lifecycle === 'ended';
  // P468 r2: the refunds block decides the invite line, since only it knows whether it drew any rows
  const empty = state.kind === 'ready' && state.rows.length === 0 && !ended && !cancelledAll
    ? <p className="tix3-empty" data-testid="tix3-empty">{EMPTY_COPY.open}</p> : undefined;
  if (refundNight) return <TicketListRefundDate seriesId={seriesId} night={refundNight} today={today} onBack={closeRefund} />;
  return <>
    <TicketListView refunds={refundNights.length > 0 ? <TicketListRefunds seriesId={seriesId} nights={refundNights} today={today} onOpen={openRefund} empty={empty} /> : undefined} seriesName={name} backTo={P3_PATHS.event(seriesId)} state={state} readOnly={ended} sellEnded={sellEnded ? { hint: 'This event is over, so its tickets cannot be changed.' } : undefined} hint={sellEnded && state.kind === 'ready' && state.rows.length > 0 ? undefined : hint} allCancelled={cancelledAll} onSeeBuyers={canSee ? () => setBuyers(true) : undefined} notice={notice} onOpen={(id) => nav(`${base}/${id}`)} onAdd={() => nav(`${base}/new`)} />
    {buyers && <Suspense fallback={null}><TicketsEntry seriesId={seriesId} startOn="orders" onOrdersClose={() => setBuyers(false)} /></Suspense>}
  </>;
}
