import { useEffect, useRef, useState } from 'react';
import { londonTodayKey } from '@/lib/londonDate';
import { KitLoading } from '../../ui/StateKit';
import { refundOrder } from '../../tickets/ticketsApi';
import { orgDay } from '../data/home';
import { P3_PATHS } from '../shell/paths';
import { useEventChoice } from '../r4/EventChoice';
import { gbp } from '../r4/r4MoneyModel';
import { askedLabel, DECLINE_ERR } from '../tickets/RequestsBlock';
import { refundFailV2 } from '../tickets/RefundSheet';
import { declineRefundRequest } from '../tickets/requestsApi';
import { Head, LoadError, OwnerOnly } from './parts';
import { useRefundAsks, type OrgAsk } from './useRefundAsks';

const tickets = (n: number) => `${n} ${n === 1 ? 'ticket' : 'tickets'}`;
type Pick = { id: string; what: 'pay' | 'no' };

/** Every open refund ask, answered here: Refund (all that is left on the order) or Decline, each asked twice. */
export function OrgRefundsScreen() {
  const c = useEventChoice();
  const owner = c.page?.role === 'owner';
  const today = c.today || londonTodayKey();
  const { asks, loading, failed, retry, done } = useRefundAsks({ rows: c.rows, today, on: owner });
  const [pick, setPick] = useState<Pick | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [said, setSaid] = useState<string | null>(null);
  // One answer at a time: a second tap before the buttons redraw sends nothing.
  const lock = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const back = <Head title="Refund requests" back="Back" to={P3_PATHS.money} />;
  if (c.loading) return <div className="oa"><KitLoading layout="list" onRetry={c.retry} testId="oa-refunds-loading" /></div>;
  if (c.error && c.rows.length === 0) return <div className="oa" data-testid="oa-refunds">{back}<LoadError onRetry={c.retry} /></div>;
  if (!owner) return <div className="oa" data-testid="oa-refunds">{back}<OwnerOnly /></div>;
  if (asks.length === 0 && failed) return <div className="oa" data-testid="oa-refunds">{back}<LoadError onRetry={retry} /></div>;

  const send = async (a: OrgAsk, what: Pick['what']) => {
    if (lock.current) return;
    lock.current = true;
    setSending(a.requestId); setSaid(null);
    setErrors((e) => { const { [a.requestId]: _drop, ...rest } = e; return rest; });
    let error: string | null = null;
    if (what === 'pay') {
      const out = await refundOrder(a.orderId);
      if (out.kind !== 'ok') error = refundFailV2(out);
    } else {
      const out = await declineRefundRequest(a.requestId);
      // Already closed elsewhere counts as answered.
      const reason = 'reason' in out ? out.reason : null;
      if (reason && reason !== 'not_open') error = DECLINE_ERR[reason];
    }
    lock.current = false;
    if (!error) done(a);
    if (!alive.current) return;
    setSending(null);
    if (error) { const text = error; setErrors((e) => ({ ...e, [a.requestId]: text })); return; }
    setPick(null);
    setSaid(what === 'pay' ? 'Refund started.' : 'Request declined.');
  };

  const busy = sending !== null;
  const nightOf = (a: OrgAsk) => `${a.eventName}, ${orgDay(a.nightDate)}`.toUpperCase();
  return (
    <div className="oa" data-testid="oa-refunds">
      {back}
      {loading && asks.length === 0 && <KitLoading layout="list" onRetry={retry} testId="oa-refunds-loading" />}
      {!loading && asks.length === 0 && <p className="oa-note" data-testid="oa-refunds-empty">Nobody is waiting for money back.</p>}
      {asks.map((a, i) => {
        const night = nightOf(a);
        const head = (i === 0 || nightOf(asks[i - 1]) !== night) && <small className="oa-lab">{night}</small>;
        const open = pick?.id === a.requestId ? pick.what : null;
        const nothing = a.amountPence <= 0;
        const choose = (what: Pick['what']) => { setSaid(null); setPick({ id: a.requestId, what }); };
        return (
          <div key={a.requestId}>
            {head}
            <div className="oa-card oa-left" data-testid="oa-ask">
              <b>{a.buyerName}</b>
              <span>{tickets(a.quantity)} &middot; {gbp(a.amountPence)} &middot; {askedLabel(a.askedAt, today)}</span>
              {open === 'pay' && <small>Refund {a.buyerName}? {a.quantity === 1 ? 'The ticket stops' : 'The tickets stop'} working at the door. Stripe keeps its payment fee.</small>}
              {open === 'no' && <small>Decline this request? The buyer is not refunded.</small>}
              {errors[a.requestId] && <small className="oa-del" role="alert">{errors[a.requestId]}</small>}
              {!open && nothing && <small>Nothing left to refund on this order.</small>}
              {open === 'pay' ? (
                <>
                  <button type="button" className="oa-go" disabled={busy} onClick={() => void send(a, 'pay')} data-testid="oa-refund-yes">{sending === a.requestId ? 'Sending\u2026' : 'Refund'}</button>
                  <button type="button" className="oa-pill" disabled={busy} onClick={() => setPick(null)}>Keep the order</button>
                </>
              ) : open === 'no' ? (
                <>
                  <button type="button" className="oa-pill" disabled={busy} onClick={() => void send(a, 'no')} data-testid="oa-decline-yes">{sending === a.requestId ? 'Declining\u2026' : 'Decline'}</button>
                  <button type="button" className="oa-pill" disabled={busy} onClick={() => setPick(null)}>Keep it</button>
                </>
              ) : (
                <>
                  <button type="button" className="oa-go" disabled={busy || nothing} onClick={() => choose('pay')} data-testid="oa-refund">Refund</button>
                  <button type="button" className="oa-pill" disabled={busy} onClick={() => choose('no')} data-testid="oa-decline">Decline</button>
                </>
              )}
            </div>
          </div>
        );
      })}
      {asks.length > 0 && failed && <p className="oa-note" role="alert">Some nights did not load. <button type="button" className="oa-chip" onClick={retry}>Try again</button></p>}
      {said && <p className="oa-note" role="status">{said}</p>}
    </div>
  );
}
