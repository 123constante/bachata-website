import type { QueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { invalidatePublicEventCaches } from '../shared/publicCache';
import { uploadPicture } from '../doors/doorApi';
import { isSessionEndedError } from '../p3/data/sessionEnded';
import { setRaffleSeries } from '../p3/events/raffle/raffleApi';
import { fetchSeriesWorkspace, requestOrganiserAccess, runOccurrenceCommand } from '../shared/selfServeApi';
import { envelope, setTimeCommand } from '../shared/seriesCommands';
import { searchTowns } from '../shared/towns';
import { PHOTO_TIMEOUT_MS, SAVE_TIMEOUT_MS, classifyVenueInput, lookupLink, lookupPostcode, lookupSearch, withTimeout } from '../shared/venueAdd';
import type { Answers } from './answers';
import { oddTimes, pickTown, venueKey, type Answer, type Live, type Place, type Todo } from './publishModel';

/** The calls of publishing a course. None of them throws: no answer is 'no_reply', and the same key is safe to send again. */

type UntypedRpc = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null; status?: number }> };

async function ask(fn: string, args: Record<string, unknown>): Promise<Answer> {
  try {
    const { data, error, status } = await withTimeout((supabase as unknown as UntypedRpc).rpc(fn, args), SAVE_TIMEOUT_MS);
    if (error) return { ok: false, reason: status === 401 || isSessionEndedError(error) ? 'signed_out' : error.code ? 'failed' : 'no_reply', body: {} };
    if (typeof data !== 'object' || data === null) return { ok: false, reason: 'no_reply', body: {} };
    const body = data as Record<string, unknown>;
    return { ok: body.ok === true, reason: typeof body.reason === 'string' ? body.reason : '', body };
  } catch {
    return { ok: false, reason: 'no_reply', body: {} };
  }
}

/** `draft` null = publish the one already kept. */
export const saveCourse = (key: string, draft: Record<string, unknown> | null, publish: boolean): Promise<Answer> =>
  ask('course_everyone_save_v1', { p_draft_key: key, p_draft: draft, p_publish: publish });
export const saveDetails = (seriesId: string, details: Record<string, unknown>): Promise<Answer> =>
  ask('course_everyone_details_v1', { p_series_id: seriesId, p_details: details });

/** Who is signed in now; '' = nobody. */
export async function me(): Promise<string> {
  try { return (await supabase.auth.getSession()).data.session?.user?.id ?? ''; } catch { return ''; }
}

/** Where a typed venue is. 'lost' = no such place; 'no_reply' = could not ask. */
export async function findPlace(a: Answers): Promise<Place | 'lost' | 'no_reply'> {
  const typed = a.vpost.trim();
  const kind = classifyVenueInput(typed);
  const found = await withTimeout(kind === 'link' ? lookupLink(typed) : kind === 'postcode' ? lookupPostcode(typed)
    : lookupSearch(`${a.vname.trim()}, ${typed}`).then((r) => ({ ...r, value: r.value[0] })), SAVE_TIMEOUT_MS).catch(() => null);
  if (!found || (!found.ok && found.reason === 'lookup_unavailable')) return 'no_reply';
  const v = found.value;
  if (!found.ok || !v || v.lat === null || v.lng === null) return 'lost';
  return { of: venueKey(a), lat: v.lat, lng: v.lng, address: v.street, postcode: v.postcode || (kind === 'postcode' ? typed.toUpperCase() : ''), city: v.city, country: v.country ?? '' };
}

export async function findTown(typed: string): Promise<{ of: string; id: string } | 'lost' | 'no_reply'> {
  try { return pickTown(await withTimeout(searchTowns(typed), SAVE_TIMEOUT_MS), typed) ?? 'lost'; } catch { return 'no_reply'; }
}

/** Uploads into the account's own folder. */
export async function upload(kind: 'photo' | 'flyer', blob: Blob): Promise<{ url?: string; problem?: string }> {
  const file = new File([blob], 'photo', { type: blob.type });
  return withTimeout(uploadPicture(kind, file), PHOTO_TIMEOUT_MS).catch(() => ({ problem: 'failed' }));
}

export async function askToJoin(pageId: string): Promise<boolean> {
  try { await withTimeout(requestOrganiserAccess(pageId, ''), SAVE_TIMEOUT_MS); return true; } catch (e) {
    return /already|pending|duplicate/i.test(String((e as { message?: unknown } | null)?.message ?? '')); // asked before: it waits
  }
}

const JOBS: Record<Todo, (l: Live) => Promise<void>> = {
  pic: async (l) => {
    const { error } = await (supabase as unknown as UntypedRpc).rpc('organiser_profile_update_p5_v1', { p_organiser_id: l.organiserId, p_patch: { avatar_url: l.pic } });
    if (error) throw new Error(error.message);
  },
  times: async (l) => {
    const { dates } = await fetchSeriesWorkspace(l.seriesId);
    for (const t of oddTimes(l.a)) {
      const d = dates.find((x) => x.occurrence_date === t.date);
      if (!d) throw new Error('date_not_found');
      await runOccurrenceCommand(envelope(d.id, d.version, setTimeCommand(t.s, t.e)));
    }
  },
  raffle: async (l) => { if (!(await setRaffleSeries(l.seriesId, true))) throw new Error('raffle_refused'); },
};
/** Does one leftover of a live course. Safe to do again. */
export async function finishOne(todo: Todo, live: Live, client: QueryClient): Promise<boolean> {
  try { await withTimeout(JOBS[todo](live), SAVE_TIMEOUT_MS * 2); return true; } catch { return false; } finally { invalidatePublicEventCaches(client); }
}
