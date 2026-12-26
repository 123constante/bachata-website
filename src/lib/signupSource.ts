// Saves where a new account came from (admin `record_signup_source_v1`). Loaded by AuthProvider only
// when an account under 24 h old has a session. The database keeps the first save, so a repeat is
// ignored; a failure is silent and the next app open tries again. Nothing is stored in the browser.
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { onEventHost, pageLoad } from '@/lib/entryReferrer';
import { sourceFromPageLoad, sourceFromParams, type SignupSource } from '@/lib/joinAsk';

const tried = new Set<string>();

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
  void getSupabase()
    .then((sb) => {
      const rpc = sb.rpc as unknown as (fn: string, args: Record<string, string | null>) => PromiseLike<unknown>;
      return rpc.call(sb, 'record_signup_source_v1', {
        p_entry_type: source.type,
        p_entry_path: source.path,
        p_referrer_host: source.referrer,
        p_utm_source: source.utm,
      });
    })
    .then(
      () => undefined,
      () => undefined,
    );
}
