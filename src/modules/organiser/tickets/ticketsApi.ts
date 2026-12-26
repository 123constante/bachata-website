import { parseCourseDates, type CourseDates } from './coursePresets';
import { supabase } from '@/integrations/supabase/client';
import {
  asStatus,
  num,
  strOrNull,
  type Order,
  type StripeRow,
  type TicketType,
  type TypeSales,
  type UpsertDraft,
} from './ticketModel';
import { parseManage, type ManageResult, type StepCommand } from './priceSteps';

/**
 * The ticketing wire (S3). Reads: ticket_sales_summary_v1, and the member-readable
 * rows of ticket_types / ticket_orders / organiser_stripe_accounts (RLS: owner,
 * manager, contributor). Writes: ticket_type_upsert_v1, ticket_type_set_status_v1,
 * and the stripe-connect-onboard / ticket-refund edge functions. This file is the
 * one place in the area that names the server's organiser key (lint-runtime-
 * architecture allowlist); everything past it is camelCase.
 *
 * The ticketing RPCs and tables are not in the generated types.ts yet, so they go
 * through the area's UntypedRpc boundary (as profileProgress.ts / teamRpcApi.ts do).
 */
type Resp = PromiseLike<{ data: unknown; error: { message: string } | null }>;
type UntypedQuery = {
  select(cols: string): UntypedQuery;
  eq(col: string, v: unknown): UntypedQuery;
  in(col: string, v: readonly unknown[]): UntypedQuery;
  order(col: string, o?: { ascending?: boolean }): UntypedQuery;
  gt(col: string, v: unknown): UntypedQuery;
  limit(n: number): Resp;
  range(from: number, to: number): Resp;
  maybeSingle(): Resp;
} & Resp;
type Untyped = { rpc(fn: string, args?: Record<string, unknown>): Resp; from(table: string): UntypedQuery };
const db = () => supabase as unknown as Untyped;

/** PostgREST answers at most 100 rows a request on this project: page until a short page. */
const PAGE = 100;

export const ticketKeys = {
  all: ['org-tickets'] as const,
  stripe: (organiserId: string | undefined) => ['org-tickets', 'stripe', organiserId] as const,
  summary: (organiserId: string | undefined) => ['org-tickets', 'summary', organiserId] as const,
  types: (organiserId: string | undefined, seriesId: string | undefined) => ['org-tickets', 'types', organiserId, seriesId] as const,
  nightPrices: (occurrenceId: string | undefined) => ['org-tickets', 'night-prices', occurrenceId] as const,
  orders: (organiserId: string | undefined, seriesId: string | undefined) => ['org-tickets', 'orders', organiserId, seriesId] as const,
};

export async function fetchStripeAccount(organiserId: string): Promise<StripeRow | null> {
  const { data, error } = await db()
    .from('organiser_stripe_accounts')
    .select('charges_enabled, payouts_enabled, details_submitted')
    .eq('organiser_id', organiserId)
    .maybeSingle();
  if (error) throw error;
  return (data as StripeRow | null) ?? null;
}

/** Sold per night for one ticket type (ticket_sales_summary_v2 `nights`). Counts only, so money stripping never touches it. */
export interface NightSold { occurrenceId: string; ticketsSold: number }
/** A type's sales plus its per-night counts; `nights` is always set by parseSummary (a v1 answer gives []). */
type SalesWithNights = TypeSales & { nights?: NightSold[] };

/** ok=false carries the server's refusal word (not_authorised) and no rows. */
export interface SummaryResult {
  ok: boolean;
  reason: string | null;
  types: SalesWithNights[];
  /**
   * The server's top-level `money_visible` (Part B): true for an owner seat or platform admin, false for a
   * manager. null = the server did not say (old server) and on every refusal. false always means counts only.
   */
  moneyVisible: boolean | null;
}

/**
 * `money: false` (anyone but the owner, review 1520-r1 F3) or a server `money_visible: false` (Part B): the
 * parse keeps counts only and every pence field is 0 before the result is cached. Defence in depth: an old
 * server may still send the pence.
 */
export const parseSummary = (data: unknown, opts: { money?: boolean } = {}): SummaryResult => {
  const d = (data ?? {}) as { ok?: unknown; reason?: unknown; ticket_types?: unknown; money_visible?: unknown };
  if (d.ok !== true) return { ok: false, reason: typeof d.reason === 'string' ? d.reason : 'unknown', types: [], moneyVisible: null };
  const moneyVisible = typeof d.money_visible === 'boolean' ? d.money_visible : null;
  const raw = Array.isArray(d.ticket_types) ? (d.ticket_types as Record<string, unknown>[]) : [];
  // Fail closed: counts only unless the server says money_visible === true (a missing flag, an old server, is counts only); `money: false` also forces counts.
  const countsOnly = opts.money === false || moneyVisible !== true;
  const rows = countsOnly ? raw.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !/_pence$/.test(k)))) : raw;
  return {
    ok: true,
    reason: null,
    moneyVisible,
    types: rows.map((r) => ({
      nights: (Array.isArray(r.nights) ? (r.nights as Record<string, unknown>[]) : [])
        .filter((n) => n && typeof n.occurrence_id === 'string')
        .map((n) => ({ occurrenceId: String(n.occurrence_id), ticketsSold: num(n.tickets_sold) })),
      id: String(r.id),
      seriesId: String(r.event_series_id),
      name: String(r.name ?? ''),
      status: asStatus(r.status),
      pricePence: num(r.price_pence),
      capacity: num(r.capacity),
      reserved: num(r.reserved_count),
      ticketsSold: num(r.tickets_sold),
      ordersPaid: num(r.orders_paid),
      ordersPending: num(r.orders_pending),
      ordersRefunded: num(r.orders_refunded),
      ordersDisputed: num(r.orders_disputed),
      grossPence: num(r.gross_pence),
      discountsPence: num(r.discounts_pence),
      bookingFeesPence: num(r.booking_fees_pence),
      refundedPence: num(r.refunded_pence),
    })),
  };
};

export async function fetchSalesSummary(organiserId: string, opts: { money: boolean }): Promise<SummaryResult> {
  const { data, error } = await db().rpc('ticket_sales_summary_v2', { p_organiser_id: organiserId });
  if (error) throw error;
  return parseSummary(data, opts);
}

/**
 * A ticket_types row. `reserved` is NOT read from the table (admin review 1793 R3: the raw column drops on a
 * refund, so a seat without money could see one happened). It starts unknown (0, reservedKnown false) and
 * withReserved fills it from ticket_sales_summary_v1, which compensates for non-money seats.
 */
export const parseTypeRow = (r: Record<string, unknown>): TicketType => ({
  id: String(r.id),
  seriesId: String(r.event_series_id),
  occurrenceId: strOrNull(r.occurrence_id),
  name: String(r.name ?? ''),
  pricePence: num(r.price_pence),
  capacity: num(r.capacity),
  reserved: 0,
  reservedKnown: false,
  salesOpenAt: strOrNull(r.sales_open_at),
  salesCloseAt: strOrNull(r.sales_close_at),
  status: asStatus(r.status),
  manualSoldOut: r.manual_sold_out === true,
  kind: typeof r.kind === 'string' ? r.kind : undefined,
});

/**
 * Fill each type's `reserved` from the sales summary. Fail closed: a summary that is missing, not ok, or
 * lacks the type leaves it unknown (reserved 0, reservedKnown false), and every decision on it waits.
 */
export const withReserved = (types: readonly TicketType[], summary: SummaryResult | undefined): TicketType[] => {
  const byId = new Map((summary?.ok ? summary.types : []).map((s) => [s.id, s.reserved]));
  return types.map((t) => {
    const reserved = byId.get(t.id);
    return reserved === undefined ? { ...t, reserved: 0, reservedKnown: false } : { ...t, reserved, reservedKnown: true };
  });
};

/** Never `reserved_count` (see parseTypeRow): the admin repo revokes that column once this ships. */
export const TYPE_COLS =
  'id, event_series_id, occurrence_id, name, price_pence, capacity, sales_open_at, sales_close_at, status, manual_sold_out, kind, created_at';

export async function fetchHasPaidTicket(organiserId: string, seriesIds: readonly string[]): Promise<boolean> {
  const { data, error } = await db()
    .from('ticket_types')
    .select('id')
    .eq('organiser_id', organiserId)
    .in('event_series_id', [...seriesIds])
    .gt('price_pence', 0)
    .limit(1);
  if (error) throw error;
  return Array.isArray(data) && data.length > 0;
}

export async function fetchSeriesTypes(organiserId: string, seriesId: string): Promise<TicketType[]> {
  const out: TicketType[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db()
      .from('ticket_types')
      .select(TYPE_COLS)
      .eq('organiser_id', organiserId)
      .eq('event_series_id', seriesId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
    out.push(...rows.map(parseTypeRow));
    if (rows.length < PAGE) return out;
  }
}

export const parseOrderRow = (r: Record<string, unknown>): Order => ({
  id: String(r.id),
  typeId: String(r.ticket_type_id),
  buyerName: strOrNull(r.buyer_name),
  quantity: num(r.quantity),
  subtotalPence: num(r.subtotal_pence),
  bookingFeePence: num(r.booking_fee_pence),
  totalPence: num(r.total_pence),
  refundedPence: num(r.refunded_pence),
  status: String(r.status ?? ''),
  paidAt: strOrNull(r.paid_at),
});

/** The orders select. Without money (anyone but the owner, slice 2 PQ1) no pence column is asked for. */
export const ORDER_SELECT_MONEY = 'id, ticket_type_id, buyer_name, quantity, subtotal_pence, booking_fee_pence, total_pence, refunded_pence, status, paid_at';
export const ORDER_SELECT_COUNTS = 'id, ticket_type_id, quantity, status, paid_at';

/**
 * Every order of these ticket types, any status (pending / expired ones freeze the price too). No email, no Stripe ids.
 * `money: false` reads counts only: the pence fields parse to 0 and are never shown.
 */
export async function fetchOrders(typeIds: readonly string[], opts: { money?: boolean; organiserId?: string } = {}): Promise<Order[]> {
  if (typeIds.length === 0) return [];
  if (opts.organiserId) {
    // Admin #1384 revokes ticket_orders.status and the money columns from the table, so both reads go through a
    // server reader: owner/admin money -> ticket_orders_for_organiser_v1; counts (manager / contributor seats) ->
    // ticket_order_statuses_for_organiser_v1 (no money keys; pence parse to 0). Until that migration is applied
    // the function does not exist; fall through to the table read below.
    const fn = opts.money === false ? 'ticket_order_statuses_for_organiser_v1' : 'ticket_orders_for_organiser_v1';
    const { data, error } = await db().rpc(fn, { p_organiser_id: opts.organiserId });
    const res = (data ?? {}) as { ok?: unknown; orders?: unknown; reason?: unknown };
    if (!error && res.ok === true && Array.isArray(res.orders)) {
      const wanted = new Set<string>(typeIds);
      return (res.orders as Record<string, unknown>[]).filter((r) => wanted.has(String(r.ticket_type_id))).map(parseOrderRow);
    }
    const code = (error as { code?: string } | null)?.code;
    const missing = !!error && (code === 'PGRST202' || code === '42883');
    if (!missing) throw error ?? new Error(typeof res.reason === 'string' ? res.reason : 'orders_not_allowed');
  }
  const out: Order[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db()
      .from('ticket_orders')
      .select(opts.money === false ? ORDER_SELECT_COUNTS : ORDER_SELECT_MONEY)
      .in('ticket_type_id', typeIds)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
    out.push(...rows.map(parseOrderRow));
    if (rows.length < PAGE) return out;
  }
}

export interface WriteResult {
  ok: boolean;
  reason: string | null;
  /** The ticket type's id when the server echoes the row (ticket_type_upsert_v1's `ticket_type`), else null. */
  id?: string | null;
}
export const writeResult = (data: unknown): WriteResult => {
  const d = (data ?? {}) as { ok?: unknown; reason?: unknown; ticket_type?: { id?: unknown } | null };
  if (d.ok !== true) return { ok: false, reason: typeof d.reason === 'string' ? d.reason : 'unknown' };
  return { ok: true, reason: null, id: strOrNull(d.ticket_type?.id) };
};

/** ticket_type_upsert_v1's payload: every field, since the server overwrites them all on an edit. */
export const upsertPayload = (d: UpsertDraft): Record<string, unknown> => ({
  ...(d.id ? { id: d.id } : {}),
  organiser_id: d.organiserId,
  event_series_id: d.seriesId,
  occurrence_id: d.occurrenceId,
  name: d.name,
  price_pence: d.pricePence,
  capacity: d.capacity,
  sales_open_at: d.salesOpenAt,
  sales_close_at: d.salesCloseAt,
  ...(d.kind === 'course' ? { kind: 'course', valid_from: d.validFrom, valid_to: d.validTo } : {}),
});

export async function upsertTicketType(d: UpsertDraft): Promise<WriteResult> {
  const { data, error } = await db().rpc('ticket_type_upsert_v1', { p_payload: upsertPayload(d) });
  if (error) throw error;
  return writeResult(data);
}

// ---- Price steps (T3, flag ticketPriceStepsEditor; admin #1436) --------------------------

/**
 * ticket_types_manage_v1: base, current price, steps and has_orders for every type of the event the
 * caller can manage. The editor's form is still seeded from fetchSeriesTypes' base price (R3-7), never
 * from a sales-summary row.
 */
export async function fetchManagedTypes(seriesId: string): Promise<ManageResult> {
  const { data, error } = await db().rpc('ticket_types_manage_v1', { p_event_series_id: seriesId });
  if (error) throw error;
  return parseManage(data);
}

/** T5: a saved type's kind and course dates (a plain read; ticket_types_manage_v1 carries neither). */
export async function fetchCourseDates(typeId: string): Promise<CourseDates | null> {
  const { data, error } = await db().from('ticket_types').select('kind, valid_from, valid_to').eq('id', typeId).maybeSingle();
  if (error) throw error;
  return parseCourseDates(data);
}

/** Add (p_step_id null) or move one step. Refusals come back as { ok: false, reason }. */
export async function setPriceStep(cmd: StepCommand): Promise<WriteResult> {
  const { data, error } = await db().rpc('ticket_price_step_set_v1', { ...cmd });
  if (error) throw error;
  return writeResult(data);
}

/** Early bird (flag ticketEarlyBird): set (price + count) or remove (both null) a paid ticket's early tier. */
export async function setEarlyBird(cmd: { p_ticket_type_id: string; p_price_pence: number | null; p_capacity: number | null }): Promise<WriteResult> {
  const { data, error } = await db().rpc('ticket_early_bird_set_v1', { ...cmd });
  if (error) throw error;
  return writeResult(data);
}

export async function removePriceStep(stepId: string): Promise<WriteResult> {
  const { data, error } = await db().rpc('ticket_price_step_remove_v1', { p_step_id: stepId });
  if (error) throw error;
  return writeResult(data);
}

// ---- Per-night ticket price (editor v2 slice 17e; admin #2114) -----------------------------

interface NightPriceTicket {
  ticketTypeId: string;
  name: string;
  /** the base or live step price */
  usualPence: number;
  /** null = this night has no override */
  nightPence: number | null;
  canChange: boolean;
}
export interface NightPrices { ok: boolean; reason: string | null; nightOpen: boolean; tickets: NightPriceTicket[] }

/** Fail closed: anything but ok:true is unknown (no tickets). */
export const parseNightPrices = (data: unknown): NightPrices => {
  const d = (data ?? {}) as { ok?: unknown; reason?: unknown; night_open?: unknown; tickets?: unknown };
  if (d.ok !== true || !Array.isArray(d.tickets)) return { ok: false, reason: typeof d.reason === 'string' ? d.reason : 'unknown', nightOpen: false, tickets: [] };
  return {
    ok: true, reason: null, nightOpen: d.night_open === true,
    tickets: (d.tickets as Record<string, unknown>[]).map((r) => ({
      ticketTypeId: String(r.ticket_type_id),
      name: String(r.name ?? ''),
      usualPence: num(r.usual_price_pence),
      nightPence: r.night_price_pence == null ? null : num(r.night_price_pence),
      canChange: r.can_change === true,
    })),
  };
};

export async function fetchNightPrices(occurrenceId: string): Promise<NightPrices> {
  const { data, error } = await db().rpc('ticket_night_prices_v1', { p_occurrence_id: occurrenceId });
  if (error) throw error;
  return parseNightPrices(data);
}

/** pence null removes the night's override ("Back to the usual prices"). Owner money seat only; refusals come back as { ok: false, reason }. */
export async function setNightPrice(typeId: string, occurrenceId: string, pence: number | null): Promise<WriteResult> {
  const { data, error } = await db().rpc('ticket_night_price_set_v1', { p_ticket_type_id: typeId, p_occurrence_id: occurrenceId, p_price_pence: pence });
  if (error) throw error;
  return writeResult(data);
}

export async function setTicketStatus(id: string, status: string): Promise<WriteResult> {
  const { data, error } = await db().rpc('ticket_type_set_status_v1', { p_id: id, p_status: status });
  if (error) throw error;
  return writeResult(data);
}

// ---- Edge functions (S2, not deployed yet) ------------------------------------------

export type EdgeOutcome<T> = { kind: 'ok'; value: T } | { kind: 'not_configured' } | { kind: 'failed'; reason: string | null };

/**
 * One reading of an edge-function answer: 404 (not deployed) and 503 / not_configured
 * (deployed without Stripe keys) both mean "payments not switched on yet", never a crash.
 */
export const classifyEdge = (status: number | null, body: unknown, strict = false): EdgeOutcome<unknown> => {
  const b = (body ?? {}) as { error?: unknown; reason?: unknown; code?: unknown };
  const word = [b.error, b.reason, b.code].find((v) => typeof v === 'string') as string | undefined;
  // A deployed function's own 404 carries a lowercase reason (not_found); the platform's
  // "function not deployed" 404 carries none (or code NOT_FOUND).
  const ownReason = [b.error, b.reason].find((v) => typeof v === 'string' && /^[a-z_]+$/.test(v)) as string | undefined;
  // strict (money paths): status alone never reads as not_configured. A bare gateway 503 / platform 404 can come
  // after the function reached Stripe, so only a body that says not_configured does.
  if (word === 'not_configured' || (!strict && (status === 503 || (status === 404 && !ownReason)))) return { kind: 'not_configured' };
  if (status === null || (status >= 200 && status < 300)) return { kind: 'ok', value: body };
  return { kind: 'failed', reason: word ?? null };
};

async function invokeEdge(name: string, body: Record<string, unknown>, strict = false): Promise<EdgeOutcome<unknown>> {
  try {
    const { data, error } = await supabase.functions.invoke(name, { body });
    if (!error) return classifyEdge(200, data, strict);
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      const parsed = await ctx.json().catch(() => null);
      return classifyEdge(ctx.status, parsed, strict);
    }
    // FunctionsFetchError / FunctionsRelayError: the network or relay failed; try again.
    return { kind: 'failed', reason: null };
  } catch {
    return { kind: 'failed', reason: null };
  }
}

/**
 * Stripe Connect onboarding for one organiser page. Stripe sends the person back to
 * returnUrl when they finish, or to refreshUrl when the link expired (we start again).
 */
export async function startOnboarding(organiserId: string, returnUrl: string, refreshUrl: string): Promise<EdgeOutcome<string>> {
  const out = await invokeEdge('stripe-connect-onboard', { organiser_id: organiserId, return_url: returnUrl, refresh_url: refreshUrl });
  if (out.kind !== 'ok') return out;
  const url = (out.value as { url?: unknown } | null)?.url;
  return typeof url === 'string' && /^https:\/\//.test(url) ? { kind: 'ok', value: url } : { kind: 'failed', reason: null };
}

/**
 * The ticket-refund body for a partial refund (admin PR #1283): integer pence, plus the per-press
 * idempotency key the function requires with an amount. A whole refund sends `{ order_id }` only.
 */
type PartialRefundRequest = { order_id: string; amount_pence: number; request_id: string };

/** What a partial refund answered. `remainingPence` is null when the reply did not say (never guessed here). */
export interface PartialRefundDone {
  amountPence: number;
  remainingPence: number | null;
  clearsBalance: boolean;
}

/**
 * Refund an order. No opts: the whole remainder (ticket price plus any booking fee), tickets voided,
 * body exactly `{ order_id }` as before. With opts: that amount only, tickets stay valid (Q5).
 * Owner / manager only; the function checks again. Ok is `null` for a whole refund, the partial
 * reply's fields for a partial.
 */
export async function refundOrder(orderId: string, opts?: { amountPence: number; requestId: string }): Promise<EdgeOutcome<PartialRefundDone | null>> {
  const body: { order_id: string } | PartialRefundRequest = opts
    ? { order_id: orderId, amount_pence: opts.amountPence, request_id: opts.requestId }
    : { order_id: orderId };
  const out = await invokeEdge('ticket-refund', body, true);
  if (out.kind !== 'ok') return out;
  const v = (out.value ?? {}) as { ok?: unknown; reason?: string; amount_pence?: unknown; remaining_pence?: unknown; clears_balance?: unknown };
  if (v.ok === false) return { kind: 'failed', reason: v.reason ?? null };
  if (!opts) return { kind: 'ok', value: null };
  const pence = (x: unknown): number | null => (typeof x === 'number' && Number.isInteger(x) && x >= 0 ? x : null);
  return {
    kind: 'ok',
    value: { amountPence: pence(v.amount_pence) ?? opts.amountPence, remainingPence: pence(v.remaining_pence), clearsBalance: v.clears_balance === true },
  };
}

