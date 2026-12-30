import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { isListedSeries, type HomeSeriesFull } from '../../shared/homeModel';
import type { HomeOrganiser, OrganiserHome } from '../../shared/selfServeApi';
import { fetchCourseDates, fetchManagedTypes, fetchOrders, fetchSalesSummary, fetchSeriesTypes, fetchStripeAccount, startOnboarding, ticketKeys, withReserved } from '../../tickets/ticketsApi';
import { NOT_OWNER_PAYOUT, reasonMessage, stripeStateOf, type StripeState } from '../../tickets/ticketModel';
import { useP3Home } from '../data/useP3Data';
import { useEventWorkspace } from '../../shared/runCommands';
import { useMyEventGoing } from '../../../going/useMyEventGoing';
import { P3_TICKET_PATHS } from './paths';
import { fetchRefundRequests, type RefundRequest } from './requestsApi';

/**
 * The P3 ticketing reads. Same query keys as the shipped area (ticketsApi.ticketKeys),
 * so the two never hold two answers to one question.
 */

/** The organiser page an event belongs to, from the home read P3 already holds. */
export function organiserOfSeries(home: OrganiserHome | undefined, seriesId: string): { org: HomeOrganiser; series: HomeSeriesFull } | null {
  for (const org of home?.organisers ?? []) {
    const series = org.series.find((s) => s.id === seriesId);
    if (series) return { org, series };
  }
  return null;
}

/**
 * The page Get paid is about: the one asked for (?o=), else the first with a live event,
 * else the first. P3 has no page switcher yet; almost every account runs one page.
 */
export function payingOrganiser(home: OrganiserHome | undefined, wanted: string | null): HomeOrganiser | null {
  const orgs = home?.organisers ?? [];
  return (
    (wanted ? orgs.find((o) => o.id === wanted) : undefined) ??
    orgs.find((o) => o.role === 'owner' && o.series.some((s) => isListedSeries(s) && s.lifecycle_status === 'live')) ??
    orgs.find((o) => o.role === 'owner') ??
    orgs.find((o) => o.series.some((s) => isListedSeries(s) && s.lifecycle_status === 'live')) ??
    orgs[0] ??
    null
  );
}

export const hasLiveEvent = (org: HomeOrganiser | null): boolean => !!org?.series.some((s) => isListedSeries(s) && s.lifecycle_status === 'live');

export function useStripe(organiserId: string | undefined) {
  const q = useQuery({
    queryKey: ticketKeys.stripe(organiserId),
    queryFn: () => fetchStripeAccount(organiserId as string),
    enabled: !!organiserId,
    staleTime: 30_000,
  });
  const state: StripeState | null = q.isSuccess ? stripeStateOf(q.data) : null;
  // `state` alone cannot tell "still reading" from "did not read" (offline pauses the read).
  return { query: q, state, failed: state === null && (q.isError || q.isPaused), refetch: q.refetch };
}

/** `money` is required (review 1520-r1 F3): only the owner's summary keeps pence, under its own key. */
export function useSummary(organiserId: string | undefined, money: boolean, enabled = true) {
  return useQuery({
    queryKey: [...ticketKeys.summary(organiserId), money ? 'money' : 'counts'],
    queryFn: () => fetchSalesSummary(organiserId as string, { money }),
    enabled: enabled && !!organiserId,
    staleTime: 30_000,
  });
}

/**
 * This event's ticket types, with `reserved` taken from the sales summary (admin review 1793 R3: the table
 * column is never read). The summary is the same query as useSummary(organiserId, money), so a screen that
 * already reads it makes no extra request. The types count as loaded only once the summary has settled; a
 * failed or refused summary leaves every type reservedKnown false (fail closed, see withReserved).
 */
export function useSeriesTypes(organiserId: string | undefined, seriesId: string, money: boolean, enabled = true) {
  const types = useQuery({
    queryKey: ticketKeys.types(organiserId, seriesId),
    queryFn: () => fetchSeriesTypes(organiserId as string, seriesId),
    enabled: enabled && !!organiserId,
  });
  const summary = useSummary(organiserId, money, enabled);
  const settled = summary.isSuccess || summary.isError;
  const data = useMemo(
    () => (types.data && settled ? withReserved(types.data, summary.isSuccess ? summary.data : undefined) : undefined),
    [types.data, settled, summary.isSuccess, summary.data],
  );
  // A summary paused with no signal is a read that failed, not one still loading. It carries on by itself once back online.
  const stuck = types.isSuccess && !settled && summary.isPaused;
  const waiting = types.isSuccess && !settled && !stuck;
  const refetch: typeof types.refetch = (o) => { if (stuck) void summary.refetch(); return types.refetch(o); };
  return { ...types, data, refetch, isError: types.isError || stuck, isSuccess: types.isSuccess && settled, isPending: types.isPending || waiting, isLoading: types.isLoading || waiting };
}

/** T3: ticket_types_manage_v1 (steps, base, has_orders). Its own key under ticketKeys.all, so a refresh of the area refetches it. */
export const managedKey = (seriesId: string) => [...ticketKeys.all, 'manage', seriesId] as const;
export function useManagedTypes(seriesId: string, enabled: boolean) {
  return useQuery({ queryKey: managedKey(seriesId), queryFn: () => fetchManagedTypes(seriesId), enabled });
}

const courseKey = (typeId: string) => [...ticketKeys.all, 'course', typeId] as const;
/** T5: the kind and course dates of one saved type (flag ticketCoursePresets). */
export function useCourseDates(typeId: string | undefined, enabled: boolean) {
  return useQuery({ queryKey: courseKey(typeId ?? ''), queryFn: () => fetchCourseDates(typeId as string), enabled: enabled && !!typeId });
}

export function useSeriesOrders(organiserId: string | undefined, seriesId: string, typeIds: readonly string[], enabled: boolean, money: boolean) {
  return useQuery({
    // A manager's read asks for no pence columns (slice 2, PQ1): its own key, never the owner's answer.
    queryKey: [...ticketKeys.orders(organiserId, seriesId), typeIds.join(','), money ? 'money' : 'counts'],
    queryFn: () => fetchOrders(typeIds, { money, organiserId }),
    enabled: enabled && typeIds.length > 0,
  });
}

/**
 * Slice 2 (B2, flag ticketOrdersV2): the open refund requests of up to 3 nights (the caller passes the
 * series' next_dates occurrence ids), read in parallel, merged and sorted oldest ask first. `enabled`
 * false = no call at all. Invalidation after a decline is the caller's job (requestsKey / ticketKeys.all).
 */
const MAX_REQUEST_NIGHTS = 3;
const requestsKey = (ids: readonly string[]) => [...ticketKeys.all, 'requests', ids.join(',')] as const;
export function useRefundRequests(occurrenceIds: readonly string[], enabled: boolean) {
  const ids = occurrenceIds.slice(0, MAX_REQUEST_NIGHTS);
  return useQuery({
    queryKey: requestsKey(ids),
    queryFn: async (): Promise<RefundRequest[]> => {
      const lists = await Promise.all(ids.map((id) => fetchRefundRequests(id)));
      return lists.flat().sort((a, b) => (a.askedAt < b.askedAt ? -1 : a.askedAt > b.askedAt ? 1 : 0));
    },
    enabled: enabled && ids.length > 0,
  });
}

/** Connect / Finish connecting: ask for a Stripe link and go there; Stripe sends the person back to You > Get paid. */
export function useStartOnboarding(organiserId: string, from?: 'start', returnTo?: string) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [switchedOff, setSwitchedOff] = useState(false);
  // Browser Back can restore this page from bfcache with `busy` still set: clear it on return.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); };
    const onVisible = () => { if (document.visibilityState === 'visible') setBusy(false); };
    window.addEventListener('pageshow', onShow);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('pageshow', onShow);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  const go = async () => {
    setBusy(true);
    setNote(null);
    const origin = window.location.origin;
    const out = await startOnboarding(
      organiserId,
      P3_TICKET_PATHS.stripeBack(origin, organiserId, 'return', from, returnTo),
      P3_TICKET_PATHS.stripeBack(origin, organiserId, 'refresh', from, returnTo),
    );
    if (out.kind === 'ok') {
      window.location.assign(out.value);
      return;
    }
    setBusy(false);
    if (out.kind === 'not_configured') setSwitchedOff(true);
    else setNote(out.reason === 'not_authorised' ? NOT_OWNER_PAYOUT : reasonMessage(out.reason));
  };
  return { go, busy, note, switchedOff };
}

/**
 * Slice 2 (T4, Q16): the event's Going taps on its upcoming nights, for its owner / managers
 * (get_my_series_going_v1; event_attendance itself is self-only under RLS). null until it has read.
 */
export function useSeriesGoing(seriesId: string, enabled: boolean) {
  const g = useMyEventGoing(seriesId, { bySeries: true, enabled });
  return g.view.state === 'ready' ? g.nights : null;
}

/**
 * Slice 2 (X5): the event's own ticket link (the series' default, else a date's), from the
 * workspace read the event page already holds (same query key: no second request). null = none.
 */
export function useSeriesTicketLink(seriesId: string) {
  const ws = useEventWorkspace(seriesId);
  if (!ws.data) return null;
  // The workspace read carries no per-date ticket link (WorkspaceDate has none), so only the
  // series link counts; the old date fall-through always read undefined.
  return ws.data.series.default_ticket_url?.trim() || null;
}

export { useP3Home };
