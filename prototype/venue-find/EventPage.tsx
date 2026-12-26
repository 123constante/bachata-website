import type { ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { londonTodayKey } from '@/lib/londonDate';
import { useEventWorkspace } from '@/modules/organiser/shared/runCommands';
import { isAccessRefusal } from '@/modules/organiser/shared/selfServeErrors';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { useP3Home } from '@/modules/organiser/p3/data/useP3Data';
import { STATUS_COPY } from '@/modules/organiser/p3/data/eventPage';
import { archivedStatus, monthFailure } from '@/modules/organiser/p3/model';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { RetryButton, StateCard } from '@/modules/organiser/p3/screens/parts';
import { KitLoading, KitScreen, StateBlock } from '@/modules/organiser/ui/StateKit';
import { FinishedPopup } from '@/modules/organiser/p3/screens/FinishedPopup';
import { flags } from '@/lib/featureFlags';

/** The read failed because the event is gone, or the id is not one. */
const isNotFound = (e: unknown) =>
  /^(not_found|series_not_found)|invalid input syntax for type uuid/.test(String((e as { message?: unknown } | null)?.message ?? ''));

/** The refusal copy every P3 event screen shows when the read is not this person's (W3b-1 History reuses it). */
export function NotYoursCard() {
  return (
    <StateCard title="This event isn&rsquo;t one of yours" testId="p3-event-notyours">
      <p>Only the people who run an event can open it here. If it should be yours, ask the Bachata Calendar team.</p>
      <Link className="p3-link" to={P3_PATHS.events}>See your events</Link>
    </StateCard>
  );
}

/** The workspace read with its loading, not-yours, not-found and error states (event page and All dates). */
export function WorkspaceGate({ children }: { children: (ws: EventWorkspace, place: string | null) => ReactNode }) {
  const { seriesId } = useParams<{ seriesId: string }>();
  const ws = useEventWorkspace(seriesId);
  const home = useP3Home();
  const navigate = useNavigate();
  // a failed background re-read keeps the held event (and any open sheet) on screen unless it says
  // the event is not yours or gone; signed out also stays, even when it reads as a refusal
  const blocked = !ws.data || (ws.isError && monthFailure(ws.error, londonTodayKey()).kind !== 'signedOut'
    && (isAccessRefusal(ws.error) || isNotFound(ws.error)));
  if (flags.organiserMatchStates && blocked) {
    const back = { label: 'My events', onClick: () => navigate(P3_PATHS.events) };
    const retry = () => void ws.refetch();
    if (ws.isPending) return <KitLoading layout="event" back={back} onRetry={retry} testId="p3-event-loading" />;
    if (isAccessRefusal(ws.error)) {
      return <KitScreen back={back} testId="p3-event-notyours"><StateBlock kind="not-yours" onGoToEvents={back.onClick} /></KitScreen>;
    }
    if (isNotFound(ws.error)) {
      return <KitScreen back={back} testId="p3-event-notfound"><StateBlock kind="not-yours" onGoToEvents={back.onClick} /></KitScreen>;
    }
    return <KitScreen back={back} testId="p3-event-error"><StateBlock kind="error" onRetry={retry} /></KitScreen>;
  }
  if (ws.isPending) {
    return <StateCard title="Loading the event&hellip;" testId="p3-event-loading">This takes a second.</StateCard>;
  }
  if (blocked) {
    if (isAccessRefusal(ws.error)) return <NotYoursCard />;
    if (isNotFound(ws.error)) {
      return (
        <StateCard title="We can&rsquo;t find this event" testId="p3-event-notfound">
          <p>It may have been removed, or the link is wrong.</p>
          <Link className="p3-link" to={P3_PATHS.events}>See your events</Link>
        </StateCard>
      );
    }
    return (
      <StateCard title="We couldn&rsquo;t load this event" testId="p3-event-error">
        <p>Check your connection, then try again.</p>
        <RetryButton onClick={() => void ws.refetch()} />
      </StateCard>
    );
  }
  if (ws.data.series.lifecycle_status === 'archived') {
    if (flags.organiserMatchFinishedPopup) return <FinishedPopup />;
    return (
      <StateCard title="This event has finished" testId="p3-event-archived">
        <p><span className={`p3-tag p3-tag-${archivedStatus().key}`} data-testid="p3-status">{archivedStatus().label}</span></p>
        <p>{STATUS_COPY.archivedWhy}</p>
        <Link className="p3-link" to={P3_PATHS.events}>See your events</Link>
      </StateCard>
    );
  }
  const row = home.data?.organisers.flatMap((o) => o.series).find((s) => s.id === ws.data.series.id) as { default_venue_name?: string | null } | undefined;
  return <>{children(ws.data, row?.default_venue_name ?? null)}</>;
}

/** /events/:id/all was its own settings screen; it is now the "Every <day>" tab of the one event screen. */
export function EventPage() {
  const { seriesId } = useParams<{ seriesId: string }>();
  return <Navigate to={`${P3_PATHS.event(seriesId ?? '')}?tab=every`} replace />;
}
