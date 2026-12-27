// Saves where a new account came from (admin `record_signup_source_v1`). Loaded by AuthProvider only
// when an account under 24 h old has a session. The database keeps the first save, so a repeat is
// ignored; a failure is silent and the next app open tries again. Nothing is stored in the browser.
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { onEventHost, pageLoad } from '@/lib/entryReferrer';
import { sourceFromPageLoad, sourceFromParams, type SignupSource } from '@/lib/joinAsk';

const tried = new Set<string>();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The public id of the event page the signup came from: the page on screen, else the first page of the
 * visit. The database keeps it only when it is a course and drops anything else.
 */
async function courseIdOf(sb: Awaited<ReturnType<typeof getSupabase>>, ...paths: (string | null)[]): Promise<string | null> {
  const ref = paths.map((p) => /^\/event\/([A-Za-z0-9_-]+)\/?$/.exec(p ?? '')?.[1]).find(Boolean);
  if (!ref) return null;
  if (UUID.test(ref)) return ref;
  try {
    const { data } = await sb.rpc('resolve_public_event_ref_v1', { p_param: ref });
    const id = (data as { id?: unknown } | null)?.id;
    return typeof id === 'string' ? id : null;
  } catch {
    return null;
  }
}

/**
 * Fire-and-forget, once per person per tab. `swapped`: someone else was signed in earlier in this page
 * load, so the load's first page and referrer are theirs -- only a join link still on the address counts.
 */
export function saveSignupSource(userId: string, swapped: boolean): void {
  if (tried.has(userId)) return;
  tried.add(userId);
  const none: SignupSource = { type: onEventHost(pageLoad.host) ? 'event' : 'other', path: null, referrer: null, utm: null };
  // The load's own address covers an emailed link whose callback has already moved on to returnTo.
  const source = sourceFromParams(window.location.search) ?? (swapped ? none : (sourceFromParams(pageLoad.search) ?? sourceFromPageLoad()));
  const coursePage = window.location.pathname;
  void getSupabase()
    .then(async (sb) => {
      const courseId = await courseIdOf(sb, coursePage, source.path);
      const rpc = sb.rpc as unknown as (fn: string, args: Record<string, string | null>) => PromiseLike<unknown>;
      return rpc.call(sb, 'record_signup_source_v1', {
        p_entry_type: source.type,
        p_entry_path: source.path,
        p_referrer_host: source.referrer,
        p_utm_source: source.utm,
        ...(courseId ? { p_course_id: courseId } : {}),
      });
    })
    .then(
      () => undefined,
      () => undefined,
    );
}
