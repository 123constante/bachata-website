import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  eventGuestListQueryKey,
  mergeEntry,
  removeEntryByName,
  type EventGuestList,
  type GuestListEntry,
  type GuestListEntryStatus,
} from './useEventGuestList';

type RealtimeRow = {
  id: string;
  event_id: string;
  /** The row's night, always a P5 id. NULL = a permanent name, on every night's list. */
  occurrence_p5_id?: string | null;
  first_name: string;
  created_at: string;
  status?: string | null;
  deleted_at?: string | null;
};

/** Only these two are ever published; anything else means the row has left the list. */
const PUBLISHED: GuestListEntryStatus[] = ['active', 'waitlist'];

const publishedStatus = (row: RealtimeRow): GuestListEntryStatus | null => {
  if (row.deleted_at) return null;
  // A pre-P6 row (or a payload without the column) is active by the same rule the read hook
  // uses. Only an explicitly non-published status removes a row.
  if (row.status == null) return 'active';
  return (PUBLISHED as string[]).includes(row.status) ? (row.status as GuestListEntryStatus) : null;
};

/**
 * Subscribes to INSERT and UPDATE events on public.event_guest_list_entries filtered
 * by event_id. Merges incoming rows into the React Query cache via mergeEntry, which
 * dedupes own-echoes against a pending optimistic row and re-derives the counters.
 *
 * WHY UPDATE IS SUBSCRIBED (P6). Waitlist promotions are UPDATEs, not INSERTs: when a slot
 * frees, _promote_waitlist_v1 flips an existing row from 'waitlist' to 'active' in place. An
 * INSERT-only subscription would never see it, so the public count would sit stale until the
 * next refetch — the page would keep showing the promoted dancer as queued. Merging by name
 * (the same key the rest of this module uses, and unique per night by the dedup index) lets
 * mergeEntry replace the row in place and re-derive both counters from it.
 *
 * A row that leaves the published set (soft-deleted, or moved to a status the payload never
 * publishes) is REMOVED rather than merged. Realtime applies RLS to the new record, so such
 * an update usually does not reach us at all; handling it here means that when it does, the
 * list drops the row instead of holding it until the next refetch.
 *
 * REMOVAL IS BY NAME, NOT BY ID, and the distinction is load-bearing rather than stylistic.
 * The first draft called removeEntry(.., row.id): correct-looking, and a no-op for every row
 * the page had actually loaded. `get_event_guest_list` publishes no entry ids, so a hydrated
 * list holds entries whose `id` is undefined and a real DB uuid matches none of them -- only
 * rows that had themselves arrived over realtime were removable. It failed at exactly the
 * moment described above, which is the only moment this code runs.
 *
 * ONLY THE NIGHT ON SCREEN. The channel filter can only name the event, so rows for every night
 * arrive here. A row is merged only when its P5 night id equals the one the READ returned -- not the
 * page's id, which may be the legacy id of the same night. A permanent name has no night and shows
 * only near the date, a rule the server holds, so that row refetches instead of merging.
 *
 * One channel per event: the night lives in a ref so switching night never re-subscribes (a new
 * channel on the same topic would race the old one's leave).
 *
 * No-ops when eventId or the night is null/undefined (e.g. still loading).
 */
export const useGuestListRealtime = (
  eventId: string | null | undefined,
  occurrenceId: string | null | undefined,
) => {
  const queryClient = useQueryClient();
  const nightRef = useRef(occurrenceId);
  useEffect(() => {
    nightRef.current = occurrenceId;
  }, [occurrenceId]);

  useEffect(() => {
    if (!eventId) return;

    const apply = (row: RealtimeRow | null | undefined) => {
      const night = nightRef.current;
      if (!row || row.event_id !== eventId || !night) return;

      const queryKey = eventGuestListQueryKey(eventId, night);
      const everyNight = queryKey.slice(0, 2);
      if (!row.occurrence_p5_id) {
        void queryClient.invalidateQueries({ queryKey: everyNight });
        return;
      }
      const list = queryClient.getQueryData<EventGuestList>(queryKey);
      if (row.occurrence_p5_id !== list?.occurrence_p5_id) {
        // Another night's row: nothing to show or fetch now, but going back to that night must re-read.
        void queryClient.invalidateQueries({ queryKey: everyNight, refetchType: 'none' });
        return;
      }

      const status = publishedStatus(row);
      if (status === null) {
        removeEntryByName(queryClient, eventId, night, row.first_name);
        return;
      }

      const entry: GuestListEntry = {
        id: row.id,
        first_name: row.first_name,
        created_at: row.created_at,
        status,
      };
      mergeEntry(queryClient, eventId, night, entry);
    };

    const channel = supabase
      .channel(`guest_list:${eventId}`)
      .on<RealtimeRow>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'event_guest_list_entries',
          filter: `event_id=eq.${eventId}`,
        },
        (payload) => apply(payload.new),
      )
      .on<RealtimeRow>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'event_guest_list_entries',
          filter: `event_id=eq.${eventId}`,
        },
        (payload) => apply(payload.new),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId, queryClient]);
};
