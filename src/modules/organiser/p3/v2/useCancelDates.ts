// Cancels one or several dates from the All dates list. One date: occurrence.cancel. Several: one all-or-nothing call on the event.
import { useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { useGatedCopy } from '@/modules/organiser/p3/onboarding/gate';
import { goLiveCheckQueryKey } from '@/modules/organiser/shared/goLiveCheck';
import { invalidatePublicEventCaches } from '@/modules/organiser/shared/publicCache';
import { eventWorkspaceQueryKey } from '@/modules/organiser/shared/runCommands';
import { ORGANISER_HOME_KEY, dateDetailQueryKey, runBulkCommand, runOccurrenceCommand, seriesWorkspaceQueryKey } from '@/modules/organiser/shared/selfServeApi';
import { commandErrorMessage, isNetworkFailure } from '@/modules/organiser/shared/selfServeErrors';
import { bulkCancelCommand, cancelCommand, envelope, newIdempotencyKey } from '@/modules/organiser/shared/seriesCommands';
import type { WorkspaceDate } from '@/modules/organiser/shared/seriesModel';
import { signedOutError } from './useWhenDates';

/** admin_bulk_occurrence_command_p5 takes at most this many dates. */
const BULK_MAX = 500;
const OFFLINE = 'Not saved. Your choices are still here.';

export interface CancelAnswer { ok: boolean; error: string | null; /** Dates the server cancelled. */ count?: number; /** Sign in first; nothing was saved. */ signedOut?: true }
export type CancelDates = (dates: readonly WorkspaceDate[], reason: string) => Promise<CancelAnswer>;

const SIGNED_OUT: CancelAnswer = { ok: false, error: 'You are signed out. Nothing was saved.', signedOut: true };

export function useCancelDates(ws: EventWorkspace): CancelDates {
  const { user, isLoading } = useAuth();
  const uid = user?.id;
  const qc = useQueryClient();
  const gated = useGatedCopy();
  const seriesId = ws.series.id;
  // One key per exact send, kept until it is in: a retry after a lost answer is the same write.
  const keys = useRef(new Map<string, string>());
  const running = useRef(false);

  const reload = async () => {
    invalidatePublicEventCaches(qc);
    for (const queryKey of [seriesWorkspaceQueryKey(seriesId, uid), ORGANISER_HOME_KEY, goLiveCheckQueryKey(seriesId)]) void qc.invalidateQueries({ queryKey });
    await qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(seriesId) });
  };

  return async (dates, typed) => {
    if (running.current || dates.length === 0) return { ok: false, error: null };
    if (!uid && !isLoading) return SIGNED_OUT;
    if (dates.length > BULK_MAX) return { ok: false, error: commandErrorMessage({ message: 'bulk_too_large' }) };
    const reason = typed.trim() || 'Other';
    const one = dates.length === 1 ? dates[0] : null;
    const command = one ? cancelCommand(reason) : bulkCancelCommand(dates.map((d) => d.id), reason);
    const sig = JSON.stringify([one ? [one.id, one.version] : ws.series.version, command]);
    const key = keys.current.get(sig) ?? newIdempotencyKey();
    keys.current.set(sig, key);
    running.current = true;
    try {
      let count = 1;
      if (one) await runOccurrenceCommand(envelope(one.id, one.version, cancelCommand(reason), key));
      else {
        const res = await runBulkCommand(seriesId, ws.series.version, bulkCancelCommand(dates.map((d) => d.id), reason), key);
        const n = res.data?.affected_count;
        count = typeof n === 'number' ? n : dates.length;
      }
      keys.current.clear();
      await reload();
      for (const d of dates) void qc.invalidateQueries({ queryKey: dateDetailQueryKey(d.id, uid) });
      // The server leaves out dates that are already cancelled or have passed.
      return count > 0 ? { ok: true, error: null, count } : { ok: false, error: 'Nothing was changed: these dates are already cancelled or have passed.' };
    } catch (e) {
      if (isNetworkFailure(e)) return { ok: false, error: OFFLINE };
      if (signedOutError(e)) return SIGNED_OUT;
      await reload();
      return { ok: false, error: gated(e, commandErrorMessage) };
    } finally {
      running.current = false;
    }
  };
}

// ---- the sign-in trip: ticked dates and the search survive it ----
export interface KeptDates { ticked: string[]; find: string }
const keptKey = (seriesId: string) => `ev2-dates:${seriesId}`;
export const keepDates = (seriesId: string, v: KeptDates) => { try { sessionStorage.setItem(keptKey(seriesId), JSON.stringify(v)); } catch { /* storage blocked: the ticks do not survive the trip */ } };
export const dropKeptDates = (seriesId: string) => { try { sessionStorage.removeItem(keptKey(seriesId)); } catch { /* storage blocked */ } };
export function readKeptDates(seriesId: string): KeptDates | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(keptKey(seriesId)) ?? 'null') as Partial<KeptDates> | null;
    return v && Array.isArray(v.ticked) && typeof v.find === 'string' ? { ticked: v.ticked.filter((x) => typeof x === 'string'), find: v.find } : null;
  } catch { return null; }
}
export const hasKeptDates = (seriesId: string): boolean => readKeptDates(seriesId) !== null;
