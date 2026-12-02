import { Link, useNavigate } from 'react-router-dom';
import { eventLock } from '../../shared/eventState';
import { WorkspaceGate } from '../screens/EventPage';
import { useManagedTypes, useSeriesTypes, useSummary } from '../tickets/data';
import { P3_PATHS } from '../shell/paths';
import { flags } from '@/lib/featureFlags';
import { ticketListRows, type ListDate, type TicketListRow } from './ticketListModel';
import './ticketList.css';

export type TicketListState =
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
}


/** The new tickets list (screen 1 of the mockup). Pure view: every state is a prop. */
export function TicketListView({ seriesName, backTo, state, readOnly, onOpen, onAdd }: TicketListViewProps) {
  return (
    <div className="tix3" data-testid="tix3-page">
      <div className="tix3-top">
        <Link to={backTo} className="tix3-back" data-testid="tix3-back">&larr; Back</Link>
        <h1 className="tix3-title" data-testid="tix3-title">Tickets</h1>
        <div className="tix3-sub" data-testid="tix3-sub">{seriesName}</div>
      </div>
      <div className="tix3-body">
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
              <p className="tix3-empty" data-testid="tix3-empty">
                {readOnly ? 'This event had no tickets.' : 'No tickets yet. Add your first one and people can buy it.'}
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
            {!readOnly && <button type="button" className="tix3-btn" onClick={onAdd} data-testid="tix3-add">Add a ticket</button>}
          </>
        )}
      </div>
    </div>
  );
}

/** Route element for events/:seriesId/tickets while switch ticketEditorV3 is on. */
export function TicketList() {
  return <WorkspaceGate>{(ws) => <Loaded seriesId={ws.series.id} name={ws.series.name ?? ''} orgId={ws.organiserIds?.[0]} dates={ws.dates ?? []} ended={eventLock(ws.series.lifecycle_status) !== null} />}</WorkspaceGate>;
}

function Loaded({ seriesId, name, orgId, ended, dates }: { seriesId: string; name: string; orgId: string | undefined; ended: boolean; dates: readonly ListDate[] }) {
  const nav = useNavigate();
  // money=false: this list shows no revenue, so owner and manager read the same counts-only answer.
  const types = useSeriesTypes(orgId, seriesId, false);
  const summary = useSummary(orgId, false);
  const managed = useManagedTypes(seriesId, flags.ticketEarlyBird);
  const base = `${P3_PATHS.event(seriesId)}/tickets`;
  let state: TicketListState;
  if (types.isError) state = { kind: 'error', onRetry: () => { void types.refetch(); } };
  else if (!types.isSuccess || !types.data) state = { kind: 'loading' };
  else {
    const sales = summary.data?.ok ? summary.data.types : undefined;
    state = { kind: 'ready', rows: ticketListRows(types.data, sales, managed.data?.types, { eventEnded: ended, earlyFlag: flags.ticketEarlyBird, dates }) };
  }
  // B2 adds the new editor; until then both taps go to the stub.
  return <TicketListView seriesName={name} backTo={P3_PATHS.event(seriesId)} state={state} readOnly={ended} onOpen={() => nav(`${base}/new`)} onAdd={() => nav(`${base}/new`)} />;
}

/** "Coming soon" stub, only routed while the switch is on. */
export function TicketListSoon() {
  return <WorkspaceGate>{(ws) => (
    <div className="tix3" data-testid="tix3-soon">
      <div className="tix3-top"><Link to={`${P3_PATHS.event(ws.series.id)}/tickets`} className="tix3-back">&larr; Tickets</Link><h1 className="tix3-title">Coming soon</h1></div>
      <div className="tix3-body"><p className="tix3-empty">The new ticket editor is on its way.</p></div>
    </div>
  )}</WorkspaceGate>;
}
