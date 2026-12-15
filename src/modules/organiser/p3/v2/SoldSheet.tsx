import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { canRefund, formatCount, formatPence, refundable, shortRef, withPendingRefund, type MemberRole, type Order, type PendingRefund, type TicketType } from '../../tickets/ticketModel';
import type { SummaryResult } from '../../tickets/ticketsApi';
import { useSeriesOrders } from '../tickets/data';
import { RefundSheet } from '../tickets/RefundSheet';
import { buildReport, csvFileName, downloadWhy, guestListCsv } from '../tickets/salesReportModel';
import { doorKeys, fetchDoorList } from '../door/data';
import { P3_PATHS } from '../shell/paths';
import { V2Sheet } from './V2Sheet';
import './nightHub.css';

const STEP = 50;
const COUNTED = ['paid', 'refunded', 'disputed'];

/** Tickets sold on ONE night for one type: the summary's nights[] entry, else (a one-off, or a night-tied type) the type total. */
export function soldHere(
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

type View = 'main' | 'report' | 'who';

export function SoldSheet({ role, orgId, seriesId, eventName, occurrenceId, nightDate, today, types, summary, onClose }: {
  role: MemberRole | null | undefined;
  orgId: string | undefined;
  seriesId: string;
  eventName: string;
  /** null = a one-off (every type counts) */
  occurrenceId: string | null;
  nightDate: string;
  today: string;
  types: readonly TicketType[];
  summary: SummaryResult | undefined;
  onClose: () => void;
}) {
  const owner = canRefund(role);
  const navigate = useNavigate();
  const { user } = useAuth();
  const [view, setView] = useState<View>('main');
  const [find, setFind] = useState('');
  const [shown, setShown] = useState(STEP);
  const [refunding, setRefunding] = useState<string | null>(null);
  const [pending, setPending] = useState<ReadonlyMap<string, PendingRefund>>(new Map());
  const keys = useRef(new Map<string, Map<number, string>>());
  // Weekly: orders carry no night, so only night-tied types have a buyer list; a one-off lists every type.
  const listed = useMemo(() => types.filter((t) => occurrenceId === null || t.occurrenceId === occurrenceId), [types, occurrenceId]);
  const sold = soldForNight(types, summary, occurrenceId);
  const salesBy = new Map((summary?.ok ? summary.types : []).map((t) => [t.id, t]));
  const exactMoney = types.every((t) => occurrenceId === null || t.occurrenceId === occurrenceId || soldHere(t, salesBy.get(t.id), occurrenceId) === 0);
  const money = listed.reduce((n, t) => n + (salesBy.get(t.id)?.grossPence ?? 0), 0);
  const q = useSeriesOrders(orgId, seriesId, listed.map((t) => t.id), true, owner);
  const orders = useMemo(() => (q.data ?? []).filter((o) => COUNTED.includes(o.status)), [q.data]);
  const tonight = nightDate === today;
  const door = useQuery({ queryKey: doorKeys.list(user?.id, seriesId), queryFn: () => fetchDoorList(seriesId), enabled: owner && tonight && !!user?.id, staleTime: 15_000, retry: 0 });
  const doorOk = door.data && door.data.result === 'ok' ? door.data : null;
  const typeName = new Map(types.map((t) => [t.id, t.name]));
  const scan = () => navigate(P3_PATHS.eventDoor(seriesId));

  const shownOrder = (o: Order) => withPendingRefund(o, pending.get(o.id));
  const needle = find.trim().toLowerCase();
  const buyers = owner ? orders.filter((o) => (o.buyerName ?? 'Buyer').toLowerCase().includes(needle)) : [];
  const target = orders.find((o) => o.id === refunding) ?? null;

  const download = () => {
    const { csv } = guestListCsv(listed, orders);
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = csvFileName(eventName, today);
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  const tiles = (
    <div className="sold-tiles" data-cols={owner && sold > 0 && exactMoney ? 2 : 1}>
      <div className="sold-tile"><b>{formatCount(sold)}</b>Sold</div>
      {owner && sold > 0 && exactMoney && <div className="sold-tile"><b>{formatPence(money)}</b>Money</div>}
    </div>
  );
  const scanBtn = <button type="button" className="sold-main" data-testid="sold-scan" onClick={scan}>Scan tickets at the door</button>;
  const body = () => {
    if (q.isError) return <div role="alert" className="sold-note" data-testid="sold-error">Could not load the buyers. <button type="button" className="sold-link" onClick={() => void q.refetch()}>Try again</button></div>;
    if (q.isPending && listed.length > 0) return <p className="sold-note" data-testid="sold-loading">Loading&hellip;</p>;
    if (!owner) {
      return (
        <>
          {orders.map((o) => <div key={o.id} className="sold-row"><span>Order {shortRef(o.id)}</span><span className="sold-mute">{o.quantity} {o.quantity === 1 ? 'ticket' : 'tickets'}</span></div>)}
          <p className="sold-note">Ticket counts only. The owner sees sales and refunds.</p>
        </>
      );
    }
    const left = buyers.length - shown;
    return (
      <>
        <input type="search" className="sold-find" value={find} placeholder="Find a buyer by name" aria-label="Find a buyer by name" autoComplete="off" data-testid="sold-find" onChange={(e) => { setFind(e.target.value); setShown(STEP); }} />
        {buyers.length === 0 && <p className="sold-note" data-testid="sold-nobuyer">No buyer with that name.</p>}
        {buyers.slice(0, shown).map((o) => {
          const can = refundable(shownOrder(o));
          return (
            <button key={o.id} type="button" className="sold-row" disabled={!can} data-testid="sold-buyer" onClick={() => setRefunding(o.id)}>
              <span>{o.buyerName ?? 'Buyer'}</span>
              <span className="sold-mute">{o.quantity} {o.quantity === 1 ? 'ticket' : 'tickets'}{can ? ' ›' : o.refundedPence > 0 ? ' · Refunded' : ''}</span>
            </button>
          );
        })}
        {left > 0 && <button type="button" className="sold-ghost" data-testid="sold-more" onClick={() => setShown((n) => n + STEP)}>Show {Math.min(STEP, left)} more buyers</button>}
      </>
    );
  };

  const report = buildReport(listed, orders);
  const why = downloadWhy(report);
  let title = 'Sold';
  let content;
  if (view === 'report' && owner) {
    title = 'Sales report';
    content = (
      <>
        {report.rows.map((r) => (
          <div key={r.typeId} className="sold-rep">
            <b>{r.name}</b>
            <span>{formatCount(r.sold)} sold &middot; {formatCount(r.refundedTickets)} refunded &middot; {formatCount(r.remaining)} left of {formatCount(r.capacity)}</span>
            <span>Taken {formatPence(r.grossPence)} &middot; Refunded {formatPence(r.refundedPence)} &middot; Net {formatPence(r.netPence)}</span>
          </div>
        ))}
        {doorOk && doorOk.inCount !== null && doorOk.totalCount !== null && <p className="sold-note" data-testid="sold-checkedin">{formatCount(doorOk.inCount)} of {formatCount(doorOk.totalCount)} checked in</p>}
        <button type="button" className="sold-ghost" data-testid="sold-download" disabled={why !== null} onClick={download}>Download guest list</button>
        {why && <p className="sold-note">{why}</p>}
        <button type="button" className="sold-link" onClick={() => setView('main')}>&lsaquo; Back</button>
      </>
    );
  } else if (view === 'who' && doorOk) {
    title = 'Who is in';
    const inN = doorOk.inCount ?? doorOk.rows.filter((r) => r.checkedInAt).length;
    content = (
      <>
        <div className="sold-tiles" data-cols={2}><div className="sold-tile"><b>{inN}</b>In</div><div className="sold-tile"><b>{Math.max(0, (doorOk.totalCount ?? doorOk.rows.length) - inN)}</b>Still to arrive</div></div>
        {doorOk.rows.map((r) => <div key={r.ticketId} className="sold-row"><span>{r.firstName ?? 'Guest'}</span><span className="sold-mute">{r.typeName ?? ''}</span></div>)}
        {scanBtn}
        <button type="button" className="sold-link" onClick={() => setView('main')}>&lsaquo; Back</button>
      </>
    );
  } else if (sold === 0) {
    content = <div className="sold-tiles" data-cols={1} data-testid="sold-zero"><div className="sold-tile"><b>0</b>Sold</div></div>;
  } else {
    content = (
      <>
        {tiles}
        {scanBtn}
        {owner && tonight && doorOk && <button type="button" className="sold-ghost sold-pri" data-testid="sold-who" onClick={() => setView('who')}>See who is in</button>}
        {owner && <button type="button" className="sold-ghost" data-testid="sold-report" onClick={() => setView('report')}>Sales report and guest list</button>}
        {body()}
      </>
    );
  }
  return (
    <>
      <V2Sheet open title={title} onClose={onClose} closeWord="Close">
        <div className="sold" data-testid="sold-sheet">{content}</div>
      </V2Sheet>
      {owner && target && (
        <RefundSheet
          order={shownOrder(target)}
          typeName={typeName.get(target.typeId) ?? null}
          today={today}
          onClose={() => setRefunding(null)}
          onLate={() => { void q.refetch(); }}
          onStart={() => undefined}
          onSettled={() => undefined}
          onSent={(p) => setPending((m) => { const n = new Map(m); const prev = n.get(target.id); n.set(target.id, { base: target.refundedPence, pence: (prev && prev.base === target.refundedPence ? prev.pence : 0) + p }); return n; })}
          getKeys={() => keys.current.get(`${target.id}:${target.refundedPence}`) ?? new Map()}
          setKey={(p, k) => {
            const id = `${target.id}:${target.refundedPence}`;
            const m = keys.current.get(id) ?? new Map<number, string>();
            if (k === null) m.delete(p); else m.set(p, k);
            keys.current.set(id, m);
          }}
          onDone={() => { setRefunding(null); void q.refetch(); }}
        />
      )}
    </>
  );
}
