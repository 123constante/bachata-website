import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  parseCheckoutReply,
  parseOrderStatus,
  UNKNOWN_READING,
  type OrderStatusReading,
  parsePublicTypes,
  availability,
  typesForNight,
  type CheckoutBody,
  type CheckoutResult,
  type PublicTicketType,
} from './ticketCheckoutModel';
import { parsePromoPreview, refusePreview, type PromoPreview } from './promo';
import type { BasketCheckoutBody } from './priceSteps';
import { flags } from '@/lib/featureFlags';
import { attemptAtStripe, attemptId, forgetAttempt, forgetOrderRef, forgetSuperseded, replaceAttempt, returnedAttempt, saveOrderId, settleAttempt, supersededIds } from './orderStorage';

/**
 * The buyer wire (S4; night-aware since S1a). ticket_types_public_v2 is not in the generated types.ts yet,
 * so it goes through an untyped rpc boundary. ticket-checkout is called with fetch
 * (not functions.invoke) so a refusal's JSON body -- its `reason` -- is always read.
 * No Stripe key lives here or anywhere in the Website: the edge function holds it.
 */
type Untyped = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> };

export const publicTicketKeys = {
  /** Keyed on the night too: a series-wide type's stock and close differ per night. */
  types: (seriesId: string | null, occurrenceId: string | null) => ['public-ticket-types', seriesId, occurrenceId] as const,
};

/**
 * A failed request, not the server's answer. `retryLater` keeps the poll loop going
 * (same backoff, same give-up), so one dropped request cannot end the check.
 */
const FAULT_READING: OrderStatusReading = { ...UNKNOWN_READING, retryLater: true };

/**
 * Public read of one order (thank-you page). A normal POST rpc: the function is VOLATILE,
 * never a GET/head call. An odd reply reads as `unknown`; any error (including the RPC not
 * being applied yet) reads as a fault. Both keep the neutral copy. The id goes nowhere else.
 */
export async function readOrderStatus(orderId: string): Promise<OrderStatusReading> {
  try {
    const { data, error } = await (supabase as unknown as Untyped).rpc('ticket_order_public_status_v1', { p_ref: orderId });
    if (error) return FAULT_READING;
    return parseOrderStatus(data);
  } catch {
    return FAULT_READING;
  }
}

/**
 * Types for the night on screen (S1a). With a night, per-night types carry that night's
 * remaining / sold_out / effective close, and nights the server refuses (past, cancelled)
 * answer no rows. With NO night, per-night types answer remaining NULL (parsed needsNight).
 * ticket_types_public_v1 stays callable server-side; the buyer pages no longer call it.
 */
// Defaults to the build flag so every reader of the shared types cache (probe, block, tickets page) reads the same RPC.
export async function fetchPublicTicketTypes(seriesId: string, occurrenceId: string | null, priceSteps: boolean = flags.ticketPriceSteps, earlyBird: boolean = flags.ticketEarlyBird): Promise<PublicTicketType[]> {
  // Back from Stripe unpaid: give the buyer's own hold back. Not awaited, so a stalled release
  // never delays the list; when it succeeds, HOLD_RELEASED makes every reader re-read. Never throws.
  void releaseOnReturn();
  // T4 (flag ticketPriceSteps): v3 = v2 + next_price_pence / next_price_at, ordered by the effective price.
  // Early bird (flag ticketEarlyBird, needs priceSteps): v5 = v4 + regular_price_pence / early_state / early_left.
  const fn = priceSteps ? (earlyBird ? 'ticket_types_public_v5' : 'ticket_types_public_v3') : 'ticket_types_public_v2';
  const { data, error } = await (supabase as unknown as Untyped).rpc(fn, {
    p_event_series_id: seriesId,
    p_occurrence_id: occurrenceId,
  });
  if (error) throw new Error(error.message);
  return parsePublicTypes(data);
}

/**
 * Price an order with a promo code (anon, uses nothing up; checkout re-validates).
 * p_series takes the series id or the public event id. The wire failing reads as
 * `network`, so the field says to check the connection; it never throws.
 */
export async function previewPromo(seriesId: string, typeId: string, quantity: number, code: string, occurrenceId: string | null): Promise<PromoPreview> {
  try {
    const { data, error } = await (supabase as unknown as Untyped).rpc('ticket_promo_preview_v2', {
      p_series: seriesId,
      p_ticket_type: typeId,
      p_quantity: quantity,
      p_code: code,
      p_occurrence_id: occurrenceId,
    });
    if (error) return refusePreview('network');
    return parsePromoPreview(data);
  } catch {
    return refusePreview('network');
  }
}

/** A stalled phone connection must not hold "Working on it" forever. */
const CHECKOUT_TIMEOUT_MS = 20_000;

/** AbortSignal.timeout where the browser has it (Safari < 16 does not), else the same by hand. */
export function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
  const c = new AbortController();
  setTimeout(() => c.abort(new DOMException('timed out', 'TimeoutError')), ms);
  return c.signal;
}

type AnyCheckoutBody = CheckoutBody | BasketCheckoutBody;
type WireReply = { json: unknown; status: number } | { fault: 'not_configured' | 'timeout' | 'network' };

/** One POST to ticket-checkout (buy and release share it). */
async function callCheckout(body: object, timeoutMs: number): Promise<WireReply> {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
  if (!url || !key) return { fault: 'not_configured' };
  let token = key;
  try {
    const { data } = await supabase.auth.getSession();
    token = data.session?.access_token ?? key;
  } catch {
    /* signed out or storage blocked: the publishable key is the documented fallback */
  }
  const send = (bearer: string) =>
    fetch(`${url}/functions/v1/ticket-checkout`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: timeoutSignal(timeoutMs),
    });
  let resp: Response;
  try {
    resp = await send(token);
    // A stale session token is refused by the verify_jwt gateway (401, no reason) BEFORE
    // the function runs, so no order exists yet: buying needs no sign-in, so retry once
    // as a guest with the publishable key. The function itself never answers 401.
    if (resp.status === 401 && token !== key) resp = await send(key);
  } catch (e) {
    // The timeout above fired (TimeoutError, or AbortError from the fallback), or offline.
    // Never resent here: a retry is the buyer's own tap, one POST each. It carries the same
    // checkout_request_id, so an order the server made in the meantime is the one it answers.
    const name = (e as { name?: unknown } | null)?.name;
    return { fault: name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network' };
  }
  return { json: await resp.json().catch(() => null), status: resp.status };
}

export async function postTicketCheckout(body: AnyCheckoutBody, requestId?: string): Promise<CheckoutResult> {
  let wire: object = body;
  if (requestId) {
    const supersedes = supersededIds().filter((x) => x !== requestId);
    wire = { ...body, checkout_request_id: requestId, ...(supersedes.length ? { supersedes_request_ids: supersedes } : {}) };
  }
  const r = await callCheckout(wire, CHECKOUT_TIMEOUT_MS);
  return 'fault' in r ? { kind: 'error', reason: r.fault, message: null } : parseCheckoutReply(r.json, r.status);
}

/** Buy waits for a release, so it gives up sooner than a checkout. */
const RELEASE_TIMEOUT_MS = 5_000;
let releasing: Promise<boolean> | null = null;
/** Checkouts in flight: no release may start alongside one, it would close the session that tap gets back. */
let buying = 0;
/** Window event: a hold was (or may have been) given back. app/root.tsx re-reads the ticket lists. */
const HOLD_RELEASED = 'bc:hold-released';
/** A release that keeps failing stops being asked (the hold then ends by itself). */
const RELEASE_TRIES_KEY = 'bc.ticketReleaseTries';
const RELEASE_MAX_TRIES = 3;

/** Counts one failure per page load. True = this load's first. */
function releaseFailed(attempt: string): boolean {
  try {
    const [id, n, page] = (window.sessionStorage.getItem(RELEASE_TRIES_KEY) ?? '').split(':');
    if (id === attempt && page === String(performance.timeOrigin)) return false;
    const tries = id === attempt ? Number(n) + 1 : 1;
    window.sessionStorage.setItem(RELEASE_TRIES_KEY, `${attempt}:${tries}:${performance.timeOrigin}`);
    // The attempt's id is kept: the same basket still gets the same order back.
    if (tries >= RELEASE_MAX_TRIES) settleAttempt();
    return true;
  } catch {
    return false; // blocked: nothing lasts to a later page load anyway
  }
}

/** A new trip to Stripe gets its own tries. */
function forgetReleaseTries(): void {
  try {
    window.sessionStorage.removeItem(RELEASE_TRIES_KEY);
  } catch {
    /* blocked */
  }
}

/**
 * P698: the buyer is back from Stripe without paying, so close their own unpaid order and free
 * its tickets. Does nothing unless this tab's attempt went to Stripe and came back (never the
 * thanks page, never a free order). One call at a time; every failure is silent (the hold ends
 * by itself). True = released. `restored`: this very page came back from the back-forward cache.
 */
function releaseOnReturn(restored = false): Promise<boolean> {
  if (releasing) return releasing;
  if (buying) return Promise.resolve(false);
  const a = returnedAttempt(restored);
  if (!a) return Promise.resolve(false);
  releasing = callCheckout({ action: 'release_own_hold', order_id: a.orderId, checkout_request_id: a.id }, RELEASE_TIMEOUT_MS)
    .then((r) => {
      if ('fault' in r) {
        // A timeout or lost reply may still have freed the tickets: re-read, once per page load.
        if (releaseFailed(a.id)) window.dispatchEvent(new Event(HOLD_RELEASED));
        return false;
      }
      const b = (r.json && typeof r.json === 'object' ? r.json : {}) as Record<string, unknown>;
      if (b.ok === true && b.released === true) {
        forgetAttempt();
        forgetOrderRef();
        window.dispatchEvent(new Event(HOLD_RELEASED));
        return true;
      }
      // A final no (paid, or no such order): never asked again. The id is kept, so the next tap
      // on a paid order answers checkout_completed instead of buying twice.
      if (b.reason === 'not_releasable' || b.reason === 'not_found' || b.reason === 'invalid_request') settleAttempt();
      else releaseFailed(a.id);
      return false;
    })
    .catch(() => false)
    .finally(() => { releasing = null; });
  return releasing;
}

/** Both buy screens: release on a return from Stripe, then `onReleased` (re-read the ticket list). */
export function useReleaseOnReturn(onReleased: () => void): void {
  const queryClient = useQueryClient();
  const cb = useRef(onReleased);
  useEffect(() => { cb.current = onReleased; });
  useEffect(() => {
    const run = async (restored: boolean) => {
      if (!(await releaseOnReturn(restored))) return;
      // A first read still in flight predates the release, and invalidate alone would join it.
      // Every list, not just this screen's: the cancel stops the others' re-reads too.
      await queryClient.cancelQueries({ queryKey: ['public-ticket-types'] });
      void queryClient.invalidateQueries({ queryKey: ['public-ticket-types'] });
      cb.current();
    };
    void run(false);
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) void run(true); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, [queryClient]);
}

/** checkout_in_progress: the first try is still opening, so ask again with the same id. */
const IN_PROGRESS_WAIT_MS = 1_500;
const IN_PROGRESS_TRIES = 2;

/**
 * P699: the one way both buy screens check out. The same basket keeps one request id over every
 * retry, so a lost reply answers the same order. When the server says that id is spent
 * (request_mismatch, checkout_closed) it is sent once more with a new one. `post` is passed in
 * by the screen (postTicketCheckout).
 */
export async function runCheckout(body: AnyCheckoutBody, post: typeof postTicketCheckout): Promise<CheckoutResult> {
  buying += 1;
  try {
    // A release still on its way would close the very session this tap gets back.
    if (releasing) await releasing;
    return await sendCheckout(body, post);
  } finally {
    buying -= 1;
  }
}

async function sendCheckout(body: AnyCheckoutBody, post: typeof postTicketCheckout): Promise<CheckoutResult> {
  let renewed = false;
  let waits = 0;
  for (;;) {
    const id = attemptId(body);
    const r = await post(body, id);
    if (r.kind === 'redirect') {
      forgetReleaseTries();
      attemptAtStripe(id, r.orderId);
    }
    if (r.kind === 'redirect' || r.kind === 'free') saveOrderId(r.orderId);
    // Answered in full: a later tap is a new order.
    if (r.kind === 'free' || r.kind === 'completed') forgetAttempt();
    if (r.kind === 'redirect' || r.kind === 'free' || r.kind === 'completed') forgetSuperseded();
    if (r.kind !== 'error') return r;
    if (r.reason === 'request_mismatch' || r.reason === 'checkout_closed') {
      replaceAttempt();
      if (renewed) return r;
      renewed = true;
    } else if (r.reason === 'checkout_in_progress' && waits < IN_PROGRESS_TRIES) {
      waits += 1;
      await new Promise((done) => setTimeout(done, IN_PROGRESS_WAIT_MS));
    } else return r;
  }
}

/**
 * TICKET_LEAD_IN_SITE: the one answer to "does this event sell tickets in-site right now?".
 * True when at least one type for the night is buyable (on sale, in its window, stock left).
 * The sticky bar and the buy block both read this, so they cannot disagree. Sold out,
 * not-yet and closed types do not count: nothing could be bought, so the external link
 * stays the way in.
 */
export type SiteBarState = 'buy' | 'quiet' | 'none';

/** Sticky bar state: Buy tickets, a quiet disabled bar (types exist, none buyable), or nothing. */
export function siteBarState(types: PublicTicketType[] | undefined | null, now: Date = new Date()): SiteBarState {
  if (!types || types.length === 0) return 'none';
  return sellsInSite(types, now) ? 'buy' : 'quiet';
}

/**
 * TICKET_LEAD_IN_SITE: "ticketing is live for this night" = our Buy is buyable right now.
 * While true, surfaces hide the organiser's external link (ours leads). `quiet` (sold out,
 * closed, not yet open) and `none` are NOT live, so the external link shows. Decided per
 * night: pass that night's types (the probe already does).
 */
export function ticketingLive(types: PublicTicketType[] | undefined | null, now: Date = new Date()): boolean {
  return siteBarState(types, now) === 'buy';
}

/** Button word for the quiet bar: "Sold out" when every type is gone, else the quiet-bar word. */
export function quietBarButton(types: PublicTicketType[], now: Date = new Date()): string {
  const kinds = types.map((t) => availability(t, now).kind);
  if (kinds.every((k) => k === 'sold_out')) return 'Sold out';
  if (kinds.includes('needs_night')) return 'Choose a night';
  if (kinds.includes('not_yet')) return 'Not yet';
  return 'Closed';
}

/** One in-site type that is buyable right now, as the JSON-LD offer needs it. Price in pounds (types are GBP-only). */
export interface LiveOffer { name: string; price: string }

/** The buyable types for this night. Prices are the wire's own (pence / 100), never a guess. */
export function liveOffers(types: PublicTicketType[] | undefined | null, occurrenceId: string | null, now: Date = new Date()): LiveOffer[] {
  return typesForNight(types ?? [], occurrenceId)
    .filter((t) => availability(t, now).kind === 'buyable')
    .map((t) => ({ name: t.name, price: (t.pricePence / 100).toFixed(2) }));
}

export function sellsInSite(types: PublicTicketType[] | undefined | null, now: Date = new Date(), occurrenceId?: string | null): boolean {
  const list = occurrenceId === undefined ? (types ?? []) : typesForNight(types ?? [], occurrenceId);
  return list.some((t) => availability(t, now).kind === 'buyable');
}
