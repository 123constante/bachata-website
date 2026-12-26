// Referrer host capture -- hold WHERE the visitor arrived from (host only) for
// the tab, so the event-view writer can send it as `p_referrer_host`.
//
// Never the full URL, path or query. First referrer per tab wins (arrival
// source, not last page). Own domains are held as `internal`.
import { EVENT_SUBDOMAIN_RESERVED_LABELS } from '@/lib/seo/eventHref';

const STORAGE_KEY = 'bc_entry_referrer';
const MAX_LEN = 64;
const OWN_HOSTS = new Set(['bachatacalendar.co.uk']);

export function toHost(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let host: string;
  try {
    host = new URL(raw).hostname;
  } catch {
    return null;
  }
  host = host.toLowerCase().replace(/^www\./, '');
  if (!host) return null;
  if (OWN_HOSTS.has(host) || host.endsWith('.bachatacalendar.co.uk') || host.endsWith('.vercel.app')) {
    return 'internal';
  }
  return host;
}

function read(): string | null {
  try {
    const v = window.sessionStorage.getItem(STORAGE_KEY);
    return v && v.length <= MAX_LEN ? v : null;
  } catch {
    return null;
  }
}

/** This page load's first address and referrer, held in memory only (lib/joinAsk reads it). */
export const pageLoad =
  typeof window === 'undefined'
    ? { host: '', path: '/', search: '', referrer: '' }
    : {
        host: window.location.hostname,
        path: window.location.pathname,
        search: window.location.search,
        referrer: document.referrer,
      };

/** An event's own address: <label>.bachatacalendar.co.uk, never www or infrastructure. */
export function onEventHost(host: string = pageLoad.host): boolean {
  const label = /^([a-z0-9]+)\.bachatacalendar\.co\.uk$/.exec(host)?.[1];
  return !!label && !EVENT_SUBDOMAIN_RESERVED_LABELS.includes(label);
}

// Once someone has been signed in during this page load, its first page and referrer are theirs.
let signedIn = false;
export const hasSignedIn = (): boolean => signedIn;
export const noteSignedIn = (): void => {
  signedIn = true;
};

/**
 * After a sign-out: the next person on this phone must not inherit the held referrer. Held as
 * `internal`, not removed: a reload keeps document.referrer and would capture it again.
 */
export function forgetEntryReferrer(): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, 'internal');
  } catch {
    /* blocked storage: nothing was held */
  }
}

/**
 * The query for the hop from an event's own address to www /auth: the other origin cannot see this
 * page load, so its source rides the link. Anywhere else the query comes back unchanged.
 */
export function authHopSearch(pathname: string, search: string): string {
  const q = new URLSearchParams(search);
  if (pathname !== '/auth' || !onEventHost() || q.has('from')) return search;
  q.set('from', 'event');
  q.set('fp', pageLoad.path);
  if (!signedIn) {
    const referrer = referrerHostForTracking() ?? toHost(pageLoad.referrer);
    if (referrer && referrer !== 'internal') q.set('ref', referrer);
    const utm = new URLSearchParams(pageLoad.search).get('utm_source');
    if (utm) q.set('utm_source', utm);
  }
  return `?${q.toString()}`;
}

/** Call once at app load. A held value is never overwritten. */
export function captureEntryReferrer(
  referrer: string = typeof document !== 'undefined' ? document.referrer : '',
): string | null {
  const held = read();
  if (held) return held;
  const host = toHost(referrer);
  if (!host) return null;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, host);
  } catch {
    /* private mode / blocked storage -- never throw */
  }
  return host.length <= MAX_LEN ? host : null;
}

/** The held host, or null. Safe anywhere (SSR, blocked storage); max 64 chars. */
export function referrerHostForTracking(): string | null {
  if (typeof window === 'undefined') return null;
  return read();
}
