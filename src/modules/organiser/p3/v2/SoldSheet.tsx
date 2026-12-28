import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { effectiveRole } from '../../shared/effectiveRole';
import { canRefund, formatCount, formatPence, refundable, shortRef, withPendingRefund, type MemberRole, type Order, type PendingRefund, type TicketType } from '../../tickets/ticketModel';
import type { SummaryResult } from '../../tickets/ticketsApi';
import { organiserOfSeries, useSeriesOrders } from '../tickets/data';
import { useP3Home } from '../data/useP3Data';
import { RefundSheet } from '../tickets/RefundSheet';
import { buildReport, csvFileName, downloadWhy, guestListCsv } from '../tickets/salesReportModel';
import { doorKeys, fetchDoorList } from '../door/data';
import { P3_PATHS } from '../shell/paths';
import { V2Sheet } from './V2Sheet';
import './nightHub.css';

const STEP = 50;
const COUNTED = ['paid', 'refunded', 'disputed'];

/** Tickets sold on ONE night for one type: the summary's nights[] entry, else (a one-off, or a night-tied type) the type total. */
function soldHere(
  type: Pick<TicketType, 'id' | 'occurrenceId'>,
  sales: { ticketsSold: number; nights?: { occurrenceId: string; ticketsSold: number }[] } | undefined,
  occurrenceId: string | null,
): number {
  if (!sales) return 0;
  if (occurrenceId === null) return sales.ticketsSold;
  const n = sales.nights?.find((x) => x.occurrenceId === occurrenceId);
  if (n) return n.ticketsSold;
  return type.occurrenceId === occurrenceId ? sales.ticketsSold : 0;
}

/** The one count for the Sold square AND the pop-up. */
export function soldForNight(types: readonly TicketType[], summary: SummaryResult | undefined, occurrenceId: string | null): number {
  const sales = new Map((summary?.ok ? summary.types : []).map((t) => [t.id, t]));
  return types.reduce((n, t) => n + soldHere(t, sales.get(t.id), occurrenceId), 0);
}

type View = 'main' | 'report';

/** "Maria Santos" -> "Maria S." (first name and the first letter of the last one). */
export function buyerShort(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Buyer';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** One stable buyer order: newest order first (paidAt), then order id. Same list in, same list out, every load. */
export function sortBuyers<T extends { id: string; paidAt: string | null }>(list: readonly T[]): T[] {
  const at = (o: T) => (o.paidAt ? Date.parse(o.paidAt) || 0 : 0);
  return [...list].sort((a, b) => at(b) - at(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function SoldSheet({ orgId, seriesId, eventName, occurrenceId, nightDate, today, types, summary, say, onClose }: {
  orgId: string | undefined;
  seriesId: string;
  eventName: string;
  /** null = a one-off (every type counts) */
  occurrenceId: string | null;
  nightDate: string;
  today: string;
  types: readonly TicketType[];
  summary: SummaryResult | undefined;
  /** The page's toast: a refund answer is shown there, also after this pop-up closed. */
  say: (text: string) => void;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const homeQ = useP3Home();
  // The role is known only once the home read answered: until then nobody sees the team view by mistake.
  const { isAdmin } = useIsAdmin();
  const roleKnown = isAdmin || (!homeQ.isPending && !(homeQ.isError && !homeQ.data));
  const role: MemberRole | null = roleKnown ? effectiveRole({ isAdmin }, organiserOfSeries(homeQ.data, seriesId)?.org.role) : null;
  const owner = canRefund(role);
  const [view, setView] = useState<View>('main');
  const [find, setFind] = useState('');
  const [shown, setShown] = useState(STEP);
  const [refunding, setRefunding] = useState<string | null>(null);
  const [inFlight, setInFlight] = useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = useState<ReadonlyMap<string, PendingRefund>>(new Map());
  const keys = useRef(new Map<string, Map<number, string>>());
  // Weekly: orders carry no night, so only night-tied types have a buyer list; a one-off lists every type.
  const listed = useMemo(() => types.filter((t) => occurrenceId === null || t.occurrenceId === occurrenceId), [types, occurrenceId]);
  const sold = soldForNight(types, summary, occurrenceId);
  const salesBy = new Map((summary?.ok ? summary.types : []).map((t) => [t.id, t]));
  const exactMoney = types.every((t) => occurrenceId === null || t.occurrenceId === occurrenceId || soldHere(t, salesBy.get(t.id), occurrenceId) === 0);
  const money = listed.reduce((n, t) => n + (salesBy.get(t.id)?.grossPence ?? 0), 0);
  const q = useSeriesOrders(orgId, seriesId, listed.map((t) => t.id), roleKnown, owner);
  const orders = useMemo(() => sortBuyers((q.data ?? []).filter((o) => COUNTED.includes(o.status))), [q.data]);
  const tonight = nightDate === today;
  const door = useQuery({ queryKey: doorKeys.list(user?.id, seriesId), queryFn: () => fetchDoorList(seriesId), enabled: owner && tonight && !!user?.id, staleTime: 15_000, retry: 0 });
  const doorOk = door.data && door.data.result === 'ok' ? door.data : null;
  const typeName = new Map(types.map((t) => [t.id, t.name]));
  const scan = () => navigate(P3_PATHS.eventDoor(seriesId));

  const shownOrder = (o: Order) => withPendingRefund(o, pending.get(o.id));
  const needle = find.trim().toLowerCase();
  const buyers = owner ? orders.filter((o) => (o.buyerName ?? 'Buyer').toLowerCase().includes(needle)) : [];
  const target = orders.find((o) => o.id === refunding) ?? null;
  const flight = (id: string, on: boolean) => setInFlight((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });

  const download = () => {
    const { csv } = guestListCsv(listed, orders);
    const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = csvFileName(eventName, today);
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  const showMoney = owner && exactMoney;
  const tiles = (
    <div className="sold-tiles" data-cols={showMoney ? 2 : 1}>
      <div className="sold-tile"><b>{formatCount(sold)}</b>Sold</div>
      {showMoney && <div className="sold-tile"><b>{formatPence(money)}</b>Money</div>}
    </div>
  );
  const scanBtn = <button type="button" className="sold-main" data-testid="sold-scan" onClick={scan}>Scan tickets at the door</button>;
  const body = () => {
    if (q.isError) return <div role="alert" className="sold-why" data-testid="sold-error">Could not load the buyers. <button type="button" className="sold-link" onClick={() => void q.refetch()}>Try again</button></div>;
    if (q.isPending && listed.length > 0) return <p className="sold-why" data-testid="sold-loading">Loading&hellip;</p>;
    if (!owner) {
      return (
        <>
          {orders.map((o) => <div key={o.id} className="sold-row"><span>Order {shortRef(o.id)}</span><span className="sold-mute">{plural(o.quantity, 'ticket', 'tickets')}</span></div>)}
          <p className="sold-why">Ticket counts only. The owner sees sales and refunds.</p>
        </>
      );
    }
    const left = buyers.length - shown;
    return (
      <>
        <input type="search" className="sold-find" value={find} placeholder="Find a buyer by name" aria-label="Find a buyer by name" autoComplete="off" data-testid="sold-find" onChange={(e) => { setFind(e.target.value); setShown(STEP); }} />
        {needle !== '' && buyers.length === 0 && <p className="sold-why" data-testid="sold-nobuyer">No buyer with that name.</p>}
        {buyers.length > 0 && (
          <div>
            {buyers.slice(0, shown).map((o) => {
              const can = refundable(shownOrder(o)) && !inFlight.has(o.id);
              const busy = inFlight.has(o.id);
              return (
                <button key={o.id} type="button" className="sold-row" disabled={!can} aria-busy={busy || undefined} data-testid="sold-buyer" onClick={() => setRefunding(o.id)}>
                  <span>{buyerShort(o.buyerName)}</span>
                  <span className="sold-mute">{busy ? 'Refunding\u2026' : `${plural(o.quantity, 'ticket', 'tickets')}${can ? ' \u203a' : o.refundedPence > 0 ? ' \u00b7 Refunded' : ''}`}</span>
                </button>
              );
            })}
            {needle === '' && buyers.length > 0 && left <= 0 && <p className="sold-why" data-testid="sold-all">{buyers.length === 1 ? '1 buyer shows here.' : `All ${buyers.length} buyers show here.`}</p>}
          </div>
        )}
        {left > 0 && <button type="button" className="sold-ghost" data-testid="sold-more" onClick={() => setShown((n) => n + STEP)}>Show {Math.min(STEP, left)} more buyers</button>}
      </>
    );
  };

  const report = buildReport(listed, orders);
  const why = downloadWhy(report);
  let title = 'Sold';
  let closeWord = 'Close';
  let close = onClose;
  let content;
  if (homeQ.isPending) {
    content = <p className="sold-why" data-testid="sold-role-loading">Loading&hellip;</p>;
  } else if ((homeQ.isError && !homeQ.data)) {
    content = <div role="alert" className="sold-why" data-testid="sold-role-error">Could not load this. <button type="button" className="sold-link" onClick={() => void homeQ.refetch()}>Try again</button></div>;
  } else if (view === 'report' && owner) {
    title = 'Sales report';
    closeWord = 'Back';
    close = () => setView('main');
    content = (
      <>
        <div className="sold-rep">
          {report.rows.map((r) => (
            <div key={r.typeId} className="sold-rep-type">
              <b>{r.name}</b>
              <span>{formatCount(r.sold)} sold &middot; {formatCount(r.refundedTickets)} refunded &middot; {formatCount(r.remaining)} left of {formatCount(r.capacity)}</span>
              <span>Taken {formatPence(r.grossPence)} &middot; Refunded {formatPence(r.refundedPence)} &middot; Net {formatPence(r.netPence)}</span>
            </div>
          ))}
          {doorOk && doorOk.inCount !== null && doorOk.totalCount !== null && <span className="sold-checkedin" data-testid="sold-checkedin">{formatCount(doorOk.inCount)} of {formatCount(doorOk.totalCount)} checked in</span>}
        </div>
        <button type="button" className="sold-ghost" data-testid="sold-download" disabled={why !== null} onClick={download}>Download guest list</button>
        {why && <p className="sold-why">{why}</p>}
      </>
    );
  } else {
    content = (
      <>
        {tiles}
        {scanBtn}
        {owner && <button type="button" className="sold-ghost sold-report" data-testid="sold-report" onClick={() => setView('report')}>Sales report and guest list</button>}
        {body()}
      </>
    );
  }
  return (
    <>
      {/* The Refund sheet sits in the page frame (z-index 60), under this pop-up (70): hide the pop-up while refunding (its state stays). */}
      <V2Sheet open={!(owner && target)} title={title} onClose={close} closeWord={closeWord} className="sold-sheet">
        <div className="sold" data-testid="sold-sheet">{content}</div>
      </V2Sheet>
      {owner && target && (
        <RefundSheet
          order={shownOrder(target)}
          typeName={typeName.get(target.typeId) ?? null}
          today={today}
          onClose={() => setRefunding(null)}
          onLate={(text, landed) => { say(text); if (landed) void q.refetch(); }}
          onStart={() => flight(target.id, true)}
          onSettled={() => flight(target.id, false)}
          onSent={(p) => setPending((m) => { const n = new Map(m); const prev = n.get(target.id); n.set(target.id, { base: target.refundedPence, pence: (prev && prev.base === target.refundedPence ? prev.pence : 0) + p }); return n; })}
          getKeys={() => keys.current.get(`${target.id}:${target.refundedPence}`) ?? new Map()}
          setKey={(p, k) => {
            const id = `${target.id}:${target.refundedPence}`;
            const m = keys.current.get(id) ?? new Map<number, string>();
            if (k === null) m.delete(p); else m.set(p, k);
            keys.current.set(id, m);
          }}
          onDone={(text) => { setRefunding(null); say(text); void q.refetch(); }}
        />
      )}
    </>
  );
}
