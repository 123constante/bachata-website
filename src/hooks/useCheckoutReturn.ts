import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Back from Stripe without paying (hunt_w3_b33_fixed). cancel_url is this page plus ?tickets=cancelled, a fresh
 * load with the ticket sheet closed, so the PAGE handles it: drop the marker from the address (a reload or a
 * copied link never says it again), forget the unpaid order's reference, and open the sheet. The sheet then
 * says so (useCancelledNote) and gives the held tickets back (useReleaseOnReturn).
 * This file loads with the event page: keep the checkout code out of its imports.
 */
export const CANCELLED_PARAM = 'tickets';
/** ?tickets=signed-in: back from the link in a buyer's sign-in email (B46). Opens the sheet, nothing was cancelled. */
export const SIGNED_IN_VALUE = 'signed-in';
/** /auth/callback?mode=: that same link. Records the terms and goes back to the tickets, never to the profile questions. */
export const TICKETS_CALLBACK_MODE = 'tickets';
const isCancelled = (search: string) => new URLSearchParams(search).get(CANCELLED_PARAM) === 'cancelled';

// The marker is gone from the address before the lazy sheet mounts, so the page keeps the fact for it.
let cancelledHere = false;

/** `ready` = the page knows its night; `open` opens the sheet, or does nothing when the night cannot be sold. */
export function useCheckoutReturn(open: () => void, ready: boolean): void {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  // A ref: nothing renders from it. The effect below runs after this one in the same commit, so it sees it.
  const waiting = useRef(false);

  useEffect(() => {
    const q = new URLSearchParams(search);
    if (isCancelled(search)) {
      cancelledHere = true;
      // That checkout was not paid: never show its reference on a later thank-you page.
      import('@/modules/tickets/orderStorage').then((m) => m.forgetOrderRef()).catch(() => undefined);
    } else if (q.get(CANCELLED_PARAM) !== SIGNED_IN_VALUE) return;
    q.delete(CANCELLED_PARAM);
    const rest = q.toString();
    navigate(`${pathname}${rest ? `?${rest}` : ''}${hash}`, { replace: true, preventScrollReset: true });
    waiting.current = true;
  }, [pathname, search, hash, navigate]);

  useEffect(() => {
    if (!waiting.current || !ready) return;
    waiting.current = false;
    open();
  }, [search, ready, open]);

  useEffect(() => () => { cancelledHere = false; }, []);
}

/** For the sheet: true for the one opening that follows a cancelled checkout. */
export function useCancelledNote(): boolean {
  const { search } = useLocation();
  const [cancelled] = useState(() => cancelledHere || isCancelled(search));
  useEffect(() => () => { cancelledHere = false; }, []);
  return cancelled;
}
