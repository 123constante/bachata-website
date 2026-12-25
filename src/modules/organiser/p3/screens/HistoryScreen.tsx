import type { ReactNode } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import { useAuth } from '@/hooks/useAuth';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { fetchHistory, historyDays, historyKey, isHistoryRefusal, type HistoryPage } from '@/modules/organiser/p3/data/history';
import { L } from '@/modules/organiser/p3/model';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { NotYoursCard, WorkspaceGate } from '@/modules/organiser/p3/screens/EventPage';
import { RetryButton, StateCard } from '@/modules/organiser/p3/screens/parts';

/** organiser_series_history_v1, newest first, one page at a time (a button, never infinite scroll). */
function useP3History(seriesId: string) {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: historyKey(user?.id, seriesId),
    queryFn: ({ pageParam }) => fetchHistory(seriesId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last: HistoryPage) => (last.hasMore ? last.nextBefore : undefined),
    // no user = no read; unreachable in practice, the organiser area is behind the sign-in gate
    enabled: !!user?.id,
    staleTime: 30_000,
  });
}

function History({ ws }: { ws: EventWorkspace }) {
  const id = ws.series.id;
  const name = ws.series.name.trim() || L.noName;
  const q = useP3History(id);
  const frame = (children: ReactNode) => (
    <WeekShell back={name} to={P3_PATHS.event(id)} title={L.history} small={name} data-testid="p3-history">
      <p className="nb-why">{L.historyIntro}</p>
      {children}
      <div className="p3-tray"><Link className="p3-btn wk-go" to={P3_PATHS.event(id)}>{L.historyBack}</Link></div>
    </WeekShell>
  );
  if (q.isPending) return frame(<StateCard title={L.historyLoading} testId="p3-history-loading">{null}</StateCard>);
  // a failed older page or background re-read keeps the rows already shown; only a failed first read is the error card
  if (q.isError && !q.isFetchNextPageError && !q.data) {
    if (isHistoryRefusal(q.error)) return <NotYoursCard />;
    return frame(
      <StateCard title={L.historyError} testId="p3-history-error">
        <p>{L.historyErrorBody}</p>
        <RetryButton onClick={() => void q.refetch()} />
      </StateCard>,
    );
  }
  const days = historyDays((q.data?.pages ?? []).flatMap((p) => p.items));
  // a first page whose rows were all dropped can still have older ones: offer those, not the empty card
  if (!days.length && !q.hasNextPage) {
    return frame(
      <StateCard title={L.historyEmptyTitle} testId="p3-history-empty">
        <p>{L.historyEmptyBody}</p>
      </StateCard>,
    );
  }
  return frame(
    <>
      {days.map((d) => (
        <section key={d.day} aria-label={d.title} data-testid="p3-history-day">
          <h3 className="wk-head">{d.title}</h3>
          <div className="nb-facts">
            {d.rows.map((r, i) => (
              <div key={`${r.at}-${i}`} className="nb-fact" data-testid="p3-history-row">
                <span className="nb-fact-main">
                  <span className="nb-fact-v">{r.label}</span>
                  <span className="nb-fact-l" data-testid="p3-history-sub">{r.sub}</span>
                  {r.changed && <span className="nb-fact-l" data-testid="p3-history-fields">{r.changed}</span>}
                </span>
              </div>
            ))}
          </div>
        </section>
      ))}
      {q.isFetchNextPageError && <p className="p3-note" role="alert" data-testid="p3-history-more-error">{L.historyMoreError}</p>}
      {q.hasNextPage && (
        <button type="button" className="nb-chip wk-wide" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} data-testid="p3-history-more">
          {q.isFetchingNextPage ? L.historyMoreLoading : L.historyMore}
        </button>
      )}
    </>,
  );
}

/** One event's History (W3b-1): read only, no Undo (that waits for admin A3 R2). */
export function HistoryScreen() {
  return <WorkspaceGate>{(ws) => <History ws={ws} />}</WorkspaceGate>;
}
