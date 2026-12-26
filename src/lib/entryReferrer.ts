// Referrer host capture -- hold WHERE the visitor arrived from (host only) for
// the tab, so the event-view writer can send it as `p_referrer_host`.
//
// Never the full URL, path or query. First referrer per tab wins (arrival
// source, not last page). Own domains are held as `internal`.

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
    ? { path: '/', search: '', referrer: '' }
    : { path: window.location.pathname, search: window.location.search, referrer: document.referrer };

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
