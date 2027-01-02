// /api/ics/calendar — RESOURCE ROUTE (loader only, no component). iCal
// subscription feed for external calendar apps (Google/Apple/Outlook poll
// this URL). Returns text/calendar (RFC 5545), upcoming events in the next
// 90 days.
//
// Delivered as a framework resource route, NOT a /api/*.ts serverless
// function: under the react-router preset + Build Output API, Vercel does
// not route the top-level /api functions (they fall through to the SSR
// handler — see app/routes/api.revalidate.tsx for the full diagnosis). This
// was previously api/ics/calendar.ts, silently broken in prod.
//
// Query params:
//   city_slug      filter by city (e.g. london-gb)
//   organiser_id   UUID — filter to one organiser's events
//   type           party | class | course | festival | workshop
//
// Subscribe via webcal:// or paste the https:// URL into any calendar app.
import { supabase } from "@/integrations/supabase/client";
import {
  parsePublicEventsListRow,
  type PublicEventsListRow,
} from "../lib/publicEventsList";
import {
  TIME_TBC_LABEL,
  festivalWholeDayRange,
  icsDateLines,
  isTimeToBeConfirmed,
  wallClockDateKey,
  wallClockHour,
  wallClockToInstant,
  type WallClock,
} from "@/lib/time/wallClock";
import { isFestivalByFormat } from "@/lib/eventFormat";
import { addDaysToKey } from "@/lib/londonDate";
import { ROLLOVER_HOUR } from "@/lib/programDayRollover";
import { fetchFestivalDetail } from "@/modules/event-page/useFestivalDetailQuery";
import type { Route } from "./+types/api.ics.calendar";

// The row shape is DERIVED from the regenerated schema (see eventRpcs.ts), not
// hand-declared here -- a hand-written interface silently drifts from the wire.
type FeedEvent = PublicEventsListRow;

// ─── ICS helpers (mirrors src/modules/event-page/bento/utils/ics.ts) ─────────

const compact = (d: Date): string =>
  d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

// Convert a stored local-as-UTC wall clock into a true UTC instant using the
// event timezone. Delegates to the shared, unit-tested wallClockToInstant rather
// than re-implementing the offset probe: the module version also tolerates the
// SPACE-separated wire form and falls back to Europe/London on a bad IANA zone,
// both of which the local copy silently failed (returning null = a dropped
// DTSTART).
const naiveLocalToCompactUtc = (
  wc: WallClock | null,
  timezone: string | null,
): string | null => {
  // `?? undefined` (not `|| "Europe/London"`): an explicit null would override
  // the parameter default rather than fall back to it.
  const instant = wallClockToInstant(wc, timezone ?? undefined);
  return instant ? compact(instant) : null;
};

const escapeIcsText = (v: string): string =>
  v.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");

const foldLine = (line: string): string => {
  if (line.length <= 75) return line;
  const chunks: string[] = [];
  let i = 0;
  while (i < line.length) {
    chunks.push(line.slice(i, i + 75));
    i += 75;
  }
  return chunks.join("\r\n ");
};

/** Adds town and postcode, each only when the text before it does not already carry it. */
function icsLocation(ev: FeedEvent, postcode: string | undefined): string | null {
  const parts = [ev.venue_name, ev.venue_address].filter(Boolean) as string[];
  if (!parts.length) return null;
  const squash = (s: string) => s.replace(/\s+/g, "").toLowerCase();
  for (const extra of [ev.city_name, postcode]) {
    if (extra?.trim() && !squash(parts.join(",")).includes(squash(extra))) parts.push(extra.trim());
  }
  return parts.join(", ");
}

/** Postcodes by venue id. A failure only costs the postcode, never the feed. */
async function venuePostcodes(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const { data, error } = await supabase.rpc("get_public_venues_list_v4");
  if (error) console.error("[ics/calendar] venues_rpc_error", { message: error.message });
  for (const row of (data ?? []) as unknown as Array<{ id?: string; postcode?: string | null }>) {
    if (row?.id && row.postcode) map.set(row.id, row.postcode);
  }
  return map;
}

type FestivalSpan = { first: string | null; last: string | null };

/** First and last PROGRAMME day by festival, from the reader the festival page uses. The feed row
 *  alone cannot say it: ends_at is the closing party's end (the morning after the last day), or
 *  null. A failure costs only this precision: festivalDateLines then reads the row. */
async function festivalSpans(events: FeedEvent[]): Promise<Map<string, FestivalSpan>> {
  const ids = [...new Set(events.filter(isFestivalByFormat).map((ev) => ev.event_id))];
  const map = new Map<string, FestivalSpan>();
  await Promise.all(ids.map(async (id) => {
    try {
      const dates = (await fetchFestivalDetail(id))?.dates;
      if (dates) map.set(id, { first: wallClockDateKey(dates.localStart), last: wallClockDateKey(dates.localEnd) });
    } catch (e) {
      console.error("[ics/calendar] festival_rpc_error", { message: e instanceof Error ? e.message : String(e) });
    }
  }));
  return map;
}

/** A festival is whole days, first to last, never a clock time. */
function festivalDateLines(ev: FeedEvent, span: FestivalSpan | undefined): string[] {
  const first = ev.occurrence_date ?? wallClockDateKey(ev.starts_at) ?? span?.first ?? null;
  let last = wallClockDateKey(ev.ends_at);
  // An end before 08:00 is the night before running late, not one more festival day.
  if (last && (wallClockHour(ev.ends_at) ?? ROLLOVER_HOUR) < ROLLOVER_HOUR) last = addDaysToKey(last, -1);
  // The programme's last day belongs to the row that opens the festival.
  if (span?.last && span.first === first) last = span.last;
  const range = festivalWholeDayRange(first, last);
  return range ? [`DTSTART;VALUE=DATE:${range.start}`, `DTEND;VALUE=DATE:${range.end}`] : [];
}

function buildVEvent(ev: FeedEvent, nowStamp: string, publicOrigin: string, postcode?: string, span?: FestivalSpan): string {
  // A date with no timed session is an all-day entry on its date (admin 20261109920000).
  const timeTbc = isTimeToBeConfirmed(ev.has_timed_session);
  const dateLines = isFestivalByFormat(ev)
    ? festivalDateLines(ev, span)
    : icsDateLines(timeTbc, ev.starts_at, ev.ends_at, (wc) => naiveLocalToCompactUtc(wc, ev.city_timezone));
  const uid = `${ev.occurrence_id}@bachatacalendar.co.uk`;
  const url = `${publicOrigin}/event/${encodeURIComponent(ev.event_id)}`;
  const location = icsLocation(ev, postcode);

  const descParts: string[] = [];
  if (ev.type) descParts.push(ev.type.charAt(0).toUpperCase() + ev.type.slice(1));
  if (ev.organiser_name) descParts.push(`By ${ev.organiser_name}`);
  if (timeTbc) descParts.push(TIME_TBC_LABEL);
  descParts.push(url);

  const lines = [
    "BEGIN:VEVENT",
    foldLine(`UID:${uid}`),
    `DTSTAMP:${nowStamp}`,
    ...dateLines.map(foldLine),
    foldLine(`SUMMARY:${escapeIcsText(ev.name)}`),
    ev.is_cancelled ? "STATUS:CANCELLED" : null,
    location ? foldLine(`LOCATION:${escapeIcsText(location)}`) : null,
    foldLine(`DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`),
    foldLine(`URL:${url}`),
    "END:VEVENT",
  ].filter((x): x is string => typeof x === "string");

  return lines.join("\r\n");
}

// ─── Param helpers ───────────────────────────────────────────────────────────

const PUBLIC_ORIGIN = "https://www.bachatacalendar.co.uk";

function asUuid(v: string | null): string | null {
  if (v === null) return null;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) return null;
  return v;
}

// ─── Loader ──────────────────────────────────────────────────────────────────

export async function loader({ request }: Route.LoaderArgs): Promise<Response> {
  const url = new URL(request.url);
  const q = url.searchParams;
  const citySlug = q.get("city_slug");
  const organiserId = asUuid(q.get("organiser_id"));
  const type = q.get("type");

  const today = new Date();
  const fromDate = today.toISOString().split("T")[0];
  const toDate = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  // The RPC clamps p_limit to 100 server-side (LEAST(..., 100)) regardless of
  // what we ask for, so a single call silently truncates any window holding
  // more than 100 events -- the 90-day window currently holds 423. Page with
  // p_offset until a page comes back short. PAGE_CAP bounds worst-case RPC
  // calls per request if the population ever grows unexpectedly large.
  const PAGE_SIZE = 100;
  const PAGE_CAP = 20;
  const events: FeedEvent[] = [];
  for (let page = 0; page < PAGE_CAP; page++) {
    // Typed call: no `as never`. Nullable filters become `undefined` so the
    // RPC's own DEFAULT NULL applies (PostgREST omits the key) -- same
    // resulting query.
    const { data, error } = await supabase.rpc("get_public_events_list_v2", {
      p_city_slug: citySlug ?? undefined,
      p_from_date: fromDate ?? undefined,
      p_to_date: toDate ?? undefined,
      p_organiser_id: organiserId ?? undefined,
      p_type: type ?? undefined,
      p_limit: PAGE_SIZE,
      p_offset: page * PAGE_SIZE,
    });

    if (error) {
      console.error("[ics/calendar] rpc_error", { message: error.message });
      return new Response("Could not load events", { status: 500 });
    }

    const pageRows = (data ?? []).map(parsePublicEventsListRow);
    events.push(...pageRows);
    if (pageRows.length < PAGE_SIZE) break;
  }

  // Only derive a per-city name from the DATA when the request was actually
  // filtered to one city -- otherwise events[0] is an arbitrary sort-order
  // pick and names the whole feed after whichever city happens to sort first.
  // A filtered-but-currently-empty window (e.g. a quiet city with nothing in
  // the next 90 days) still falls back to the REQUESTED slug -- the caller
  // named a real city, so echoing it back is not a fabrication the way
  // events[0] on an unfiltered feed would be.
  const cityName = citySlug
    ? events[0]?.city_name ?? citySlug.split("-")[0]
    : null;
  const calName = cityName
    ? `Bachata Calendar — ${cityName.charAt(0).toUpperCase() + cityName.slice(1)}`
    : "Bachata Calendar";

  const nowStamp = compact(new Date());
  const [postcodes, spans] = await Promise.all([
    events.length ? venuePostcodes() : new Map<string, string>(),
    festivalSpans(events),
  ]);
  const vevents = events.map((ev) =>
    buildVEvent(ev, nowStamp, PUBLIC_ORIGIN, ev.venue_id ? postcodes.get(ev.venue_id) : undefined, spans.get(ev.event_id)),
  );

  const calLines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Bachata Calendar//Event Feed//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    foldLine(`X-WR-CALNAME:${escapeIcsText(calName)}`),
    // VEVENT DTSTART/DTEND are already emitted as Z-suffixed absolute UTC
    // instants (see naiveLocalToCompactUtc/compact above), so this label is
    // cosmetic only -- but hardcoding a single city's zone here was actively
    // wrong once the window spans events outside it (e.g. Africa/Tunis).
    "X-WR-TIMEZONE:UTC",
    "REFRESH-INTERVAL;VALUE=DURATION:P1D",
    "X-PUBLISHED-TTL:P1D",
    ...vevents,
    "END:VCALENDAR",
  ];

  const body = calLines.join("\r\n");

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="bachata-calendar.ics"',
      "Cache-Control": "public, max-age=3600, s-maxage=21600, stale-while-revalidate=3600",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
