import { useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { fetchNightRefundSummary, refundKeys, refundNight, refundOneOrder, type NightRefundDone, type RefundOrderRow } from '../door/refundData';
import { orgDay } from '../data/home';
import { Strip } from '../app/parts';
import { Sheet } from '../screens/Sheet';
import { fullDate } from '../../shared/dateWords';
import { REFUND_COPY, nameOf, nightDoneText, refundBlockOf } from './r4RefundModel';
import { nightMoneyQueryKey } from './r4MoneyApi';
import { gbp } from './r4MoneyModel';
import './r4NightRefundLook.css';

type Ask = { kind: 'all'; orders: number; pence: number } | { kind: 'one'; order: RefundOrderRow };

/** Words only the event page's look uses (owner mockup ev-c). */
const NIGHT_LOOK_COPY = {
  all: (pence: number) => `${REFUND_COPY.all} ${gbp(pence)}`,
  foot: (n: number) => (n === 1 ? 'All 1 order shows here.' : `All ${n} orders show here.`),
  /** The date also sold free tickets: the server lists only orders with money. */
  footPaid: (n: number) => (n === 1 ? 'All 1 paid order shows here.' : `All ${n} paid orders show here.`),
} as const;

/** Words only the organiser app's look uses. None of them names a button: "Refund everyone" is added only while it is drawn. */
const APP_COPY = {
  started: 'Refunds started.',
  one: (name: string) => `Refund started for ${name}.`,
  again: ' Tap Refund everyone to try again.',
  changed: 'The orders changed since you looked. Nothing was sent.',
  own: (n: number) => `${n} paid ${n === 1 ? 'order' : 'orders'} to refund one by one`,
  payBack: (n: number) => `${n} paid ${n === 1 ? 'order' : 'orders'} to pay back another way`,
  freeFailed: ' Free tickets for this night are not closed yet. Ask us to close them: More, then Help.',
  unclear: 'We could not tell which orders were refunded.',
} as const;

function appDoneText(d: NightRefundDone, list: readonly RefundOrderRow[]): Said {
  const free = d.freeFailed ? APP_COPY.freeFailed : '';
  if (d.failed.length === 0) return { text: (d.refunded > 0 ? APP_COPY.started : APP_COPY.unclear) + free, ok: d.refunded > 0 && !d.freeFailed };
  const byId = new Map(list.map((o) => [o.orderId, nameOf(o)]));
  const names = d.failed.map((id) => byId.get(id) ?? nameOf({ firstName: null })).join(', ');
  const some = d.refunded > 0 ? `Refunds started for ${d.refunded} ${d.refunded === 1 ? 'order' : 'orders'}. ` : '';
  return { text: `${some}Not refunded: ${names}.${free}`, ok: false, again: true };
}

/** `again`: orders failed, so the app look adds how to try again while its button is on screen. */
interface Said { text: string; ok: boolean; again?: boolean }

/**
 * Board R4 cancel refund (flag organiserCancelRefund): the block under a cancelled night's numbers. Owner / admin only (server).
 * look 'night' = the event page's cancelled date (flag organiserRefundOnNight): same reads, same refund calls, another look.
 * fallback = what to draw instead when the block draws nothing (loading, not allowed, no paid order) and under the error line.
 * Night look: the server says the date also has free orders (free_orders_to_end), so the fallback is drawn under the
 * block as well (the free guests are reachable only there) and the foot says "paid".
 */
export function R4NightRefund({ seriesId, occurrenceId, date, look, fallback = null, named = false }: {
  seriesId: string; occurrenceId: string; date: string; look?: 'night' | 'app'; fallback?: ReactNode;
  /** look 'app': say which night this is, because the card above is about another one. */
  named?: boolean;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: refundKeys.night(user?.id, seriesId, occurrenceId),
    queryFn: () => fetchNightRefundSummary(seriesId, occurrenceId),
    enabled: !!user?.id,
    retry: 1,
  });
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState(false);
  const going = useRef(false); // a second tap before the re-render must not send twice
  const [sheetErr, setSheetErr] = useState<string | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const app = look === 'app';

  // The app look also says so when there is no signal, and never offers an old list after a re-read failed.
  if (app && !busy && (q.isError || (!q.data && q.fetchStatus === 'paused'))) {
    return (
      <div role="alert" data-testid="r4-refund-error">
        {said && <p className={said.ok ? 'oa-note' : 'oa-note oa-del'} data-testid="r4-refund-said">{said.text}</p>}
        <p className="oa-note">We could not load the refunds for {orgDay(date)}.</p>
        <button type="button" className="oa-pill" disabled={q.isFetching} onClick={() => void q.refetch()}>{REFUND_COPY.retry}</button>
      </div>
    );
  }
  if (q.isError && !q.data) {
    return <><p className="r4-err" role="alert" data-testid="r4-refund-error">{REFUND_COPY.error} <button type="button" className="r4-linkbtn" onClick={() => void q.refetch()}>{REFUND_COPY.retry}</button></p>{fallback}</>;
  }
  // quiet while loading: most cancelled nights have no paid order and draw nothing at all
  if (!q.data) return <>{fallback}</>;
  const b = refundBlockOf(q.data);
  if (!b) return <>{fallback}</>;
  const summary = q.data.kind === 'ok' ? q.data : null;

  const close = () => { if (!busy) { setAsk(null); setSheetErr(null); } };
  // A refusal with a reason sent nothing. No answer at all (network, gateway) may have reached Stripe: say we could
  // not confirm, close the sheet and let the re-read list show what happened before anyone presses again.
  const unclear = (out: { kind: 'not_configured' } | { kind: 'failed'; reason: string | null }) => {
    if (out.kind === 'not_configured') setSheetErr(REFUND_COPY.notConfigured);
    else if (out.reason) setSheetErr(REFUND_COPY.failed);
    else { setAsk(null); setSaid({ text: REFUND_COPY.unsure, ok: false }); }
  };
  const go = async () => {
    if (!ask || going.current) return;
    going.current = true;
    setBusy(true); setSheetErr(null);
    try {
      if (ask.kind === 'all') {
        const list = summary?.orders ?? [];
        const out = await refundNight(seriesId, occurrenceId, { pence: ask.pence, orders: ask.orders });
        if (out.kind === 'changed') {
          // nothing was sent: read the new totals and ask again with them (never re-ask with numbers that did not reload)
          const fresh = await q.refetch();
          if (fresh.isError) { setAsk(null); setSaid({ text: `${REFUND_COPY.changed} ${REFUND_COPY.error}`, ok: false }); return; }
          const s = fresh.data?.kind === 'ok' ? fresh.data : null;
          if (s && s.nightCancelled && s.ordersToRefund > 0) setAsk({ kind: 'all', orders: s.ordersToRefund, pence: s.penceToRefund });
          else setAsk(null);
          setSheetErr(REFUND_COPY.changed);
          if (!s || s.ordersToRefund === 0) setSaid({ text: app ? APP_COPY.changed : REFUND_COPY.changed, ok: false });
          return;
        }
        if (out.kind === 'ok') { setSaid((app ? appDoneText : nightDoneText)(out.value, list)); setAsk(null); }
        else unclear(out);
      } else {
        const out = await refundOneOrder(ask.order.orderId);
        if (out.kind === 'ok') { setSaid({ text: (app ? APP_COPY.one : REFUND_COPY.doneOne)(nameOf(ask.order)), ok: true }); setAsk(null); }
        else unclear(out);
      }
      // Every night of this event: an order on several cancelled nights is listed under each of them.
      void qc.invalidateQueries({ queryKey: refundKeys.night(user?.id, seriesId, occurrenceId).slice(0, 3) });
      void qc.invalidateQueries({ queryKey: nightMoneyQueryKey(user?.id ?? null, seriesId) });
    } finally {
      going.current = false;
      setBusy(false);
    }
  };

  const sheetEl = ask && (
    <Sheet title={ask.kind === 'all' ? REFUND_COPY.askAll(ask.orders, ask.pence) : REFUND_COPY.askOne(ask.order)} onClose={close} locked={busy}>
      <div className={look === 'night' ? 'r4-stack r4-sheet rn-sheet' : 'r4-stack r4-sheet'} data-testid="r4-refund-sheet">
        {ask.kind === 'one' && ask.order.mixedNights && <p className="r4-sub">{REFUND_COPY.askOneMixed}</p>}
        {sheetErr && <p className="r4-err" role="alert" data-testid="r4-refund-sheet-error">{sheetErr}</p>}
        <button type="button" className="r4-btn r4-btn-danger" disabled={busy} onClick={() => void go()} data-testid="r4-refund-go">{REFUND_COPY.go}</button>
        <button type="button" className="r4-btn r4-btn-quiet" disabled={busy} onClick={close} data-testid="r4-refund-keep">{REFUND_COPY.keep}</button>
      </div>
    </Sheet>
  );

  // look 'app' = the organiser app (prototype/organiser-app event-cancelled*): one line, one button, the question
  // under it. An order that also covers other nights, or has no Stripe record, is not part of "everyone", so it
  // keeps its own row; only the first has a Refund (there is no card payment to send back on the second). The server lists only orders with money, so with none left the refunds have started.
  if (app) {
    const n = summary?.ordersToRefund ?? 0;
    const paid = `${n} paid ${n === 1 ? 'order' : 'orders'}`;
    const own = b.rows.filter((r) => r.canRefund && (!b.allOn || r.order.mixedNights || r.order.noStripe));
    const byHand = own.filter((r) => !r.order.noStripe).length;
    // Just sent: the numbers on hand are the old ones until the list is read again.
    const old = !!said?.ok && q.isFetching;
    const open = (a: Ask) => { setSaid(null); setSheetErr(null); setAsk(a); };
    return (
      <section aria-label={REFUND_COPY.title} data-testid="r4-refund">
        {named && <small className="oa-lab" data-testid="r4-refund-night">CANCELLED, {orgDay(date).toUpperCase()}</small>}
        {said && <p className={said.ok ? 'oa-note' : 'oa-note oa-del'} role="status" data-testid="r4-refund-said">{said.text}{said.again && b.allOn && APP_COPY.again}</p>}
        {said?.ok && <Strip text={said.text} />}
        {!ask && !old && b.allOn && summary && (
          <>
            <p className="oa-note oa-hot" data-testid="r4-refund-line">{paid} to refund, {gbp(summary.penceToRefund)}</p>
            <button type="button" className="oa-go" disabled={q.isFetching} onClick={() => open({ kind: 'all', orders: n, pence: summary.penceToRefund })} data-testid="r4-refund-all">Refund everyone</button>
          </>
        )}
        {!ask && !old && !b.allOn && own.length > 0 && <p className="oa-note oa-hot" data-testid="r4-refund-line">{byHand > 0 ? APP_COPY.own(byHand) : APP_COPY.payBack(own.length)}</p>}
        {!ask && !b.allOn && own.length === 0 && !said && <p className="oa-note" data-testid="r4-refund-line">{APP_COPY.started}</p>}
        {ask && (
          <div className="oa-sheet" data-testid="r4-refund-sheet">
            <small className="oa-lab">{ask.kind === 'all' ? 'REFUND EVERYONE?' : REFUND_COPY.askOne(ask.order).toUpperCase()}</small>
            <p className="oa-note">{ask.kind === 'all' ? `${ask.orders} paid ${ask.orders === 1 ? 'order' : 'orders'}, ${gbp(ask.pence)}, go back to the buyers. Stripe keeps its payment fee.` : ask.order.mixedNights ? REFUND_COPY.askOneMixed : 'The whole order is refunded.'}</p>
            {sheetErr && <p className="oa-note oa-del" role="alert" data-testid="r4-refund-sheet-error">{sheetErr}</p>}
            <button type="button" className="oa-go" disabled={busy} onClick={() => void go()} data-testid="r4-refund-go">{busy ? 'Sending\u2026' : ask.kind === 'all' ? 'Refund everyone' : REFUND_COPY.go}</button>
            <button type="button" className="oa-pill" disabled={busy} onClick={close} data-testid="r4-refund-keep">Not now</button>
          </div>
        )}
        {!ask && !old && own.map((r) => (
          <div key={r.order.orderId} className="oa-card" data-testid="r4-refund-row">
            <b>{r.name}</b><span>{[r.tickets, r.amount].filter(Boolean).join(', ')}</span>{r.note && <small>{r.note}</small>}
            {!r.order.noStripe && <button type="button" className="oa-pill" disabled={q.isFetching} onClick={() => open({ kind: 'one', order: r.order })} data-testid="r4-refund-one">{REFUND_COPY.one}</button>}
          </div>
        ))}
      </section>
    );
  }

  if (look === 'night') {
    // after a success, the green note says it all: no line, no button while nothing is left or the list is re-read
    const head = !(said?.ok && (!b.allOn || q.isFetching));
    // the server's count, never a sum here: sold counts paid orders only while the list also holds refunded ones
    const freeToo = (summary?.freeOrdersToEnd ?? 0) > 0;
    return (
      <>
      <section className="rn" aria-label={REFUND_COPY.title} data-testid="r4-refund">
        {said && <p className={said.ok ? 'rn-ok' : 'rn-err'} role="status" data-testid="r4-refund-said">{said.text}</p>}
        {head && <p className="rn-line" data-testid="r4-refund-line">{b.line}</p>}
        {head && b.allOn && summary && (
          <button type="button" className="rn-all" data-testid="r4-refund-all"
            onClick={() => { setSaid(null); setSheetErr(null); setAsk({ kind: 'all', orders: summary.ordersToRefund, pence: summary.penceToRefund }); }}>{NIGHT_LOOK_COPY.all(summary.penceToRefund)}</button>
        )}
        {b.rows.length > 0 && (
          <ul className="rn-list" data-testid="r4-refund-list">
            {b.rows.map((r) => (
              <li key={r.order.orderId} className="rn-row" data-testid="r4-refund-row">
                <span className="rn-body">
                  <span className="rn-name">{r.name}</span>
                  <span className="rn-sub">{r.canRefund ? [r.tickets, r.amount].filter(Boolean).join(', ') : r.tickets}</span>
                  {r.note && <span className="rn-sub rn-note">{r.note}</span>}
                </span>
                {!r.canRefund
                  ? <span className="rn-done" data-testid="r4-refund-done">{REFUND_COPY.refunded}</span>
                  : !r.order.noStripe && <button type="button" className="rn-one" data-testid="r4-refund-one" onClick={() => { setSaid(null); setSheetErr(null); setAsk({ kind: 'one', order: r.order }); }}>{REFUND_COPY.one}</button>}
              </li>
            ))}
          </ul>
        )}
        {b.rows.length > 0 && <p className="rn-foot" data-testid="r4-refund-foot">{(freeToo ? NIGHT_LOOK_COPY.footPaid : NIGHT_LOOK_COPY.foot)(b.rows.length)}</p>}
        {sheetEl}
      </section>
      {freeToo && fallback}
      </>
    );
  }

  return (
    <section className="r4-section" aria-label={REFUND_COPY.title} data-testid="r4-refund">
      <h2 className="r4-label" data-testid="r4-refund-title">{REFUND_COPY.night(fullDate(date))}</h2>
      <div className="r4-card r4-refund-head">
        <p className="r4-row-t" data-testid="r4-refund-line">{b.line}</p>
        {b.allOn && summary && (
          <button type="button" className="r4-btn r4-btn-42" data-testid="r4-refund-all"
            onClick={() => { setSaid(null); setSheetErr(null); setAsk({ kind: 'all', orders: summary.ordersToRefund, pence: summary.penceToRefund }); }}>{REFUND_COPY.all}</button>
        )}
      </div>
      {said && <p className={said.ok ? 'r4-note' : 'r4-err'} role="status" data-testid="r4-refund-said">{said.text}</p>}
      {b.rows.length > 0 && (
        <ul className="r4-card r4-guest-list" data-testid="r4-refund-list">
          {b.rows.map((r) => (
            <li key={r.order.orderId} className="r4-guest-row" data-testid="r4-refund-row">
              <span className="r4-row-body">
                <span className="r4-row-t">{r.name}</span>
                <span className="r4-row-line">{[r.tickets, r.amount].filter(Boolean).join(', ')}</span>
                {r.note && <span className="r4-row-line">{r.note}</span>}
              </span>
              {!r.canRefund
                ? <span className="r4-mut" data-testid="r4-refund-done">{REFUND_COPY.refunded}</span>
                : !r.order.noStripe && <button type="button" className="r4-chip r4-chip-44" data-testid="r4-refund-one" onClick={() => { setSaid(null); setSheetErr(null); setAsk({ kind: 'one', order: r.order }); }}>{REFUND_COPY.one}</button>}
            </li>
          ))}
        </ul>
      )}
      {sheetEl}
    </section>
  );
}
