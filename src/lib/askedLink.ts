// P975: an emailed sign-in link signs in only the browser that asked for it (flag `sameBrowserLink`, default OFF).
//
// Each send puts a random id on the link's return address and keeps the same id in this browser. A session that
// arrives in the address is taken only when its id is known here. Without that, anybody could send somebody their own
// link (or an address with their own tokens in it) and have them signed in to the sender's account.
//
// Why not PKCE: it refuses every server-made link, and its code verifier is per origin, while a link asked for on an
// event subdomain returns to www. The id is not a secret credential: it opens nothing without the emailed link.
// Typing the code never passes here. Nothing throws: storage blocked = the link is refused and the code still works.

import { flags } from '@/lib/featureFlags';
import { buildCookie, currentHost, isEventSubdomain, isHttps, isSiteHost } from '@/lib/signedInHint';

/** The id's name in the return address, in localStorage and in the cookie every subdomain reads. */
const ASKED = 'bc_ask';
/** Longer than any emailed link lives. */
const KEEP_S = 24 * 60 * 60;
/** Several sends in a row: every one of those links still works. */
const KEEP_IDS = 10;
const CALLBACK = '/auth/callback';
const REFUSED_HASH = '#error=access_denied&error_code=other_browser';

const attempt = <T,>(work: () => T, otherwise: T): T => {
  try { return work(); } catch { return otherwise; }
};

/** The unexpired `<id>.<sent at, seconds>` entries this browser holds, oldest first. */
function askedHere(): string[] {
  const cookie = attempt(() => document.cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${ASKED}=`))?.slice(ASKED.length + 1), '') ?? '';
  const local = attempt(() => localStorage.getItem(ASKED), '') ?? '';
  const oldest = Date.now() / 1000 - KEEP_S;
  return [...new Set(`${local}_${cookie}`.split('_'))]
    .filter((e) => Number(e.split('.')[1]) > oldest)
    .sort((a, b) => Number(a.split('.')[1]) - Number(b.split('.')[1]));
}

/** The return address with a new id on it; the id is kept here first, so a lost reply does not lose the link. */
export function stampAskedLink(redirectTo: string): string {
  return attempt(() => {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    const url = new URL(redirectTo);
    url.searchParams.set(ASKED, id);
    // Auth drops a whole return address on an event subdomain, id included. www keeps it; the shared cookie carries the id there.
    if (isEventSubdomain(url.hostname)) url.hostname = 'www.bachatacalendar.co.uk';
    const value = [...askedHere(), `${id}.${Math.floor(Date.now() / 1000)}`].slice(-KEEP_IDS).join('_');
    attempt(() => localStorage.setItem(ASKED, value), undefined);
    if (isSiteHost(currentHost())) attempt(() => { document.cookie = buildCookie(ASKED, value, KEEP_S, isHttps(), true); }, undefined);
    return url.toString();
  }, redirectTo);
}

const accountOfToken = (token: string): string | null => attempt(() => {
  const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown };
  return typeof payload.sub === 'string' ? payload.sub : null;
}, null);

/**
 * supabase-js `detectSessionInUrl`: may this address sign this browser in? `stored` is the session saved here. A link
 * for the account already signed in here is taken (an email-change link carries no id, and it changes no account).
 * A refusal also takes the tokens out of the address and leaves a mark, so a reload says the same thing.
 */
export function takesSessionFrom(url: URL, params: Record<string, string>, stored: () => string | null): boolean {
  if (!params.access_token) return Boolean(params.error || params.error_description || params.error_code);
  const id = url.searchParams.get(ASKED);
  if (id && askedHere().some((e) => e.split('.')[0] === id)) return true;
  const account = accountOfToken(params.access_token);
  const here = attempt(() => (JSON.parse(stored() ?? 'null') as { user?: { id?: string } } | null)?.user?.id, undefined);
  if (account && account === here) return true;
  for (const key of ['access_token', 'refresh_token', 'provider_token', 'provider_refresh_token']) url.searchParams.delete(key);
  url.hash = REFUSED_HASH;
  attempt(() => window.history.replaceState(window.history.state, '', url.toString()), undefined);
  // Only /auth/callback says why. The server sends a link to the home page when its return address is not allowed.
  // (An email change is done by then, whichever browser opened it: nothing to say.)
  if (url.pathname !== CALLBACK && params.type !== 'email_change') attempt(() => window.location.replace(`${CALLBACK}${REFUSED_HASH}`), undefined);
  return false;
}

/** Did this page load come from a link another browser asked for? Read once the client has started. */
export const refusedOtherBrowserLink = (): boolean =>
  flags.sameBrowserLink && typeof window !== 'undefined' && window.location.hash === REFUSED_HASH;
