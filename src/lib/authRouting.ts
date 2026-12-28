import { EVENT_SUBDOMAIN_RESERVED_LABELS } from '@/lib/seo/eventHref';
import { flags } from '@/lib/featureFlags';

export const AUTH_PENDING_RETURN_TO_KEY = "auth_pending_return_to";

/**
 * `exclude`: a page that must not be the target either -- a screen's own "go
 * back" link pointing at itself (Skip on /finish-profile?returnTo=/finish-profile
 * went nowhere). Judged by the same decoded, case-folded path as /auth.
 */
export const sanitizeReturnTo = (value: string | null, opts: { exclude?: string } = {}): string | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  // Backslashes and control characters: browsers' URL parsers turn "/\\evil" and
  // "/\t/evil" into the protocol-relative "//evil", i.e. off-site.
  for (const ch of trimmed) {
    const code = ch.charCodeAt(0);
    if (ch === "\\" || code < 0x20 || code === 0x7f) return null;
  }
  // Judge the PATH alone, decoded and case-folded the way the router matches it:
  // "/auth?mode=x", "/Auth" and "/%61uth" are all the auth page, and would
  // bounce a reader straight back to it.
  let path: string;
  try {
    path = decodeURIComponent(trimmed.split(/[?#]/, 1)[0]).toLowerCase();
  } catch {
    return null;
  }
  if (path === "/auth" || path.startsWith("/auth/")) return null;
  const excluded = opts.exclude?.toLowerCase();
  if (excluded && (path === excluded || path === `${excluded}/`)) return null;
  return trimmed;
};

// Same label rule as the server's parseEventHost, so only a host that can serve an event passes.
const EVENT_HOST_RE = /^([a-z0-9]+)\.bachatacalendar\.co\.uk$/;

/**
 * signinHint (PR2): an ABSOLUTE return URL, allowed only back to an event
 * subdomain (https://<label>.bachatacalendar.co.uk/...). Separate from
 * sanitizeReturnTo, whose relative result goes to React Router navigate; this
 * one may only ever go to window.location.assign. Path and query kept, hash
 * dropped. Anything else -> null. The raw text must already be the canonical
 * lower-case form, so encoded, mixed-case, credentialed or ported hosts fail.
 */
export const sanitizeEventReturnUrl = (raw: string | null): string | null => {
  if (!raw) return null;
  for (const ch of raw) {
    const code = ch.charCodeAt(0);
    if (ch === "\\" || ch === "@" || code <= 0x20 || code === 0x7f) return null;
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const host = url.hostname;
  const m = EVENT_HOST_RE.exec(host);
  if (!m || EVENT_SUBDOMAIN_RESERVED_LABELS.includes(m[1])) return null;
  // The typed text must name that host verbatim (no %2e, no upper case, no tricks the parser folded).
  if (raw !== `https://${host}` && !raw.startsWith(`https://${host}/`) && !raw.startsWith(`https://${host}?`)) return null;
  return `${url.origin}${url.pathname}${url.search}`;
};

/** signinHint: back to the event subdomain (a full page load: a different origin), shared by
 *  /auth and /auth/callback. A blocked or throwing assign falls back to in-app home, so
 *  nobody is stuck. `eventExit` is an object so tests can stub assign. */
export const eventExit = {
  assign: (url: string) => window.location.assign(url),
  replace: (url: string) => window.location.replace(url),
};
/** `how`: "replace" for a pass-through page (/event-return), so Back does not land on it and bounce forward. */
export const leaveForEvent = (url: string, navigate: (to: string, opts?: { replace?: boolean }) => void, how: "assign" | "replace" = "assign") => {
  try {
    eventExit[how](url);
  } catch {
    navigate("/", { replace: true });
  }
};

/** P506: the switch for asking an event page's sign-up the profile questions. Needs all three on. */
export const eventSignupQuestionsActive = (): boolean =>
  flags.eventSignupQuestions && flags.dancerSignupPoster && flags.signinHint;

/** P506: the RELATIVE bridge page that leaves for a validated event URL. A relative path survives
 *  sanitizeReturnTo / onwardReturnTo, so it can ride /app/welcome's returnTo. */
const EVENT_RETURN_PATH = "/event-return";

/** The one builder of the bridge href. null when the event URL does not pass sanitizeEventReturnUrl. */
export const eventReturnBridgeHref = (eventUrl: string | null): string | null => {
  const safe = sanitizeEventReturnUrl(eventUrl);
  return safe ? `${EVENT_RETURN_PATH}?to=${encodeURIComponent(safe)}` : null;
};

/** The one recogniser: the validated event URL a bridge href leaves for, else null. Path is
 *  judged decoded and case-folded (as the router matches it); the event URL re-validated. */
export const eventReturnFromBridge = (href: string | null | undefined): string | null => {
  const safe = sanitizeReturnTo(href ?? null);
  if (!safe) return null;
  const [pathPart, ...rest] = safe.split("?");
  let path: string;
  try {
    path = decodeURIComponent(pathPart.split("#", 1)[0]).toLowerCase().replace(/\/+$/, "");
  } catch {
    return null;
  }
  if (path !== EVENT_RETURN_PATH) return null;
  const query = rest.join("?").split("#", 1)[0];
  return sanitizeEventReturnUrl(new URLSearchParams(query).get("to"));
};

/** THE rule for every "Add your photo" ask: of the answers a dancer profile needs, the photo is the only one missing.
 *  `avatar_url` is the column's name (profileCompletion), `photo` the server's step name (strength.missing). */
export const photoOnly = (missing: readonly string[]): boolean =>
  missing.length === 1 && (missing[0] === 'avatar_url' || missing[0] === 'photo');

/** The photo screen: `after` = where a save goes, `from` = where its Back goes (left out when it is the same place). */
export const photoScreenHref = (after: string, from: string = after): string =>
  `/app/me/photo?return=${encodeURIComponent(after)}${from === after ? '' : `&back=${encodeURIComponent(from)}`}`;

/** The photo screen from an event page, coming back to that full event address over the bridge. null = no safe way
 *  back (not an event's own address, or the bridge is switched off): the page keeps today's link and shows no card. */
export const photoDoorHref = (eventUrl: string): string | null => {
  const back = eventSignupQuestionsActive() ? eventReturnBridgeHref(eventUrl) : null;
  return back ? photoScreenHref(back) : null;
};

/** The photo screen from a public page (festival tiles, the rating card): straight back to that page, over the bridge when
 *  it sits on an event's own address. null = that address with the bridge off, or the dancer area not open to this person
 *  (`areaAllowed`, the photo screen lives inside it): the page keeps today's link. */
export const publicPhotoDoor = (returnTo: string | null | undefined, areaAllowed: boolean): string | null => {
  if (!areaAllowed) return null;
  const path = sanitizeReturnTo(returnTo ?? null) ?? '/app/home';
  const full = typeof window === 'undefined' ? null : `${window.location.origin}${path}`;
  return sanitizeEventReturnUrl(full) ? photoDoorHref(full as string) : photoScreenHref(path);
};

/** P590: a page on an event's own address carries its FULL address, or the sign-in ends on the
 *  same path on www (the calendar home for an event at "/"). Takes a sanitized relative path;
 *  anywhere else, or with signinHint off, it comes back unchanged. */
const fullOnEventHost = (path: string): string => {
  if (!flags.signinHint || typeof window === "undefined") return path;
  return sanitizeEventReturnUrl(`${window.location.origin}${path}`) ?? path;
};

// The shared "sign in (or up), then come back here" URL. An unsafe returnTo
// (off-site, or an auth page itself) is dropped, leaving plain /auth?mode=...
/** On a return address: the person is in the middle of buying tickets, so sign-in asks them no optional or must question. */
export const BUYING_PARAM = "buying";

export const buildSignInHref = (returnTo: string | null, mode: "signin" | "signup" = "signin"): string => {
  const safe = sanitizeReturnTo(returnTo);
  return `/auth?mode=${mode}${safe ? `&returnTo=${encodeURIComponent(fullOnEventHost(safe))}` : ""}`;
};

export const stashPendingReturnTo = (returnTo: string | null) => {
  const safeReturnTo = sanitizeReturnTo(returnTo);
  if (!safeReturnTo) return;
  localStorage.setItem(AUTH_PENDING_RETURN_TO_KEY, safeReturnTo);
};

export const popPendingReturnTo = (): string | null => {
  const safeReturnTo = sanitizeReturnTo(localStorage.getItem(AUTH_PENDING_RETURN_TO_KEY));
  localStorage.removeItem(AUTH_PENDING_RETURN_TO_KEY);
  return safeReturnTo;
};