import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { flags } from '@/lib/featureFlags';
import { formatKeyDayLabel } from '@/lib/londonDate';
import { wallClockDateKey } from '@/lib/time/wallClock';
import { buildNightHref } from '@/modules/event-page/bento/nextPublicNight';
import type { EventPageSnapshot } from '@/modules/event-page/types';

/** The removed date as 'YYYY-MM-DD', or null (no such removed date, or the call failed). */
async function fetchRemovedExtraDate(occurrenceId: string): Promise<string | null> {
  const { data: raw, error } = await supabase.rpc('removed_extra_date_v1' as never, {
    p_occurrence_id: occurrenceId,
  } as never);
  if (error) return null;
  const data: unknown = raw;
  return typeof data === 'string' && /^\d{4}-\d{2}-\d{2}/.test(data) ? data.slice(0, 10) : null;
}

/**
 * Flag organiserExtraDate. The URL asked for a night, the snapshot resolved a different one: ask
 * once whether the asked-for night was a removed extra date. `pending` keeps the page on its
 * loading state so the other night never flashes first. `removedKey` null = render as today.
 */
export function useRemovedExtraDate(
  requestedId: string | null | undefined,
  snapshot: Pick<EventPageSnapshot, 'occurrenceId'> | null,
): { pending: boolean; removedKey: string | null } {
  const enabled =
    flags.organiserExtraDate && !!requestedId && !!snapshot && snapshot.occurrenceId !== requestedId;
  const q = useQuery<string | null>({
    queryKey: ['removed-extra-date', requestedId ?? null],
    queryFn: () => fetchRemovedExtraDate(requestedId as string),
    enabled,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
  if (!enabled) return { pending: false, removedKey: null };
  return { pending: q.isPending, removedKey: q.data ?? null };
}

const withYear = (key: string, todayKey: string): string | null => {
  const label = formatKeyDayLabel(key);
  if (!label) return null;
  return key.slice(0, 4) === todayKey.slice(0, 4) ? label : `${label} ${key.slice(0, 4)}`;
};

type Props = {
  removedKey: string;
  title: string;
  eventKey: string;
  snapshot: EventPageSnapshot | null;
  isPaused: boolean;
  isEnded: boolean;
  /** London 'YYYY-MM-DD' today. */
  todayKey: string;
};

const FONT = "'Inter Variable', Inter, system-ui, sans-serif";

export const RemovedExtraDateScreen = ({ removedKey, title, eventKey, snapshot, isPaused, isEnded, todayKey }: Props) => {
  const night = snapshot?.occurrenceEffective ?? null;
  const nextKey = wallClockDateKey(night?.localDate ?? night?.startsAt);
  const nextId = snapshot?.occurrenceId ?? null;
  const showButton =
    !!nextId && !!night && !!nextKey && nextKey >= todayKey && !night.isCancelled && !isPaused && !isEnded;
  const removedLabel = withYear(removedKey, todayKey);
  const nextLabel = nextKey ? withYear(nextKey, todayKey) : null;

  return (
    <div style={{ fontFamily: FONT, color: 'rgb(245, 237, 230)', padding: '10px 16px 20px' }}>
      <div
        className="fixed inset-0 -z-20 pointer-events-none"
        style={{ background: 'rgb(23, 17, 14)' }}
        aria-hidden="true"
      />
      {removedLabel && (
        <p
          role="status"
          style={{
            fontSize: 15, fontWeight: 600, lineHeight: '20.25px', color: 'rgb(122, 82, 0)',
            background: 'rgb(253, 243, 220)', borderRadius: 12, padding: '10px 12px', margin: '0 0 12px',
          }}
        >
          {removedLabel} is no longer on.
        </p>
      )}
      <h1 style={{ fontSize: 23, fontWeight: 700, lineHeight: '31.05px', margin: '6px 0 12px', letterSpacing: 'normal' }}>{title}</h1>
      {showButton && nextLabel && nextId && (
        <Link
          to={buildNightHref(eventKey, nextId)}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', height: 52,
            background: 'rgb(201, 168, 67)', color: 'rgb(23, 17, 14)', borderRadius: 14, padding: '0 14px',
            margin: '0 0 10px', fontSize: 15, fontWeight: 700, textDecoration: 'none', boxSizing: 'border-box',
          }}
        >
          <span>Next date: {nextLabel}</span>
          <span aria-hidden="true">&rsaquo;</span>
        </Link>
      )}
    </div>
  );
};
