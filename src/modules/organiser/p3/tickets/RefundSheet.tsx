import { useEffect, useId, useRef, useState } from 'react';
import { refundOrder } from '../../tickets/ticketsApi';
import {
  NOT_SWITCHED_ON,
  buyerFirstAndCode,
  dayWord,
  endsRefundPress,
  newRefundRequestId,
  orderLine,
  orderTag,
  orderTagFor,
  partialRefundDone,
  refundAmount,
  formatPence,
  penceOf,
  refundReasonMessage,
  refundAmountError,
  refundMaybeSent,
  refundPartQuestion,
  refundQuestion,
  shortRef,
  type Order,
} from '../../tickets/ticketModel';
import { TONE_CLASS } from './model';
import { askedLabel } from './RequestsBlock';
import { StackSheet } from './StackSheet';
import { useR4Look } from '../r4/r4Look';

type Mode = 'all' | 'part';

// ---- Slice 2 B4 (flag ticketOrdersV2): plain refund words. Flag off never reads these. ----
export const STRIPE_KEEPS = 'Stripe keeps its payment fee.';
export const STRIPE_SAID_NO = 'Stripe said no. Nothing was refunded. Try again, or check the payment in Stripe.';
export const NO_ANSWER = 'No answer. The refund may not have gone through. Tap Refund again to check.';

/** What the buyer gets and what Stripe keeps. The figure is the one the sheet already shows (never a new sum). */
export const refundBodyV2 = (o: Pick<Order, 'quantity' | 'bookingFeePence' | 'totalPence' | 'refundedPence'>, mode: Mode, validPence: number | null): string => {
  const left = refundAmount(o);
  if (mode === 'all') {
    const what = o.bookingFeePence > 0 ? 'booking fee included' : 'the ticket price';
    const door = o.quantity === 1 ? 'The ticket stops working at the door.' : `The ${o.quantity} tickets stop working at the door.`;
    return `The buyer gets back ${formatPence(left)}, ${what}. ${STRIPE_KEEPS} ${door}`;
  }
  if (validPence === null) return `The buyer gets back the amount you enter. ${STRIPE_KEEPS} Their tickets stay valid.`;
  // The whole remainder typed as a part: the server decides what happens to the tickets, so promise nothing.
  if (validPence >= left) return `The buyer gets back ${formatPence(validPence)}. ${STRIPE_KEEPS}`;
  return `The buyer gets back ${formatPence(validPence)}, the ticket price. ${STRIPE_KEEPS} Their tickets stay valid.`;
};

/** Why a refund did not start, in words. Network failures arrive as reason null (invokeEdge). */
export const refundFailV2 = (out: { kind: 'not_configured' } | { kind: 'failed'; reason: string | null }): string => {
  if (out.kind === 'not_configured') return NOT_SWITCHED_ON;
  if (out.reason === 'stripe_error') return STRIPE_SAID_NO;
  if (out.reason === null || out.reason === 'network') return NO_ANSWER;
  return refundReasonMessage(out.reason);
};

/** "Asked by the buyer 2 days ago. Refunding closes the request." (the Requests block's day words). */
export const requestLineV2 = (askedAt: string, today: string): string =>
  `${askedLabel(askedAt, today).replace(/^asked/, 'Asked by the buyer')}. Refunding closes the request.`;

/**
 * Confirm, then refund one order (ticket-refund edge function; owner / manager only).
 * Opens OVER the Tickets sheet; the order summary says WHICH order before the tap.
 * "Refund all remaining" (the default) sends today's whole-refund body, no amount; "Refund part
 * of it" sends an amount with a per-press key (Q5: tickets stay valid, the order stays paid).
 */
export function RefundSheet({
  order,
  typeName,
  today,
  onClose,
  onDone,
  onLate,
  onStart,
  onSettled,
  onSent,
  getKeys,
  setKey,
  v2 = false,
  request = null,
  adminFor,
}: {
  order: Order;
  /** The ticket type's name, or null when the event has one type. */
  typeName: string | null;
  today: string;
  onClose: () => void;
  onDone: (announcement: string) => void;
  /** An answer that arrives after the sheet was closed (landed = refund started): the parent shows it. */
  onLate: (text: string, landed: boolean) => void;
  /** The order's refund started (the parent locks its Refund button until the answer). */
  onStart: () => void;
  onSettled: () => void;
  /** Pence the server accepted (the parent counts them until the order row catches up). */
  onSent: (pence: number) => void;
  /**
   * This order's partial presses still waiting for a definite answer: amount (pence) -> request_id.
   * Owned by the parent, so a sheet closed and reopened after a network failure reuses the key
   * for the same amount (the server answers that press, never a second refund). Read only.
   */
  getKeys: () => ReadonlyMap<number, string>;
  /** Hold (key) or drop (null) the key for an amount; the parent makes its Map on the first hold. */
  setKey: (pence: number, key: string | null) => void;
  /** Flag ticketOrdersV2. Falsy = every path exactly as before; the two props below are then never read. */
  v2?: boolean;
  /** The buyer's open refund request for this order, else null. */
  request?: { askedAt: string } | null;
  /** The organiser's name when an admin acts for them (undefined or null = no banner). */
  adminFor?: string | null;
}) {
  const id = useId();
  const r4 = useR4Look();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('all');
  const [amount, setAmount] = useState('');
  const q = refundQuestion(order);
  const amountError = mode === 'part' ? refundAmountError(amount, order) : null;
  const pence = mode === 'part' && !amountError ? penceOf(amount) : null;
  const part = refundPartQuestion(order, pence);
  // An unclear failure left a key held for this order: the last press may have reached Stripe.
  const held = getKeys();
  const heldPence = pence !== null && held.has(pence) ? pence : (held.keys().next().value ?? null);
  const tag = orderTag(order.status);
  const day = dayWord(order.paidAt, today);
  const alive = useRef(true);
  const noteRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => () => { alive.current = false; }, []);
  // The refusal takes focus, so a keyboard or screen-reader user hears it inside the sheet.
  useEffect(() => { if (note) noteRef.current?.focus(); }, [note]);
  // v2: one tap, one request, even when a second tap lands before the disabled button renders.
  const sendingNow = useRef(false);
  const go = async () => {
    if (mode === 'part' && pence === null) return;
    if (v2 && sendingNow.current) return;
    sendingNow.current = true;
    let opts: { amountPence: number; requestId: string } | undefined;
    if (mode === 'part' && pence !== null) {
      // One key per press. A retry of the SAME amount after an unclear failure reuses it; a different
      // amount is a different refund with its own key.
      const key = getKeys().get(pence) ?? newRefundRequestId();
      setKey(pence, key);
      opts = { amountPence: pence, requestId: key };
    }
    setBusy(true);
    setNote(null);
    onStart();
    const out = await refundOrder(order.id, opts);
    sendingNow.current = false;
    onSettled();
    // A definite answer (done, payments off, or one of the refusals the server gives before it touches
    // Stripe) ends that press: the next press of this amount is a new refund. Anything unclear (network,
    // stripe_error, internal_error, an unknown reason) keeps the key, so a retry sends the same one.
    if (opts && endsRefundPress(out.kind, out.kind === 'failed' ? out.reason : null)) setKey(opts.amountPence, null);
    // Closed before the answer: another order's sheet may be open now, so never close it (review r1 F2),
    // and the late words name this order, so they never read as the open one's (review r2 R2).
    const whose = `${buyerFirstAndCode(order)}'s order`;
    if (out.kind === 'ok') {
      if (!opts) {
        onSent(refundAmount(order));
        return alive.current ? onDone('Refund started.') : onLate(`Refund started for ${whose}.`, true);
      }
      const sent = out.value?.amountPence ?? opts.amountPence;
      onSent(sent);
      // The remainder is OUR figure (what this sheet showed less what went back), never the reply's:
      // the order row lags the webhook, and the reply's figure is not subtracted from what is pending.
      const left = Math.max(0, refundAmount(order) - sent);
      const done = partialRefundDone(sent, left, out.value?.clearsBalance ?? false);
      return alive.current ? onDone(done) : onLate(`${whose}: ${done}`, true);
    }
    const text = v2 ? refundFailV2(out) : out.kind === 'not_configured' ? NOT_SWITCHED_ON : refundReasonMessage(out.reason);
    if (!alive.current) return onLate(`Refund for ${whose} did not start. ${text}`, false);
    setBusy(false);
    setNote(text);
  };
  const confirmBlocked = mode === 'part' && pence === null;
  const sending = v2 ? 'Sending\u2026' : 'Refunding\u2026';
  const bodyText = v2 ? refundBodyV2(order, mode, pence) : mode === 'part' ? part.body : q.body;
  const v2Top = v2 && (
    <>
      {adminFor !== undefined && adminFor !== null && (
        <div className="tix-look-admin" role="note" data-testid="tix-refund-admin-banner">Refunding as admin for {adminFor || 'this organiser'}</div>
      )}
      {request && <p className="p3-note" data-testid="tix-refund-request">{requestLineV2(request.askedAt, today)}</p>}
    </>
  );
  const amountField = mode === 'part' && (
    <>
      <label className="p3-field" htmlFor={`${id}-amount`}>Amount to refund (&pound;)</label>
      <input
        id={`${id}-amount`}
        className="p3-in"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        value={amount}
        disabled={busy}
        onChange={(e) => setAmount(e.target.value)}
        aria-invalid={amountError && amount.trim() !== '' ? true : undefined}
        aria-describedby={`${id}-amount-max${amountError ? ` ${id}-amount-err` : ''}`}
        data-testid="tix-refund-amount"
      />
      <p id={`${id}-amount-max`} className="p3-note" data-testid="tix-refund-max">{part.max}</p>
      {amountError && <p id={`${id}-amount-err`} className="p3-note p3-danger-t" data-testid="tix-refund-amount-err">{amountError}</p>}
    </>
  );
  if (r4) {
    // Board R4Refund (organiserR4): the same command and the same answers as below, in the board's layout.
    // The board's "We email them" and "comes out of your next payout" are not said: nothing here backs them.
    const r4Tag = orderTagFor(order);
    const tickets = `${order.quantity} ${order.quantity === 1 ? 'ticket' : 'tickets'}${typeName ? `, ${typeName}` : ''}`;
    return (
      <StackSheet
        title={`Order ${shortRef(order.id)}`.trim()}
        onClose={onClose}
        testId="tix-refund-sheet"
        footer={
          <div className="r4-section">
            <button type="button" className="r4-btn r4-btn-42 r4-btn-danger" onClick={() => void go()} disabled={busy || confirmBlocked} aria-busy={busy || undefined} aria-describedby={confirmBlocked ? `${id}-amount-err` : undefined} data-testid="tix-refund-confirm">
              {busy ? sending : mode === 'part' ? part.confirm : q.confirm}
            </button>
            <button type="button" className="r4-btn r4-btn-42 r4-btn-quiet" onClick={onClose} data-sheet-autofocus data-testid="tix-refund-cancel">Keep the order</button>
            <p className="r4-hint r4-center">Only the owner handles money.</p>
          </div>
        }
      >
        <div className="r4-stack" data-testid="r4-refund">
          {v2Top}
          <div className="r4-card r4-order" data-testid="tix-refund-order">
            <div className="r4-order-body">
              <span className="r4-row-t">{order.buyerName?.trim() || 'A buyer'}</span>
              <span className="r4-row-line">{tickets}</span>
              <span className="r4-order-amt" data-testid="r4-refund-amount">{formatPence(refundAmount(order))}</span>
            </div>
            <span className={`r4-pill r4-pill-${r4Tag.tone === 'live' ? 'ok' : 'grey'}`} data-testid="tix-refund-order-tag">{r4Tag.label}</span>
          </div>
          <p className="r4-refund-body" data-testid="tix-refund-body">{bodyText}</p>
          {amountField}
          <button type="button" className="r4-linkbtn" disabled={busy} onClick={() => { setMode(mode === 'part' ? 'all' : 'part'); setAmount(''); }} aria-pressed={mode === 'part'} data-testid="tix-refund-part">
            {mode === 'part' ? 'Refund all of it instead' : 'Refund part of it instead'}
          </button>
          {note && <p ref={noteRef} tabIndex={-1} role="alert" className="r4-err" data-testid="tix-refund-note">{note}</p>}
          {heldPence !== null && <p className="r4-hint" data-testid="tix-refund-maybe-sent">{refundMaybeSent(heldPence)}</p>}
        </div>
      </StackSheet>
    );
  }
  return (
    <StackSheet
      title={q.title}
      onClose={onClose}
      testId="tix-refund-sheet"
      footer={
        <div className="p3-stack-s">
          <button
            type="button"
            className="p3-btn p3-btn-danger"
            onClick={() => void go()}
            disabled={busy || confirmBlocked}
            aria-busy={busy || undefined}
            aria-describedby={confirmBlocked ? `${id}-amount-err` : undefined}
            data-testid="tix-refund-confirm"
          >
            {busy ? sending : mode === 'part' ? part.confirm : q.confirm}
          </button>
          <button type="button" className="p3-btn p3-btn-line" onClick={onClose} data-sheet-autofocus data-testid="tix-refund-cancel">Keep the order</button>
        </div>
      }
    >
      <div className="p3-stack-s">
        {v2Top}
        <div className="p3-chips" role="group" aria-label="How much to refund" data-testid="tix-refund-mode">
          <button type="button" aria-pressed={mode === 'all'} disabled={busy} onClick={() => setMode('all')} data-testid="tix-refund-all">Refund all remaining</button>
          <button type="button" aria-pressed={mode === 'part'} disabled={busy} onClick={() => setMode('part')} data-testid="tix-refund-part">Refund part of it</button>
        </div>
        <p className="p3-row-t p3-plain" data-testid="tix-refund-body">{bodyText}</p>
        {mode === 'part' && (
          <>
            <label className="p3-field" htmlFor={`${id}-amount`}>Amount to refund (&pound;)</label>
            <input
              id={`${id}-amount`}
              className="p3-in"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={amount}
              disabled={busy}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={amountError && amount.trim() !== '' ? true : undefined}
              aria-describedby={`${id}-amount-max${amountError ? ` ${id}-amount-err` : ''}`}
              data-testid="tix-refund-amount"
            />
            <p id={`${id}-amount-max`} className="p3-note" data-testid="tix-refund-max">{part.max}</p>
            {amountError && <p id={`${id}-amount-err`} className="p3-note p3-danger-t" data-testid="tix-refund-amount-err">{amountError}</p>}
          </>
        )}
        <div className="p3-card p3-inset" data-testid="tix-refund-order">
          <div className="p3-row-s">Order</div>
          <div className="p3-row-t">{orderLine({ ...order, paidAt: null }, today)}{typeName ? ` \u00B7 ${typeName}` : ''}</div>
          <div className="p3-row-tags">
            <span className={TONE_CLASS[tag.tone]} data-testid="tix-refund-order-tag">{tag.label}{day ? ` ${day}` : ''}</span>
          </div>
        </div>
        {note && <p ref={noteRef} tabIndex={-1} role="alert" className="p3-warn" data-testid="tix-refund-note">{note}</p>}
        {heldPence !== null && <p className="p3-note" data-testid="tix-refund-maybe-sent">{refundMaybeSent(heldPence)}</p>}
      </div>
    </StackSheet>
  );
}
