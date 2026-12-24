import type { CSSProperties, ReactNode } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { fetchNightRefundSummary, fetchNightRefundSummaryBatched, refundKeys } from '../door/refundData';
import { REFUND_COPY, refundBlockOf } from '../r4/r4RefundModel';
import { R4NightRefund } from '../r4/R4NightRefund';
import { fullDate } from '../../shared/dateWords';

/*
 * docs/briefs/refunds-on-list.md (flag organiserRefundOnList): under the ticket cards, one row per cancelled date
 * that still has paid orders to refund. Same answer (read in one batch) and same react-query key as R4NightRefund, so opening a date reuses
 * the answer and a refund there (which re-reads it) takes the row away here. Who may see money is the server's call.
 */

interface RefundNight { occurrenceId: string; date: string }

// owner mockup tickets-ended-kit, px not rem (the phone html font-size is about 13.5px)
const S = {
  row: { minHeight: 56, borderBottom: '1px solid #e8e2dc', padding: '8px 0', display: 'flex', flexDirection: 'column', justifyContent: 'center' },
  date: { fontWeight: 700, fontSize: 15 },
  small: { color: '#6b5f57', fontWeight: 500, fontSize: 13 },
  btn: { display: 'block', width: '100%', minHeight: 52, borderRadius: 16, background: '#b3261e', color: '#fff', fontWeight: 700, fontSize: 15, textAlign: 'center', border: 0, margin: '10px 0', cursor: 'pointer', fontFamily: 'inherit' },
} satisfies Record<string, CSSProperties>;

const LIST_REFUND_COPY = { cancelled: 'This date is cancelled', nothing: 'Nothing to refund for this date.' } as const;

/**
 * The rows; any read error = one line. Still waiting for a first answer draws nothing. A manager (not_allowed) or no
 * paid order left draws `empty` (P468 r2: the list's invite line, decided by the rows actually shown).
 */
export function TicketListRefunds({ seriesId, nights, today, onOpen, empty }: {
  seriesId: string; nights: readonly RefundNight[]; today: string; onOpen: (occurrenceId: string) => void; empty?: ReactNode;
}) {
  const { user } = useAuth();
  const qs = useQueries({
    queries: nights.map((n) => ({
      queryKey: refundKeys.night(user?.id, seriesId, n.occurrenceId),
      queryFn: () => fetchNightRefundSummaryBatched(seriesId, n.occurrenceId),
      enabled: !!user?.id,
      retry: 1,
    })),
  });
  const failed = qs.filter((q) => q.isError && !q.data);
  const rows = nights.flatMap((n, i) => {
    const s = qs[i]?.data;
    return s && s.kind === 'ok' && s.nightCancelled && s.ordersToRefund > 0 ? [{ ...n, line: REFUND_COPY.line(s.ordersToRefund, s.penceToRefund) }] : [];
  });
  if (rows.length === 0 && failed.length === 0) return qs.some((q) => q.isPending) ? null : <>{empty ?? null}</>;
  return (
    <div data-testid="tix3-refunds">
      {failed.length > 0 && (
        <p className="tix3-err" role="alert" data-testid="tix3-refunds-error">
          {REFUND_COPY.error}{' '}
          <button type="button" className="tix3-retry" style={{ display: 'inline', padding: '0 4px', color: 'inherit', textDecoration: 'underline' }}
            onClick={() => failed.forEach((q) => void q.refetch())} data-testid="tix3-refunds-retry">{REFUND_COPY.retry}</button>
        </p>
      )}
      {rows.map((r) => (
        <div key={r.occurrenceId} data-testid={`tix3-refund-${r.occurrenceId}`}>
          <div style={S.row}>
            <span style={S.date}>{fullDate(r.date, today)}</span>
            <span style={S.small}>{LIST_REFUND_COPY.cancelled}</span>
          </div>
          <button type="button" style={S.btn} onClick={() => onOpen(r.occurrenceId)} data-testid={`tix3-refund-open-${r.occurrenceId}`}>{r.line}</button>
        </div>
      ))}
    </div>
  );
}

/** One date's existing refund block, on the same route (router state), with Back and the date as title. */
export function TicketListRefundDate({ seriesId, night, today, onBack }: { seriesId: string; night: RefundNight; today: string; onBack: () => void }) {
  // same key as R4NightRefund: shared cache, no extra read. Fallback only once answered (not loading, not an error).
  const { user } = useAuth();
  const sum = useQuery({ queryKey: refundKeys.night(user?.id, seriesId, night.occurrenceId), queryFn: () => fetchNightRefundSummary(seriesId, night.occurrenceId), enabled: !!user?.id, retry: 1 });
  const settled = !!sum.data && !sum.isError;
  return (
    <div className="tix3" data-testid="tix3-refund-page">
      <div className="tix3-top">
        <button type="button" className="tix3-back" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }} onClick={onBack} data-testid="tix3-refund-back">&larr; Back</button>
        <h1 className="tix3-title" data-testid="tix3-refund-title">{fullDate(night.date, today)}</h1>
      </div>
      <div className="tix3-body">
        <R4NightRefund key={night.occurrenceId} look="night" seriesId={seriesId} occurrenceId={night.occurrenceId} date={night.date}
          fallback={settled && !refundBlockOf(sum.data) ? <p style={S.small} data-testid="tix3-refund-nothing">{LIST_REFUND_COPY.nothing}</p> : null} />
      </div>
    </div>
  );
}
