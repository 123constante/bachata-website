import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { invalidatePublicEventCaches } from '@/modules/organiser/shared/publicCache';
import { eventWorkspaceQueryKey } from '@/modules/organiser/shared/runCommands';
import { ORGANISER_HOME_KEY } from '@/modules/organiser/shared/selfServeApi';
import { newIdempotencyKey } from '@/modules/organiser/shared/seriesCommands';
import { SAVE_TIMEOUT_MS, withTimeout } from '@/modules/organiser/shared/venueAdd';
import type { CourseMake } from '../courseMake';
import { courseNow } from '../useCourseSave';
import { againPayload, againRefusal, type AgainRefusal, dropTeamPrice } from './teachAgain';

export type AgainStep = 'dates' | 'price' | 'look';
type Typed = Pick<CourseMake, 'pattern' | 'first' | 'count' | 'skipped' | 'picked' | 'adding' | 'price' | 'onePrice'>;
/** What was typed, kept on this phone under the signed-in person's id until it is saved. */
interface Kept { at: AgainStep; typed: Partial<Typed>; /** The last save sent: only the very same content may use its key again. */ last: { sig: string; key: string } | null }

/** The reply, as far as the Done screen reads it. */
export interface AgainSaved { already_saved?: boolean; classes?: number; first_date?: string; last_date?: string }

// Under `org-course:`, so signing out clears it (personScopedStorage).
const keyOf = (user: string, id: string) => `org-course:again:${user}:${id}`;
/** Storage can be off or full: it then lives until the page closes. */
const memory = new Map<string, Kept>();

function read(key: string): Kept {
  const held = memory.get(key);
  if (held) return held;
  try {
    const k = JSON.parse(localStorage.getItem(key) ?? 'null') as Kept | null;
    if (k && k.typed && ['dates', 'price', 'look'].includes(k.at)) return k;
  } catch { /* storage off, or not ours */ }
  return { at: 'dates', typed: {}, last: null };
}
function write(key: string, k: Kept | null) {
  memory.delete(key);
  try { if (k) localStorage.setItem(key, JSON.stringify(k)); else localStorage.removeItem(key); } catch { if (k) memory.set(key, k); }
}

type UntypedRpc = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> };

/** The new dates being typed for one course, and the one way to save them. */
export function useTeachAgain(user: string, seriesId: string, fresh: CourseMake, storedPasses: unknown) {
  const key = keyOf(user, seriesId);
  const qc = useQueryClient();
  const [kept, setKept] = useState<Kept>(() => read(key));
  const now = useRef(kept);
  const busy = useRef(false);
  const put = useCallback((p: Partial<Kept>) => { now.current = { ...now.current, ...p }; write(key, now.current); setKept(now.current); }, [key]);
  const change = useCallback((p: Partial<Typed>) => put({ typed: { ...now.current.typed, ...p } }), [put]);
  const goTo = useCallback((at: AgainStep) => put({ at }), [put]);

  /** Null = a save is already running: the second tap does nothing. */
  const save = async (): Promise<{ kind: 'saved'; reply: AgainSaved } | AgainRefusal | null> => {
    if (busy.current) return null;
    busy.current = true;
    const course = dropTeamPrice({ ...fresh, ...now.current.typed }, storedPasses);
    try {
      const payload = againPayload(course, seriesId, courseNow(), storedPasses);
      const sig = JSON.stringify(payload);
      const last = now.current.last?.sig === sig ? now.current.last : { sig, key: newIdempotencyKey() };
      put({ last });
      const { data, error } = await withTimeout(Promise.resolve((supabase as unknown as UntypedRpc).rpc('organiser_teach_course_again_v1', { p_series_id: seriesId, p_idempotency_key: last.key, p_payload: payload })), SAVE_TIMEOUT_MS);
      if (error) throw error;
      write(key, null);
      void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
      void qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(seriesId) });
      invalidatePublicEventCaches(qc);
      return { kind: 'saved', reply: (data ?? {}) as AgainSaved };
    } catch (e) {
      return againRefusal(e, course.pattern);
    } finally { busy.current = false; }
  };

  return { next: dropTeamPrice({ ...fresh, ...kept.typed } as CourseMake, storedPasses), at: kept.at, change, goTo, save };
}
