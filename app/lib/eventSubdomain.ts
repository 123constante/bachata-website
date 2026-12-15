import { londonTodayKey } from "@/lib/londonDate";

// Event subdomains (brief D1, #2147): https://<label>.bachatacalendar.co.uk is
// one event, https://<label>.bachatacalendar.co.uk/19-dec is one night of it.
// Pure host/path parsing + the server flag + reserved labels. The app serves the
// host itself (routes/index.tsx for "/", routes/event-night.tsx for "/<night>",
// both delegating to the /event loader; vercel.json rewrites do NOT change the
// path React Router sees). The checks that need the DB or the flag (miss -> www,
// www.<label> -> bare) live in the /event loader and read this module.

export const EVENT_SUBDOMAIN_DOMAIN = "bachatacalendar.co.uk";
export const EVENT_SUBDOMAIN_WWW_HOME = `https://www.${EVENT_SUBDOMAIN_DOMAIN}/`;

/** Labels that are infrastructure, never events. Keep in sync with vercel.json. */
export const RESERVED_LABELS: readonly string[] = [
  "www", "api", "admin", "app", "mail", "cdn", "static", "assets", "status", "blog", "docs",
];

/** The EVENT_SUBDOMAIN_LINKS server switch is gone: it was ON in prod and was removed
 *  2026-12-15. Always true; kept (with its signature) until the call sites go in M2c. */
export function eventSubdomainLinksEnabled(_env: Record<string, string | undefined> = process.env): boolean {
  return true;
}

/** Server env EVENT_SUBDOMAIN_TEST_LABELS: comma list of labels served on their own
 *  subdomain (prod test of one real event). Default empty. No longer gates anything
 *  now that the switch is gone; kept because organiserSubdomain.ts still imports it. */
export function eventSubdomainTestLabels(env: Record<string, string | undefined> = process.env): string[] {
  return (env.EVENT_SUBDOMAIN_TEST_LABELS ?? "")
    .split(",")
    .map((l) => l.trim().toLowerCase())
    .filter(Boolean);
}

/** Every <label>.<domain> may serve its event page: the switch is gone (ON in prod,
 *  removed 2026-12-15). Always true; signature kept until the call sites go in M2c. */
export function eventHostServable(_label: string, _env: Record<string, string | undefined> = process.env): boolean {
  return true;
}

export type EventHost =
  | { kind: "none" } // www, apex, *.vercel.app, localhost, reserved: behaves as today
  | { kind: "event"; label: string } // <label>.bachatacalendar.co.uk
  | { kind: "www-event"; label: string }; // www.<label>.bachatacalendar.co.uk

const LABEL_RE = /^[a-z0-9]+$/;
const SUFFIX = `.${EVENT_SUBDOMAIN_DOMAIN}`;

export function parseEventHost(rawHost: string | null | undefined): EventHost {
  if (!rawHost) return { kind: "none" };
  // A proxy may send "a.example, b.example"; the first is the client-facing one.
  const host = rawHost.split(",")[0].trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  if (!host.endsWith(SUFFIX)) return { kind: "none" };
  const prefix = host.slice(0, -SUFFIX.length);
  if (prefix.startsWith("www.")) {
    const label = prefix.slice(4);
    return LABEL_RE.test(label) && !RESERVED_LABELS.includes(label)
      ? { kind: "www-event", label }
      : { kind: "none" };
  }
  return LABEL_RE.test(prefix) && !RESERVED_LABELS.includes(prefix) ? { kind: "event", label: prefix } : { kind: "none" };
}

/** True when a CURRENT event slug can live on its own subdomain: one DNS label
 *  (no dashes yet) and not infrastructure. The one copy of this rule (D2a). */
export const isSubdomainLabel = (slug: string | null | undefined): slug is string =>
  !!slug && LABEL_RE.test(slug) && !RESERVED_LABELS.includes(slug);

/** Hosts whose /event/<ref> forwards to the subdomain (never *.vercel.app previews). */
export const isWwwOrApexHost = (rawHost: string | null | undefined): boolean => {
  const host = (rawHost ?? "").split(",")[0].trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  return host === `www.${EVENT_SUBDOMAIN_DOMAIN}` || host === EVENT_SUBDOMAIN_DOMAIN;
};

/** Canonical URL of an event page on its own subdomain (night pages canonical to this). */
export const eventSubdomainOrigin = (label: string): string => `https://${label}${SUFFIX}`;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const NIGHT_RE = /^\/?(\d{1,2})-([a-z]{3})(?:-(\d{4}))?\/?$/;

export type NightSpec = { day: number; month: number; year: number | null };

/** "/19-dec", "3-jan", "/19-dec-2027" -> {day, month(1-12), year|null}; anything else null. */
export function parseNightPath(path: string | null | undefined): NightSpec | null {
  if (!path) return null;
  const m = NIGHT_RE.exec(path.toLowerCase());
  if (!m) return null;
  const month = MONTHS.indexOf(m[2]) + 1;
  const day = Number(m[1]);
  if (month < 1 || day < 1 || day > 31) return null;
  return { day, month, year: m[3] ? Number(m[3]) : null };
}

/**
 * Pick the occurrence for a night, matched on the London calendar date key
 * (YYYY-MM-DD, as the snapshot's localDate carries it). No year: nearest
 * upcoming night with that day+month, else the most recent past one. No match
 * -> null (caller serves the plain event page, never a 404).
 */
export function pickNightOccurrenceId(
  occurrences: ReadonlyArray<{ occurrenceId: string; localDate: unknown }>,
  spec: NightSpec,
  todayKey: string = londonTodayKey(),
): string | null {
  const mm = String(spec.month).padStart(2, "0");
  const dd = String(spec.day).padStart(2, "0");
  const hits: Array<{ key: string; id: string }> = [];
  for (const o of occurrences) {
    const key = typeof o.localDate === "string" ? o.localDate.slice(0, 10) : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    if (key.slice(5) !== `${mm}-${dd}`) continue;
    if (spec.year !== null && key.slice(0, 4) !== String(spec.year)) continue;
    hits.push({ key, id: o.occurrenceId });
  }
  if (hits.length === 0) return null;
  hits.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const upcoming = hits.find((h) => h.key >= todayKey);
  return (upcoming ?? hits[hits.length - 1]).id;
}

/**
 * The calendar date (YYYY-MM-DD) a night path means when the event snapshot's
 * occurrence list does not carry it. That list is a 52-row window filled with
 * upcoming nights first, so a weekly series with a year of dates ahead has no
 * past nights in it at all. Year given: that exact date. No year: the most
 * recent past date with that day+month (an upcoming one would already be in
 * the window). Invalid calendar date (e.g. 31-feb) -> null.
 */
export function nightFallbackDateKey(spec: NightSpec, todayKey: string = londonTodayKey()): string | null {
  const mm = String(spec.month).padStart(2, "0");
  const dd = String(spec.day).padStart(2, "0");
  const thisYear = Number(todayKey.slice(0, 4));
  let year = spec.year ?? thisYear;
  if (spec.year === null && `${year}-${mm}-${dd}` > todayKey) year -= 1;
  const d = new Date(Date.UTC(year, spec.month - 1, spec.day));
  if (d.getUTCMonth() !== spec.month - 1 || d.getUTCDate() !== spec.day) return null;
  return `${year}-${mm}-${dd}`;
}

/** The day after a YYYY-MM-DD key (calendar RPC ranges end exclusive). */
export function nextDateKey(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
