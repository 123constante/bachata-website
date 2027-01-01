// Join ask: the signed-out Poster card's link, and where a visitor first landed. Pure except for
// reading this page load (lib/entryReferrer) -- no storage, no Supabase, so listing pages stay light.
import { hasSignedIn, onEventHost, pageLoad, referrerHostForTracking, toHost } from '@/lib/entryReferrer';

export const JOIN_ASK_STORAGE_KEY = 'join-ask-dismissed-at';
export const JOIN_ASK_HIDE_MS = 30 * 24 * 60 * 60 * 1000;

const ENTRY_TYPES = ['home', 'classes', 'parties', 'weekday', 'tonight', 'auth', 'account', 'join', 'unclaimed', 'token', 'event', 'other'] as const;
type EntryType = (typeof ENTRY_TYPES)[number];

/** Where a path can name a person or carry a secret: the type is saved, the path never is. */
const NO_PATH: readonly EntryType[] = ['auth', 'account', 'join', 'unclaimed', 'token'];

export type SignupSource = { type: EntryType; path: string | null; referrer: string | null; utm: string | null };

const RULES: readonly (readonly [RegExp, EntryType])[] = [
  [/^\/(city\/[^/]+)?$/, 'home'],
  [/^(\/city\/[^/]+)?\/classes$/, 'classes'],
  [/^(\/city\/[^/]+)?\/parties$/, 'parties'],
  [/^(\/city\/[^/]+)?\/tonight$/, 'tonight'],
  [/^\/bachata-london-(mon|tues|wednes|thurs|fri|satur|sun)day$/, 'weekday'],
  [/^\/(raffle\/(win|door|gift)|erase|export|door|t|ambassador|stop-photo-emails|stop-profile-reminders|advertising-stop|event-return|tickets\/thanks)(\/|$)/, 'token'],
  [/^\/auth(\/|$)/, 'auth'],
  [/^\/(account|app|admin|dashboard|finish-profile|start-organiser|add-events)(\/|$)/, 'account'],
  [/^\/(join|invite)(\/|$)/, 'join'],
  [/^\/claim(\/|$)/, 'unclaimed'],
  [/^\/(event|festival)\//, 'event'],
];

/** The kind of page a path is. Matched decoded and lower-cased, the way the router matches. */
export function entryTypeOf(pathname: string): EntryType {
  let p = pathname.split(/[?#]/, 1)[0];
  try {
    p = decodeURIComponent(p);
  } catch {
    return 'token'; // unreadable: send no path
  }
  p = p.toLowerCase().replace(/\/+/g, '/').replace(/(.)\/$/, '$1');
  return RULES.find(([re]) => re.test(p))?.[1] ?? 'other';
}

const cleanPath = (value: string | null): string | null => {
  const p = value?.split(/[?#]/, 1)[0] ?? '';
  if (!/^\/(?!\/)[A-Za-z0-9/_.~%-]{0,199}$/.test(p)) return null;
  return NO_PATH.includes(entryTypeOf(p)) ? null : p.slice(0, 120);
};

/** A referrer HOST from outside the site, else null. Our own hosts are never a referrer. */
const outsideHost = (value: string | null): string | null => {
  if (!value || value.length > 64 || !/^[a-z0-9.-]+$/.test(value)) return null;
  const host = toHost(`https://${value}`);
  return host === 'internal' ? null : host;
};

const cleanUtm = (value: string | null): string | null =>
  value && /^[A-Za-z0-9_.-]+$/.test(value) ? value.toLowerCase().slice(0, 40) : null;

/** The source a join link carries, or null when the address has none. */
export function sourceFromParams(search: string): SignupSource | null {
  const q = new URLSearchParams(search);
  const type = ENTRY_TYPES.find((t) => t === q.get('from'));
  if (!type) return null;
  // `from` alone is not a join link (the map uses ?from=tonight): a type with a path also sends fp or ref.
  if (!NO_PATH.includes(type) && !q.has('fp') && !q.has('ref')) return null;
  return {
    type,
    path: NO_PATH.includes(type) ? null : cleanPath(q.get('fp')),
    referrer: outsideHost(q.get('ref')),
    utm: cleanUtm(q.get('utm_source')),
  };
}

/** The first page of this page load and the outside site that sent the visitor. */
export function sourceFromPageLoad(): SignupSource {
  const held = referrerHostForTracking() ?? toHost(pageLoad.referrer);
  return {
    type: onEventHost(pageLoad.host) ? 'event' : entryTypeOf(pageLoad.path),
    path: cleanPath(pageLoad.path),
    referrer: held === 'internal' ? null : outsideHost(held),
    utm: cleanUtm(new URLSearchParams(pageLoad.search).get('utm_source')),
  };
}

const toParams = (s: SignupSource, q: URLSearchParams): URLSearchParams => {
  q.set('from', s.type);
  if (s.path) q.set('fp', s.path);
  if (s.referrer) q.set('ref', s.referrer);
  if (s.utm) q.set('utm_source', s.utm);
  return q;
};

/** Copies a join link's source onto another address (the emailed sign-in link opens a new tab). */
export function carryJoinSource(target: URLSearchParams, search: string): void {
  const s = sourceFromParams(search);
  if (s) toParams(s, target);
}

/** The page on screen alone, with no referrer or utm: for whoever follows a signed-in person. */
function sourceFromCurrentPage(): SignupSource {
  const path = window.location.pathname;
  return {
    type: onEventHost(pageLoad.host) ? 'event' : entryTypeOf(path),
    path: cleanPath(path),
    referrer: null,
    utm: null,
  };
}

export function joinHref(returnTo: string): string {
  const q = new URLSearchParams({ mode: 'signup', userType: 'dancer', returnTo });
  const source = hasSignedIn() ? sourceFromCurrentPage() : (sourceFromParams(pageLoad.search) ?? sourceFromPageLoad());
  return `/auth?${toParams(source, q).toString()}`;
}
