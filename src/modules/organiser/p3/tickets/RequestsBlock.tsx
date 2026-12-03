import { useRef, useState } from 'react';
import { londonDateKey, londonDaysBetweenKeys, parseUtcIso } from '@/lib/londonDate';
import { ORDER_STATUS_WORD } from '../../tickets/ticketStatus';
import { formatPence, type Order } from '../../tickets/ticketModel';
import { declineRefundRequest, type DeclineReason, type RefundRequest } from './requestsApi';

/**
 * Ticketing slice 2, B3 (flag ticketOrdersV2): a dancer's open refund requests above "All orders".
 * Owner only (the caller gates it). Refund opens the SAME Refund sheet the order row uses; Decline
 * only closes the request (no money moves). Words: the one status map (ticketStatus.ts).
 */
export interface RequestsQuery {
  data?: readonly RefundRequest[];
  isError: boolean;
  refetch: () => unknown;
}

const DECLINE_ERR: Record<Exclude<DeclineReason, 'not_open'>, string> = {
  not_allowed: 'You cannot decline this request.',
  network: 'No answer. Try again.',
};

/** "asked today" / "asked 2 days ago", by London calendar day. */
export const askedLabel = (askedAt: string, today: string): string => {
  const d = parseUtcIso(askedAt);
  const days = d ? londonDaysBetweenKeys(londonDateKey(d), today) : 0;
  if (days <= 0) return 'asked today';
  return days === 1 ? 'asked 1 day ago' : `asked ${days} days ago`;
};

export const requestLine = (r: RefundRequest, today: string): string =>
  [`${r.quantity} ${r.quantity === 1 ? 'ticket' : 'tickets'}`, formatPence(r.amountPence), askedLabel(r.askedAt, today)].join(' \u00B7 ');

export function RequestsBlock({ query, orders, canRefundOrder, onRefund, onGone, today, ordersHeading = false }: {
  query: RequestsQuery;
  /** The loaded orders: Refund finds the request's order here. */
  orders: readonly Order[];
  canRefundOrder: (o: Order) => boolean;
  onRefund: (o: Order) => void;
  /** After a decline closed the request: refetch the requests. */
  onGone: () => void;
  today: string;
  /** The orders card below already has its own heading: drop "All orders" (one heading, never two, never zero). */
  ordersHeading?: boolean;
}) {
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [confirming, setConfirming] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());
  const lock = useRef(false);

  if (query.isError) {
    return (
      <div className="tix-look-rq-err" data-testid="tix-requests-error" role="alert">
        <span>Requests did not load. Try again.</span>
        <button type="button" className="tix-look-rq-btn tix-look-rq-line" onClick={() => void query.refetch()} data-testid="tix-requests-retry">Retry</button>
      </div>
    );
  }
  const list = (query.data ?? []).filter((r) => !gone.has(r.requestId));
  if (list.length === 0) return null;

  const decline = async (id: string) => {
    if (lock.current) return;
    lock.current = true;
    setSending(id);
    const out = await declineRefundRequest(id);
    lock.current = false;
    setSending(null);
    setConfirming(null);
    // `in` narrows without strictNullChecks (this repo runs strict: false; `out.ok` alone does not narrow).
    const reason = 'reason' in out ? out.reason : null;
    if (reason === null || reason === 'not_open') {
      setGone((g) => new Set(g).add(id));
      onGone();
      return;
    }
    setErrors((e) => new Map(e).set(id, DECLINE_ERR[reason] ?? 'You can\u2019t do this.'));
  };

  return (
    <div data-testid="tix-requests">
      <p className="tix-look-rq-sec" data-testid="tix-requests-label">Requests ({list.length})</p>
      <ul className="tix-look-rq-card">
        {list.map((r) => {
          const order = orders.find((o) => o.id === r.orderId);
          const why = !order ? 'Open the order below first' : !canRefundOrder(order) ? 'Nothing left to refund on this order.' : null;
          const busy = sending === r.requestId;
          const err = errors.get(r.requestId);
          return (
            <li key={r.requestId} data-testid={`tix-request-${r.requestId}`}>
              <div className="tix-look-rq-rw">
                <div className="tix-look-rq-grow">
                  <div className="tix-look-rq-t">{r.buyerName}</div>
                  <div className="tix-look-rq-s" data-testid="tix-request-line">{requestLine(r, today)}</div>
                </div>
                <span className="tix-look-rq-pill" data-testid="tix-request-tag">{ORDER_STATUS_WORD.pending.label}</span>
              </div>
              {confirming === r.requestId ? (
                <div className="tix-look-rq-rw tix-look-rq-col" data-testid="tix-request-confirm">
                  <p className="tix-look-rq-s">Decline this request? The buyer is not refunded.</p>
                  <div className="tix-look-rq-acts">
                    <button type="button" className="tix-look-rq-btn" disabled={busy} aria-busy={busy || undefined} onClick={() => void decline(r.requestId)} data-testid="tix-request-decline-yes">
                      {busy ? 'Declining\u2026' : 'Decline'}
                    </button>
                    <button type="button" className="tix-look-rq-btn tix-look-rq-line" disabled={busy} onClick={() => setConfirming(null)} data-testid="tix-request-keep">Keep it</button>
                  </div>
                </div>
              ) : (
                <div className="tix-look-rq-rw tix-look-rq-col">
                  <div className="tix-look-rq-acts">
                    <button
                      type="button"
                      className="tix-look-rq-btn"
                      disabled={!!why || sending !== null}
                      aria-describedby={why ? `tix-look-rq-why-${r.requestId}` : undefined}
                      onClick={() => order && onRefund(order)}
                      data-testid="tix-request-refund"
                    >
                      Refund
                    </button>
                    <button
                      type="button"
                      className="tix-look-rq-btn tix-look-rq-line"
                      disabled={sending !== null}
                      onClick={() => { setErrors((e) => { const n = new Map(e); n.delete(r.requestId); return n; }); setConfirming(r.requestId); }}
                      data-testid="tix-request-decline"
                    >
                      Decline
                    </button>
                  </div>
                  {why && <p className="tix-look-rq-s" id={`tix-look-rq-why-${r.requestId}`} data-testid="tix-request-why">{why}</p>}
                  {err && <p className="tix-look-rq-s tix-look-rq-bad" role="alert" data-testid="tix-request-err">{err}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!ordersHeading && <p className="tix-look-rq-sec">All orders</p>}
    </div>
  );
}
