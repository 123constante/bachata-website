import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { londonDaysBetweenKeys } from '@/lib/londonDate';
import { orgNightsOf, type P3Row } from '../data/home';
import { useP3Home } from '../data/useP3Data';
import { fetchNightCountBatched } from '../dash/pastNights';
import { fetchRaffleNightsBatched, raffleNightsQueryKey } from '../events/raffle/raffleApi';
import { organiserOfSeries } from '../tickets/data';
import { fetchRefundRequests, type RefundRequest } from '../tickets/requestsApi';

/** A refund ask with the event and night it belongs to. */
export interface OrgAsk extends RefundRequest { seriesId: string; eventName: string; occurrenceId: string }

interface AskNight { seriesId: string; name: string; occ: string; date: string }
/** Asks answered in this visit. The refund settles later (Stripe's webhook), so the server may still list them for a while. */
const answered = new Set<string>();
const asksKey = (uid: string | null, occ: string) => ['oa-refund-asks', uid, occ] as const;
const DAYS_BACK = 14;

/**
 * Every open refund ask on the page (owner only): coming nights and the last 14 days' nights that sold.
 * The server answers one night per call, so nights with no tickets are left out first (one batched count
 * read); a night whose count did not load is still asked about, so an ask is never hidden.
 */
export function useRefundAsks({ rows, today, on }: { rows: readonly P3Row[]; today: string; on: boolean }) {
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const qc = useQueryClient();
  const home = useP3Home();
  const enabled = on && flags.organiserTicketing && !!uid && !!today;
  const events = rows.filter((r) => r.lifecycle !== 'draft');
  const lists = useQueries({
    queries: events.map((r) => ({ queryKey: raffleNightsQueryKey(r.id), queryFn: () => fetchRaffleNightsBatched(r.id), enabled, staleTime: 60_000 })),
  });
  const nights = new Map<string, AskNight>();
  if (enabled) {
    events.forEach((r, i) => {
      const read = lists[i]?.data;
      for (const n of read?.kind === 'ok' ? read.read.nights : []) {
        if (londonDaysBetweenKeys(n.date, today) <= DAYS_BACK) nights.set(n.occurrenceId, { seriesId: r.id, name: r.name, occ: n.occurrenceId, date: n.date });
      }
      // The home read's own nights too: they stand when the full list does not load.
      const s = organiserOfSeries(home.data, r.id)?.series;
      for (const n of s ? orgNightsOf(s, today) : []) if (n.occurrenceId) nights.set(n.occurrenceId, { seriesId: r.id, name: r.name, occ: n.occurrenceId, date: n.date });
    });
  }
  const all = [...nights.values()].sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  const counts = useQueries({
    queries: all.map((n) => ({
      queryKey: ['p3-dash-night-count', uid, n.seriesId, n.occ] as const,
      queryFn: () => fetchNightCountBatched(n.seriesId, n.occ), enabled, staleTime: 60_000, retry: 1,
    })),
  });
  const sold = all.map((_n, i) => !counts[i]?.isPending && counts[i]?.data?.ticketsSold !== 0);
  const reads = useQueries({
    queries: all.map((n, i) => ({
      queryKey: asksKey(uid, n.occ), queryFn: () => fetchRefundRequests(n.occ), enabled: enabled && sold[i], retry: 1,
    })),
  });
  const asks: OrgAsk[] = all.flatMap((n, i) => (reads[i]?.data ?? [])
    .filter((a) => !answered.has(a.requestId))
    .map((a) => ({ ...a, seriesId: n.seriesId, eventName: n.name, occurrenceId: n.occ })));
  return {
    asks,
    loading: enabled && (lists.some((q) => q.isLoading) || counts.some((q) => q.isLoading) || reads.some((q) => q.isLoading)),
    failed: enabled && (lists.some((q) => q.isError) || reads.some((q) => q.isError)),
    retry: () => { for (const q of [...lists, ...reads]) if (q.isError) void q.refetch(); },
    /** The ask is answered (refunded, declined or already closed): off every list, here and in the bell. */
    done: (a: OrgAsk) => {
      answered.add(a.requestId);
      qc.setQueryData<RefundRequest[]>(asksKey(uid, a.occurrenceId), (old) => (old ?? []).filter((x) => x.requestId !== a.requestId));
      void qc.invalidateQueries({ queryKey: ['r4-night-money'] });
    },
  };
}

export const askWords = (n: number): string => (n === 1 ? '1 person wants money back' : `${n} people want money back`);
