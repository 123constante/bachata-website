import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  eventGuestListQueryKey,
  mergeEntry,
  removeEntry,
  type EventGuestList,
  type GuestListEntry,
  type GuestListEntryStatus,
} from './useEventGuestList';
import {
  guestListReasonMessage,
  type SubmitGuestListReason,
} from '@/modules/event-page/utils/guestListReasons';

export type { SubmitGuestListReason };

export type SubmitGuestListResult =
  | {
      ok: true;
      entry_id: string;
      /** P6: 'waitlist' when the night was full and a waitlist is offered. */
      status?: GuestListEntryStatus;
      occurrence_id?: string | null;
      occurrence_p5_id?: string | null;
    }
  | { ok: false; reason: SubmitGuestListReason | string };

/** The night travels WITH the name, so switching night mid-save can never redirect it. */
type SubmitGuestListInput = {
  eventId: string;
  occurrenceId: string;
  firstName: string;
};

type MutationContext = {
  tempId: string;
  /** The night the name was sent for: every rollback and refetch goes there. */
  eventId: string;
  occurrenceId: string;
  firstName: string;
};

const makeTempId = (): string => {
  // crypto.randomUUID exists in all modern browsers; guard for very old
  // ones just in case.
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `pending-${crypto.randomUUID()}`;
  }
  return `pending-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

/**
 * Narrow the RPC's `Json` return. An unrecognisable body is turned into an ok:false with an
 * empty reason rather than being trusted as a success -- guestListReasonMessage's fallback
 * then produces a visible message, which is the behaviour this hook exists to guarantee.
 */
const coerceResult = (data: unknown): SubmitGuestListResult => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, reason: '' };
  }
  const raw = data as Record<string, unknown>;
  if (raw.ok === true && typeof raw.entry_id === 'string') {
    return {
      ok: true,
      entry_id: raw.entry_id,
      status: raw.status === 'waitlist' ? 'waitlist' : 'active',
      occurrence_id: typeof raw.occurrence_id === 'string' ? raw.occurrence_id : null,
      occurrence_p5_id: typeof raw.occurrence_p5_id === 'string' ? raw.occurrence_p5_id : null,
    };
  }
  return { ok: false, reason: typeof raw.reason === 'string' ? raw.reason : '' };
};

export const useSubmitGuestListEntry = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return useMutation<SubmitGuestListResult, Error, SubmitGuestListInput, MutationContext>({
    // Offline the default mode parks the save with no message; run it so it fails and says so.
    networkMode: 'always',
    mutationFn: async ({ eventId, occurrenceId, firstName }) => {
      const { data, error } = await supabase.rpc('submit_guest_list_entry', {
        p_event_id: eventId,
        p_first_name: firstName,
        p_occurrence_id: occurrenceId,
      });
      if (error) throw error;
      return coerceResult(data);
    },

    onMutate: async ({ eventId, occurrenceId, firstName }) => {
      // Stop any in-flight refetch so it can't overwrite our optimistic row.
      await queryClient.cancelQueries({ queryKey: eventGuestListQueryKey(eventId, occurrenceId) });

      const trimmed = firstName.trim();
      const tempId = makeTempId();

      const optimistic: GuestListEntry = {
        id: tempId,
        first_name: trimmed,
        created_at: new Date().toISOString(),
        status: 'active',
        pending: true,
      };

      mergeEntry(queryClient, eventId, occurrenceId, optimistic);

      return { tempId, eventId, occurrenceId, firstName: trimmed };
    },

    onSuccess: (result, _input, context) => {
      const { eventId, occurrenceId, tempId, firstName } = context;

      if (result.ok) {
        const status: GuestListEntryStatus = result.status === 'waitlist' ? 'waitlist' : 'active';

        // Upgrade the pending row to the confirmed one. mergeEntry matches
        // by normalized first_name and replaces the pending entry in place,
        // so if the realtime INSERT has already arrived this is a no-op —
        // unless the status differs, in which case the server's ruling wins.
        mergeEntry(queryClient, eventId, occurrenceId, {
          id: result.entry_id,
          first_name: firstName,
          created_at: new Date().toISOString(),
          status,
        });

        // A read already on its way may predate this save and would wipe the name: ask again.
        const queryKey = eventGuestListQueryKey(eventId, occurrenceId);
        if (queryClient.isFetching({ queryKey })) void queryClient.invalidateQueries({ queryKey });

        return;
      }

      // Server said no — roll back the optimistic row.
      removeEntry(queryClient, eventId, occurrenceId, tempId);

      // ONE lookup, TOTAL by construction. Before P6 this was a `switch` with no `default:`,
      // so a reason it did not name removed the dancer's pill and said nothing at all.
      const message = guestListReasonMessage(result.ok === false ? result.reason : '');

      if (message.invalidates) {
        queryClient.invalidateQueries({ queryKey: eventGuestListQueryKey(eventId, occurrenceId) });
      }

      // duplicate_name is rendered by the calling component as the collision card, which lets
      // the dancer disambiguate in place. A toast on top of it would be noise.
      if (message.handledByCaller) return;

      toast({
        title: message.title,
        description: message.description,
        variant: message.destructive ? 'destructive' : 'default',
      });
    },

    onError: (err, _input, context) => {
      if (context) {
        removeEntry(queryClient, context.eventId, context.occurrenceId, context.tempId);
      }
      toast({
        title: 'Something went wrong',
        description: err.message,
        variant: 'destructive',
      });
    },
  });
};
