import { Suspense, useCallback, useEffect, useId, useRef, useState, type ComponentProps } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { londonTodayKey } from '@/lib/londonDate';
import { ticketKeys } from '../../tickets/ticketsApi';
import { setTicketStatuses } from '../../tickets/ticketsBatch';
import {
  NOT_MANAGER,
  NOT_MANAGER_REFUND,
  NOT_OWNER_REFUND,
  COUNTS_ONLY_NOTE,
  externalTicketLine,
  goingCountLine,
  orderTitleFor,
  orderTagFor,
  partRefundedNote,
  canRefund,
  totalsOf,
  formatPence,
  orderLineFor,
  PAYMENTS_WHERE,
  SWITCH_LABEL,
  buyerRulesLine,
  canManage,
  canSetUpPayouts,
  connectBlock,
  OPEN_STRIPE_LABEL,
  connectReturnBanner,
  CONNECT_START_ERROR_SHOWN,
  countsLine,
  eventStartOf,
  leftOf,
  moveBlock,
  orderTag,
  priceLabel,
  reasonMessage,
  refundable,
  refundableByStatus,
  withPendingRefund,
  type PendingRefund,
  switchMove,
  PAUSED_NOTE,
  type MoveContext,
  type Order,
  type TicketStatus,
  type TicketType,
  type TypeSales,
} from '../../tickets/ticketModel';
import type { HomeOrganiser } from '../../shared/selfServeApi';
import type { HomeSeriesFull } from '../../shared/homeModel';
import { organiserOfSeries, useManagedTypes, useP3Home, useRefundRequests, useSeriesGoing, useSeriesOrders, useSeriesTicketLink, useSeriesTypes, useStartOnboarding, useStripe, useSummary } from './data';
import { earlyBirdOf, ticketEarlyBird, type EarlyBirdView } from './earlyBird';
import { CONNECT_RETURN_EVERY_MS, CONNECT_RETURN_FOR_MS, useConnectReturn } from './connectReturn';
import { P3_TICKET_PATHS } from './paths';
import {
  PREVIEW_ORDERS,
  TONE_CLASS,
  addWhy,
  draftFor,
  eventDateLine,
  hasOrdersOf,
  noOrdersText,
  seeAllLabel,
  shownOrders,
  stripeNudgeV2On,
  ticketsRowOf,
  type TypeDraft,
} from './model';
import { RefundSheet } from './RefundSheet';
import { StackSheet, refocusTop } from './StackSheet';
import { ReasonText, SellingElsewhere, TypeSheet } from './TypeSheet';
import { useGatedCopy } from '../onboarding/gate';
import { flags } from '@/lib/featureFlags';
import { RequestsBlock } from './RequestsBlock';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { effectiveRole } from '../../shared/effectiveRole';
import { useEventWorkspace } from '../../shared/runCommands';
import { fetchOrganiserPages } from '../../events/programmeSeriesApi';
import { lazyWithRetry } from '@/lib/lazyWithRetry';

// Promo codes ride in their own chunk: nothing added to the Tickets sheet's first load.
const PromoSection = lazyWithRetry(() => import('./promo/PromoSection'));

const SalesReport = lazyWithRetry(() => import('./SalesReport').then((m) => ({ default: m.SalesReport })));

/**
 * The event page's Tickets entry (W-T, mockup C): a row under Status that opens ONE tall
 * sheet (ticket types, then the latest two orders with See all; the orders view has Back).
 * The add / edit sheet and the Refund sheet open OVER it. The add / edit draft is held
 * here, above every sheet, so a re-render or a refetch never resets it.
 */
/**
 * `startOn: 'orders'` (R4 Tickets' Who bought) opens straight on the orders list; `onOrdersClose` then runs when it
 * closes, so the caller can close its own sheet too. Without them: exactly as before.
 */
export function TicketsEntry({ seriesId, startOn, onOrdersClose }: { seriesId: string; startOn?: 'orders'; onOrdersClose?: () => void }) {
  const home = useP3Home();
  const found = organiserOfSeries(home.data, seriesId);
  const { isAdmin, isPending: adminPending } = useIsAdmin();
  // An admin counts as owner; on an event they do not run, the page and event come from the event itself.
  const lent = useAdminEntry(isAdmin && !home.isPending && !found ? seriesId : undefined);
  if (home.isPending || lent.loading || (!found && !!home.data && adminPending)) {
    return (
      <div className="p3-card p3-status-row" data-testid="tix-row-loading">
        <span className="p3-grow"><span className="p3-row-t">Tickets</span><span className="p3-row-s"> &middot; Loading&hellip;</span></span>
      </div>
    );
  }
  // Not one of the person's pages (home_v1 lists owner / manager pages): no ticket entry to offer.
  const entry = found ?? lent.entry;
  if (!entry) return null;
  const role = effectiveRole({ isAdmin }, found?.org.role);
  return <Entry org={role ? { ...entry.org, role } : entry.org} realRole={found?.org.role ?? null} series={entry.series} startOn={startOn} onOrdersClose={onOrdersClose} />;
}

/** The ticket screen's page and event for an admin who does not run the event (organiser_home_v1 lists only the caller's own). */
function useAdminEntry(seriesId: string | undefined): { loading: boolean; entry: { org: HomeOrganiser; series: HomeSeriesFull } | null } {
  const ws = useEventWorkspace(seriesId);
  const orgIds = ws.data?.organiserIds ?? [];
  const pages = useQuery({ queryKey: ['org-organiser-pages', ...orgIds], queryFn: () => fetchOrganiserPages(orgIds), enabled: !!seriesId && orgIds.length > 0 });
  if (!seriesId) return { loading: false, entry: null };
  if (ws.isPending || (orgIds.length > 0 && pages.isPending)) return { loading: true, entry: null };
  if (!ws.data || !orgIds[0]) return { loading: false, entry: null };
  const s = ws.data.series;
  const today = londonTodayKey();
  const coming = ws.data.dates.filter((d) => d.occurrence_date >= today).sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
  const on = coming.filter((d) => d.lifecycle_status !== 'cancelled');
  const series: HomeSeriesFull = {
    id: s.id, name: s.name ?? '', slug: s.slug ?? null, format: s.format, category: null, lifecycle_status: s.lifecycle_status,
    default_local_start_time: null, default_cover_image_url: s.default_cover_image_url ?? null, created_at: s.created_at ?? '',
    upcoming_count: on.length, cancelled_upcoming_count: coming.length - on.length,
    next_dates: on.slice(0, 3).map((d) => ({ occurrence_id: d.id, occurrence_date: d.occurrence_date, lifecycle_status: d.lifecycle_status, materialised_start_utc: d.materialised_start_utc ?? null, has_own_changes: d.has_override })),
    latest_decision: null,
  };
  return { loading: false, entry: { series, org: { id: orgIds[0], name: pages.data?.find((o) => o.id === orgIds[0])?.name ?? '', slug: null, avatar_url: null, city_id: null, lifecycle_status: 'live', role: 'owner', latest_decision: null, series: [series] } } };
}

type View = 'list' | 'orders';

/** After Stripe sends the person back: refetch every 3 s, for at most 30 s. */
export { CONNECT_RETURN_EVERY_MS, CONNECT_RETURN_FOR_MS };

/** Slice 2 B3: the orders view shows this many, then Load more (client side; the read returns every order). */
const ORDER_PAGE = 50;

function Entry({ org, realRole, series, startOn, onOrdersClose }: { org: HomeOrganiser; /** The viewer's own role on the page, null for an admin who holds none: the Refund sheet then says it is done as admin. */ realRole: string | null; series: HomeSeriesFull; startOn?: 'orders'; onOrdersClose?: () => void }) {
  const queryClient = useQueryClient();
  const today = londonTodayKey();
  // Option A: the page is inline, so the editor and Refund sheets are always allowed to open.
  const open = true;
  const [view, setView] = useState<View>(startOn ?? 'list');
  const ordersOnly = startOn === 'orders' && !!onOrdersClose;
  const [editing, setEditing] = useState<{ type: TicketType | null } | null>(null);
  const [draft, setDraft] = useState<TypeDraft | null>(null);
  const [refunding, setRefunding] = useState<Order | null>(null);
  // Per order AND its refunded amount: partial-refund keys still waiting for a definite answer
  // (amount -> request_id), kept across the Refund sheet closing so a retry after a network failure
  // is the same press. Once the webhook moves refunded_pence, the old keys no longer apply.
  const refundKeys = useRef(new Map<string, Map<number, string>>());
  const NO_KEYS: ReadonlyMap<number, string> = new Map();
  const keysOf = (scope: string): ReadonlyMap<number, string> => refundKeys.current.get(scope) ?? NO_KEYS;
  const holdKey = (scope: string, pence: number, key: string | null) => {
    if (key === null) {
      refundKeys.current.get(scope)?.delete(pence);
      return;
    }
    // The Map is made on the first press, never while rendering.
    const m = refundKeys.current.get(scope) ?? new Map<number, string>();
    m.set(pence, key);
    refundKeys.current.set(scope, m);
  };
  // refunded_pence lags the webhook: pence sent and not yet on the order row, per order, counted only
  // while the row still shows the figure it had when they were sent (so it clears when the row moves).
  const [pendingRefund, setPendingRefund] = useState<ReadonlyMap<string, PendingRefund>>(new Map());
  const noteSent = (o: Order, pence: number) =>
    setPendingRefund((m) => {
      const n = new Map(m);
      const prev = n.get(o.id);
      n.set(o.id, { base: o.refundedPence, pence: (prev && prev.base === o.refundedPence ? prev.pence : 0) + pence });
      return n;
    });
  // Orders whose refund is on its way: their Refund button waits for the answer (never a second request).
  const [inFlight, setInFlight] = useState<ReadonlySet<string>>(new Set());
  const flight = (id: string, on: boolean) =>
    setInFlight((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  // Per ticket type: two switches tapped in quick succession each keep their own busy and error.
  const [moving, setMoving] = useState<ReadonlySet<string>>(new Set());
  const [moveError, setMoveError] = useState<ReadonlyMap<string, string>>(new Map());
  const gated = useGatedCopy();
  // A refusal that lands after its sheet closed is an alert that stays until dismissed (review r1 F3).
  // Alerts are their own queue: a status toast never clears one, and two stay readable (review r2 R1).
  // Each toast carries a fresh id: the same words said twice are a new node with a new timer.
  const [status, setStatus] = useState<{ id: number; text: string } | null>(null);
  const [alerts, setAlerts] = useState<ReadonlyArray<{ id: number; text: string }>>([]);
  const toastSeq = useRef(0);
  const say = useCallback((text: string) => setStatus({ id: ++toastSeq.current, text }), [setStatus]);
  const closeStatus = useCallback(() => setStatus(null), [setStatus]);
  const dismiss = (id: number) => setAlerts((a) => a.filter((x) => x.id !== id));

  // `reserved` comes from the sales summary below (same query, same money flag): never the table column.
  const types = useSeriesTypes(org.id, series.id, canRefund(org.role));
  const list = types.data ?? [];
  // Slice 2 (PQ1): only the owner's orders read asks for pence columns.
  // Slice 2 (T4 / Q16, X5): Going taps of a free event, and the event's own ticket link. Counts and words only.
  const goingNights = useSeriesGoing(series.id, open);
  const ticketLink = useSeriesTicketLink(series.id);
  const managed = useManagedTypes(series.id, ticketEarlyBird);
  // Review 1520-r1 F3: a non-owner's summary parse keeps no pence (only ticketsSold is read for them).
  const summary = useSummary(org.id, canRefund(org.role));
  // Fail closed: money needs the owner role AND the server's money_visible === true. Missing flag or a summary
  // still loading is counts-only, and the orders read below waits (no pence query fires, none is cached).
  const showMoney = canRefund(org.role) && summary.data?.moneyVisible === true;
  // A failed summary must not hold the orders read forever: showMoney is false then, so it reads counts only.
  const orders = useSeriesOrders(org.id, series.id, list.map((t) => t.id), types.isSuccess && (summary.isSuccess || summary.isError), showMoney);
  // Slice 2 B3 (flag ticketOrdersV2): refund requests on the next 3 nights, owner only; flag off = no call, no markup change.
  // B4 N6: and only while money is visible (showMoney = owner AND moneyVisible): a seat without money makes no call.
  const ordersV2 = flags.ticketOrdersV2;
  const requests = useRefundRequests((series.next_dates ?? []).map((d) => d.occurrence_id), ordersV2 && canRefund(org.role) && showMoney);
  const [orderPage, setOrderPage] = useState(ORDER_PAGE);
  const { state: stripe, query: stripeQuery } = useStripe(org.id);
  // The one Connect payments press: Stripe sends the person back to THIS event's Tickets sheet.
  const onboardRaw = useStartOnboarding(org.id, undefined, P3_TICKET_PATHS.eventTickets(series.id));
  // Payout set-up is the owner's: for anyone else `go` does nothing (no control is drawn for them either).
  const navigate = useNavigate();
  // Flag stripeNudgeV2: every Connect press lands on the Get paid hub first; the hub's one button goes to Stripe.
  const toHub = async () => { navigate(P3_TICKET_PATHS.getPaid(org.id)); };
  const onboard = canSetUpPayouts(org.role) ? (stripeNudgeV2On() && realRole ? { ...onboardRaw, go: toHub } : onboardRaw) : { ...onboardRaw, go: async () => {} };
  // On arrival (`tickets=1`, and `stripe=return|refresh` from Stripe): open the sheet, refetch the Stripe
  // state after a return, and drop the params so a reload or a Back does not do it again.
  const [params, setParams] = useSearchParams();
  const arrived = useRef(false);
  // Remembered before the effect below drops the URL params: the banner and its poll hang off this.
  const [arrivedFromStripe, setArrivedFromStripe] = useState(() => params.get('stripe') === 'return');
  const [connectReturnOn, setConnectReturnOn] = useState(() => params.get('stripe') === 'return');
  const [arrivedRefresh, setArrivedRefresh] = useState(() => params.get('stripe') === 'refresh');
  const stripeConnected = stripe === 'connected';
  // The shared return handler (connectReturn.ts): refetch, then every 3 s for 30 s, or until connected.
  const { phase: returnPhase } = useConnectReturn(connectReturnOn, stripeConnected, () => stripeQuery.refetch());
  const connectReturnPoll = returnPhase === 'checking';
  useEffect(() => {
    if (arrived.current) return;
    const asked = params.get('tickets') === '1';
    const back = params.get('stripe');
    if (!asked && !back) return;
    arrived.current = true;
    if (asked) {
      setView('list');
    }
    if (back === 'refresh') setArrivedRefresh(true);
    if (back === 'return') {
      setArrivedFromStripe(true);
      setConnectReturnOn(true);
    }
    const next = new URLSearchParams(params);
    next.delete('tickets');
    next.delete('stripe');
    setParams(next, { replace: true });
  }, [params, setParams, stripeQuery]);

  const manager = canManage(org.role);
  // Slice 2 (PQ1, Q15): money and Refund are the owner's; a manager sees counts only.
  const owner = showMoney;
  const seriesLive = series.lifecycle_status === 'live';
  const ctx: MoveContext = { role: org.role, stripe: stripe ?? 'unknown', seriesLive };
  const sales = new Map<string, TypeSales>((summary.data?.ok ? summary.data.types : []).map((t) => [t.id, t]));
  const sold = summary.data?.ok ? new Map([...sales].map(([k, v]) => [k, v.ticketsSold])) : null;
  const why = addWhy(org.role, seriesLive);
  /** This event's types and orders, and this page's sales summary: what a write here can change. */
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ticketKeys.types(org.id, series.id) }),
      queryClient.invalidateQueries({ queryKey: ticketKeys.orders(org.id, series.id) }),
      queryClient.invalidateQueries({ queryKey: ticketKeys.summary(org.id) }),
    ]);
  const shown = shownOrders(orders.data ?? []);
  const eventStart = eventStartOf(series);
  const typeName = new Map(list.map((t) => [t.id, t.name]));
  const many = list.length > 1;

  const row = types.isSuccess ? ticketsRowOf(list, sold, why) : null;
  const goingLine = types.isSuccess ? goingCountLine(goingNights, list) : null;
  const externalLine = types.isSuccess ? externalTicketLine(ticketLink, list) : null;
  const detail = types.isError ? 'Could not load' : row ? row.detail : 'Loading\u2026';

  /**
   * An outcome that lands after its sheet closed (review r1 F1, F2): it never touches the sheet
   * or draft open NOW. A success says so and refreshes; a refusal stays on screen as an alert.
   * The sheet names its subject in the late text (review r2 R2), so it never reads as the open one's.
   */
  const late = (text: string, landed: boolean, savedTypeId?: string) => {
    if (savedTypeId) setMoveError((m) => without(m, savedTypeId));
    if (!landed) {
      const id = ++toastSeq.current;
      setAlerts((a) => [...a, { id, text }]);
      return;
    }
    say(text);
    void refresh().then(refocusTop);
  };

  const openEditor = (type: TicketType | null) => {
    setDraft((held) => draftFor(held, type, eventStart, series));
    setEditing({ type });
  };
  const closeEditor = () => setEditing(null);

  /** One call for all of them; each type stands alone, so a refused one says why on its own row and the rest still move. */
  const move = async (moved: readonly TicketType[], to: TicketStatus) => {
    if (!moved.length) return;
    const with_ = <T,>(m: ReadonlyMap<string, T>, id: string, v: T | null) => {
      const n = new Map(m);
      if (v === null) n.delete(id);
      else n.set(id, v);
      return n;
    };
    setMoving((s) => new Set([...s, ...moved.map((t) => t.id)]));
    moved.forEach((t) => setMoveError((m) => with_(m, t.id, null)));
    try {
      const items = await setTicketStatuses(moved.map((t) => t.id), to, false);
      items.forEach((out, i) => {
        const t = moved[i];
        if (out.ok) say(`${t.name}: ${SWITCH_LABEL[to]}`);
        // F-11: a refused Selling (onboarding) opens the shared gate sheet and leaves no row error
        const why = out.ok ? null : out.error ? gated(out.error, () => reasonMessage(null)) : reasonMessage(out.reason);
        setMoveError((m) => with_(m, t.id, why));
      });
      if (items.some((i) => i.ok)) await refresh();
    } catch (e) {
      // the save itself never throws; this keeps a row error if the re-read after it does, as before the batch
      moved.forEach((t) => setMoveError((m) => with_(m, t.id, gated(e, () => reasonMessage(null)))));
    } finally {
      setMoving((s) => {
        const n = new Set(s);
        moved.forEach((t) => n.delete(t.id));
        return n;
      });
    }
  };

  const banner = types.isSuccess
    ? connectReturnBanner({ arrivedFromStripe, stripe: stripe ?? 'unknown', role: org.role, drafts: list, polling: connectReturnPoll, refresh: arrivedRefresh })
    : null;
  const bannerBusy = list.some((t) => moving.has(t.id));
  const putOnSale = (typeId?: string) => {
    const paid = list.filter((t) => t.status === 'draft' && t.pricePence > 0 && (!typeId || t.id === typeId));
    void move(paid, 'on_sale');
  };

  const orderRows = (rows: readonly Order[]) => (
    <ul className="p3-list p3-flush">
      {rows.map((o) => {
        const shownOrder = withPendingRefund(o, pendingRefund.get(o.id));
        const tag = orderTagFor(shownOrder);
        const partNote = showMoney ? partRefundedNote(shownOrder) : null;
        return (
          <li key={o.id} className="p3-row p3-order" data-testid={`tix-order-${o.id}`}>
            <div className="p3-grow">
              <div className="p3-row-t" data-testid="tix-order-buyer">{orderTitleFor(showMoney, o)}</div>
              <div className="p3-row-s" data-testid="tix-order-line">
                {orderLineFor(showMoney ? org.role : null, o, today)}
                {many ? ` \u00B7 ${typeName.get(o.typeId) ?? ''}` : ''}
              </div>
              <div className="p3-row-tags">
                <span className={TONE_CLASS[tag.tone]} data-testid="tix-order-tag">{tag.label}</span>
              </div>
              {partNote && <p className="p3-note" data-testid="tix-order-part-refunded">{partNote}</p>}
              {/* Review 1520-r1 F1: a manager's read has no pence, so status alone gates the note; F5: under
                  the tags, inside the buyer column, never a second column beside it at 390. */}
              {manager && !canRefund(org.role) && refundableByStatus(o) && (
                <p className="p3-note" data-testid="tix-refund-ask-owner">{NOT_OWNER_REFUND}</p>
              )}
            </div>
            {owner && refundable(withPendingRefund(o, pendingRefund.get(o.id))) && (
              <button
                type="button"
                className="p3-btn p3-btn-line p3-btn-sm"
                onClick={() => setRefunding(o)}
                disabled={inFlight.has(o.id)}
                aria-busy={inFlight.has(o.id) || undefined}
                data-testid="tix-refund"
              >
                {inFlight.has(o.id) ? 'Refunding\u2026' : 'Refund'}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );

  const ordersCard = (all: boolean) => {
    if (orders.isPending && orders.fetchStatus !== 'idle') return <p className="p3-note" data-testid="tix-orders-loading">Loading orders&hellip;</p>;
    if (orders.isError) {
      return (
        <div className="p3-state" data-testid="tix-orders-error" role="alert">
          <strong>We could not load the orders.</strong>
          <p>Check your connection, then try again.</p>
          <button type="button" className="p3-btn p3-btn-line" onClick={() => void orders.refetch()}>Try again</button>
        </div>
      );
    }
    if (shown.length === 0 && ordersV2 && list.some((t) => t.status === 'on_sale')) {
      return (
        <div className="p3-state" data-testid="tix-orders-empty">
          <strong>No orders yet</strong>
          <p>Share the event so people can buy.</p>
        </div>
      );
    }
    if (shown.length === 0) return <p className="p3-note p3-pad-y" data-testid="tix-orders-empty">{noOrdersText(list, manager)}</p>;
    const more = seeAllLabel(shown.length);
    const paged = all && ordersV2;
    const left = paged ? Math.min(ORDER_PAGE, shown.length - orderPage) : 0;
    return (
      <>
        {!manager && shown.some(refundableByStatus) && <p className="p3-note p3-pad-y" data-testid="tix-refund-reason">{NOT_MANAGER_REFUND}</p>}
        {!owner && <p className="p3-note p3-pad-y" data-testid="tix-counts-only">{COUNTS_ONLY_NOTE}</p>}
        {orderRows(all ? (paged ? shown.slice(0, orderPage) : shown) : shown.slice(0, PREVIEW_ORDERS))}
        {left > 0 && (
          <button type="button" className="p3-btn p3-btn-line" onClick={() => setOrderPage((n) => n + ORDER_PAGE)} data-testid="tix-load-more">
            Load more ({left} more)
          </button>
        )}
        {!all && more && (
          <button type="button" className="p3-link" onClick={() => setView('orders')} data-testid="tix-see-all">{more}</button>
        )}
      </>
    );
  };

  // B4 N2: under the list view's own "Orders" heading the block drops its "All orders" label (one heading, never two).
  const requestsBlock = (ordersHeading: boolean) => ordersV2 && owner && shown.length > 0 ? (
    <RequestsBlock
      ordersHeading={ordersHeading}
      query={requests}
      orders={shown}
      canRefundOrder={(o) => refundable(withPendingRefund(o, pendingRefund.get(o.id))) && !inFlight.has(o.id)}
      onRefund={setRefunding}
      onGone={() => void queryClient.invalidateQueries({ queryKey: [...ticketKeys.all, 'requests'] })}
      today={today}
    />
  ) : null;

  let body;
  if (types.isPending) body = <p className="p3-note" data-testid="tix-types-loading">Loading tickets&hellip;</p>;
  else if (types.isError) {
    body = (
      <div className="p3-card p3-state" data-testid="tix-types-error" role="alert">
        <strong>We could not load the tickets.</strong>
        <p>Check your connection, then try again.</p>
        <button type="button" className="p3-btn p3-btn-line" onClick={() => void types.refetch()}>Try again</button>
      </div>
    );
  } else if (list.length === 0) {
    body = (
      <div className="p3-card p3-state" data-testid="tix-types-empty">
        <strong>No tickets yet</strong>
        {/* The reason sits once, by Add a ticket (or in the role note at the top): review r1 D7, D8. */}
        <p>
          {why || externalLine
            ? 'No tickets on this event yet.'
            : 'Tap Add a ticket below. Free tickets work straight away; paid ones need payments connected.'}
        </p>
      </div>
    );
  } else {
    body = (
      <>
        <div className="p3-card p3-tight" data-testid="tix-types">
          <ul className="p3-list p3-flush">
            {list.map((t) => (
              <TypeRow
                key={t.id}
                type={t}
                sales={sales.get(t.id) ?? null}
                early={earlyBirdOf(managed.data?.types.find((m) => m.id === t.id))}
                ctx={ctx}
                onboard={onboard}
                onCheck={() => void stripeQuery.refetch()}
                busy={moving.has(t.id)}
                error={moveError.get(t.id) ?? null}
                onMove={(to) => void move([t], to)}
                onEdit={() => openEditor(t)}
              />
            ))}
          </ul>
        </div>
      </>
    );
  }
  const ordersBlock = view === 'list' && types.isSuccess && list.length > 0 ? (
    <>
      {requestsBlock(true)}
      <h4 className="p3-h2 p3-h2-s">Orders</h4>
      <div className="p3-card p3-tight" data-testid="tix-orders">{ordersCard(false)}</div>
    </>
  ) : null;
  const totals = types.isSuccess && summary.data?.ok ? totalsOf(summary.data.types) : null;
  const capacityTotal = list.reduce((n, t) => n + t.capacity, 0);
  const statsRow = totals ? (
    <div className="p3-card p3-stats" data-testid="tix-stats">
      <div className="p3-stat" data-testid="tix-stat-sold">
        <span className="p3-stat-n">{totals.ticketsSold}<span className="p3-stat-of"> of {capacityTotal}</span></span>
        <span className="p3-row-s">sold</span>
      </div>
      {showMoney ? (
        <div className="p3-stat" data-testid="tix-stat-takings">
          <span className="p3-stat-n">{formatPence(Math.max(0, totals.grossPence - totals.refundedPence))}</span>
          <span className="p3-row-s">taken after refunds</span>
        </div>
      ) : (
        <div className="p3-stat" data-testid="tix-stat-orders">
          <span className="p3-stat-n">{totals.ordersPaid}</span>
          <span className="p3-row-s">{totals.ordersPaid === 1 ? 'order' : 'orders'}</span>
        </div>
      )}
    </div>
  ) : null;

  const addId = `tix-add-why-${series.id}`;
  const roleId = `tix-role-why-${series.id}`;
  const roleWhy = why === NOT_MANAGER;
  const addBlock = (
    <div className="p3-stack-s">
      <button type="button" className="p3-btn" style={{ minHeight: 44 }} disabled={!!why} aria-describedby={why ? (roleWhy ? roleId : addId) : undefined} onClick={() => openEditor(null)} data-testid="tix-add">
        Add a ticket
      </button>
      {why && !roleWhy && <p id={addId} className="p3-note" data-testid="tix-add-reason">{why}</p>}
    </div>
  );

  const moneyNotes = (
    <>
      {!manager && <p id={roleId} className="p3-note" data-testid="tix-readonly">{NOT_MANAGER}</p>}
      {!owner && types.isSuccess && list.length > 0 && <p className="p3-note" data-testid="tix-counts-only-top">{COUNTS_ONLY_NOTE}</p>}
    </>
  );
  return (
    <>
      {/* Orders-only (R4 Who bought): the page under the orders sheet is not drawn. */}
      <section className="p3-stack-s" data-testid="tix-tall" hidden={ordersOnly || undefined}>
        <div className="p3-status-row" data-testid="tix-row">
          <span className="p3-grow">
            <span className="p3-row-t">Tickets</span>
            <span className="p3-row-s" data-testid="tix-row-detail">{` \u00B7 ${detail}`}</span>
          </span>
          {row && <span className={TONE_CLASS[row.chip.tone]} data-testid="tix-row-chip">{row.chip.label}</span>}
        </div>
        {view === 'list' && (
        <div className="p3-stack-s" data-testid="tix-list-view">
          {statsRow}
          {moneyNotes}
          <p className="p3-note" data-testid="tix-event-rules">
            {eventDateLine(series, today)}. {buyerRulesLine()}
          </p>
          {externalLine && <p className="p3-note" data-testid="tix-external-link">{externalLine}</p>}
          {goingLine && <p className="p3-note" data-testid="tix-going-count">{goingLine}</p>}
          {banner && !externalLine && (
            <div className="p3-card p3-stack-s" role="status" data-testid="tix-return-banner" data-kind={banner.kind}>
              <p className="p3-note" data-testid="tix-return-line">{banner.line}</p>
              {banner.actions.map((a) => (
                <button
                  key={`${a.kind}-${a.typeId ?? ''}`}
                  type="button"
                  className="p3-btn"
                  style={{ minHeight: 44 }}
                  disabled={a.kind === 'carry_on' ? onboard.busy : a.kind === 'check' ? false : bannerBusy}
                  aria-busy={(a.kind === 'carry_on' ? onboard.busy : bannerBusy) || undefined}
                  onClick={() => (a.kind === 'carry_on' ? void onboard.go() : a.kind === 'check' ? void stripeQuery.refetch() : putOnSale(a.typeId))}
                  data-testid={`tix-return-${a.kind}`}
                >
                  {a.label}
                </button>
              ))}
              {banner.actions.some((a) => a.kind === 'carry_on') && onboard.note && (
                <p role="alert" className="p3-error" data-testid={CONNECT_START_ERROR_SHOWN}>{onboard.note}</p>
              )}
            </div>
          )}
          {body}
          {types.isSuccess && addBlock}
          {types.isSuccess && (
            <Suspense fallback={<p className="p3-note" data-testid="promo-loading">Loading promo codes&hellip;</p>}>
              <PromoSection organiserId={org.id} seriesId={series.id} onSay={say} onAlert={(text) => late(text, false)} />
            </Suspense>
          )}
          {ordersBlock}
        </div>
        )}
      </section>
      {view === 'orders' && (
        <StackSheet
          full
          title={`Orders \u00B7 ${series.name}`}
          onClose={ordersOnly ? onOrdersClose : () => setView('list')}
          onBack={ordersOnly ? onOrdersClose : () => setView('list')}
          testId="tix-orders-sheet"
        >
          {requestsBlock(false)}
          <div className="p3-card p3-tight" data-testid="tix-orders-view">{ordersCard(true)}</div>
          {orders.isSuccess && (
            <Suspense fallback={null}>
              <SalesReport seriesId={series.id} eventName={series.name} types={list} orders={orders.data ?? []} today={today} money={showMoney} />
            </Suspense>
          )}
        </StackSheet>
      )}
      {open && editing && draft && (
        <TypeSheet
          type={editing.type}
          draft={draft}
          onDraft={setDraft}
          organiserId={org.id}
          seriesId={series.id}
          ctx={ctx}
          eventStart={eventStart}
          series={series}
          onboard={onboard}
          onCheck={() => void stripeQuery.refetch()}
          hasOrders={hasOrdersOf(editing.type, sales, orders.data ?? [])}
          checking={!!editing.type && (summary.isPending || orders.isPending)}
          onClose={(saving) => {
            closeEditor();
            // Closed mid-save: the save lands on its own (toast); the draft must not be sent again.
            if (saving) setDraft(null);
          }}
          onLate={late}
          onSaved={(text, changed) => {
            // Only the saved type's switch reason is stale; another row's refusal stays (review r2 R4).
            const saved = editing.type?.id;
            setEditing(null);
            setDraft(null);
            say(text);
            if (changed) {
              if (saved) setMoveError((m) => without(m, saved));
              void refresh();
            }
          }}
        />
      )}
      {open && owner && refunding && (() => {
        const sheet: ComponentProps<typeof RefundSheet> = {
          order: withPendingRefund(refunding, pendingRefund.get(refunding.id)),
          typeName: many ? typeName.get(refunding.typeId) ?? null : null,
          today,
          onClose: () => setRefunding(null),
          onLate: late,
          onStart: () => flight(refunding.id, true),
          onSettled: () => flight(refunding.id, false),
          onSent: (p) => noteSent(refunding, p),
          getKeys: () => keysOf(`${refunding.id}:${refunding.refundedPence}`),
          setKey: (p, k) => holdKey(`${refunding.id}:${refunding.refundedPence}`, p, k),
          onDone: (text) => {
            setRefunding(null);
            say(text);
            // B4 N1: a refunded request leaves the Requests block (flag off adds no call).
            if (ordersV2) void queryClient.invalidateQueries({ queryKey: [...ticketKeys.all, 'requests'] });
            void refresh().then(refocusTop);
          },
        };
        if (!ordersV2) return <RefundSheet {...sheet} />;
        const asked = requests.data?.find((r) => r.orderId === refunding.id);
        return <RefundSheetV2 {...sheet} request={asked ? { askedAt: asked.askedAt } : null} orgRole={realRole} orgName={org.name} />;
      })()}
      {/*
        Rendered after the sheets, outside their aria-modal dialogs (review r2 R6, kept): the
        alert is announced as a live region and Tab reaches Dismiss (no focus trap), but a screen
        reader that confines browse mode to the dialog reaches Dismiss only once the sheet closes.
        Each toast is its own node, keyed, so an alert is never a status node changing role (R7).
      */}
      {(status !== null || alerts.length > 0) && (
        <div className="p3-toast-stack">
          {alerts.map((a) => <TicketToast key={`alert-${a.id}`} text={a.text} alert onClose={() => dismiss(a.id)} />)}
          {status !== null && <TicketToast key={`status-${status.id}`} text={status.text} alert={false} onClose={closeStatus} />}
        </div>
      )}
    </>
  );
}

/**
 * B4 (flag ticketOrdersV2 only, so flag off makes no admin check): the Refund sheet with the admin banner.
 * The SAME rule as TicketEditor.tsx showAdmin: an admin who holds no role on this organiser, once known.
 */
function RefundSheetV2({ orgRole, orgName, ...sheet }: ComponentProps<typeof RefundSheet> & { orgRole: string | null; orgName: string }) {
  const admin = useIsAdmin();
  const showAdmin = admin.isAdmin && !orgRole && !admin.isPending;
  return <RefundSheet {...sheet} v2 adminFor={showAdmin ? orgName : null} />;
}

const without = <V,>(m: ReadonlyMap<string, V>, k: string) => {
  const n = new Map(m);
  n.delete(k);
  return n;
};

function TicketToast({ text, alert, onClose }: { text: string; alert: boolean; onClose: () => void }) {
  useEffect(() => {
    if (alert) return;
    const t = window.setTimeout(onClose, 8000);
    return () => window.clearTimeout(t);
  }, [text, alert, onClose]);
  return (
    <div className="p3-toast" role={alert ? 'alert' : 'status'} data-testid="tix-toast">
      <span>{text}</span>
      {alert && <button type="button" className="p3-link p3-toast-act" onClick={onClose} data-testid="tix-toast-dismiss">Dismiss</button>}
    </div>
  );
}

/** One ticket type: name and counts (tap to edit), and the Selling switch. */
function TypeRow({
  type: t,
  sales,
  early,
  ctx,
  onboard,
  onCheck,
  busy,
  error,
  onMove,
  onEdit,
}: {
  type: TicketType;
  sales: TypeSales | null;
  early?: EarlyBirdView | null;
  ctx: MoveContext;
  onboard: { go: () => Promise<void>; busy: boolean; note: string | null; switchedOff: boolean };
  onCheck: () => void;
  busy: boolean;
  error: string | null;
  onMove: (to: TicketStatus) => void;
  onEdit: () => void;
}) {
  const id = useId();
  const to = switchMove(t.status);
  const blocked = to ? moveBlock(t, to, ctx) : null;
  // The role reason is said once at the top of the sheet, not under every row.
  // A paid draft with payments not connected: the Connect payments block replaces the "go to Get paid" reason.
  const connect = to === 'on_sale' && t.status === 'draft' ? connectBlock(t.pricePence, ctx, onboard) : null;
  const shownReason = blocked && blocked !== NOT_MANAGER && !(connect && blocked === connect.replaces) ? blocked : null;
  return (
    <li className="p3-row p3-row-col" data-testid={`tix-type-${t.id}`} data-status={t.status}>
      <div className="p3-type">
        <button type="button" className="p3-date-btn p3-grow" onClick={onEdit} data-testid="tix-edit">
          <span className="p3-grow">
            <span className="p3-row-t p3-block">
              {t.name}
              {early && <> <span className="p3-tag p3-tag-live" data-testid="tix-early-pill">{early.pill}</span></>}
            </span>
            <span className="p3-row-s" data-testid="tix-type-line">
              {early ? early.price : priceLabel(t.pricePence)} &middot; {countsLine(sales ? sales.ticketsSold : null, leftOf(sales ? { capacity: t.capacity, reserved: Math.max(t.reserved, sales.ticketsSold) } : t))}
            </span>
          </span>
        </button>
        {to ? (
          <span className="p3-switch-wrap">
            <span id={`${id}-l`} className="p3-row-s" data-testid="tix-switch-label">{SWITCH_LABEL[t.status]}</span>
            <button
              type="button"
              role="switch"
              aria-checked={t.status === 'on_sale'}
              aria-labelledby={`${id}-l`}
              aria-describedby={shownReason ? `${id}-why` : undefined}
              aria-busy={busy || undefined}
              disabled={!!blocked || busy}
              onClick={() => onMove(to)}
              className="p3-switch"
              data-testid="tix-switch"
            >
              <i aria-hidden="true" />
            </button>
          </span>
        ) : (
          <span className={TONE_CLASS.neutral} data-testid="tix-type-closed">{SWITCH_LABEL.closed}</span>
        )}
      </div>
      {t.status === 'paused' && <p className="p3-note" data-testid="tix-paused-note">{PAUSED_NOTE}</p>}
      {shownReason && <p id={`${id}-why`} className="p3-note" data-testid="tix-switch-reason"><ReasonText text={shownReason} /></p>}
      {connect && blocked === connect.replaces && (
        <div className="p3-stack-s" data-testid="tix-connect">
          <p className="p3-note" data-testid="tix-connect-line">{connect.line}</p>
          <button type="button" className="p3-btn p3-btn-line" style={{ minHeight: 44 }} onClick={() => (connect.kind === 'check' ? onCheck() : void onboard.go())} disabled={connect.kind === 'check' ? false : onboard.busy} aria-busy={(connect.kind !== 'check' && onboard.busy) || undefined} data-testid="tix-connect-btn">
            {connect.button}
          </button>
          {connect.kind === 'check' ? (
            <button type="button" className="p3-link" style={{ minHeight: 44, textAlign: 'left' }} onClick={() => void onboard.go()} disabled={onboard.busy} data-testid="tix-connect-open">{OPEN_STRIPE_LABEL}</button>
          ) : (
            <SellingElsewhere seriesId={t.seriesId} />
          )}
          {connect.error && <p role="alert" className="p3-error" data-testid={CONNECT_START_ERROR_SHOWN}>{connect.error}</p>}
        </div>
      )}
      {error && <p role="alert" className="p3-error" data-testid="tix-move-error">{error}</p>}
    </li>
  );
}
