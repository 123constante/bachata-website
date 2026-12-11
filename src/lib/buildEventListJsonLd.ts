/**
 * buildEventListJsonLd - Schema.org ItemList of Event nodes for the home
 * page's "this week" list. Emitted as an inline <script> so search engines
 * can surface event rich results. Mirrors buildVenueJsonLd's "optional fields
 * just drop out" approach: any missing value is omitted, never null.
 *
 * Per the SEO master plan: JSON-LD across key surfaces. The home page is the
 * highest-traffic surface, so an ItemList of upcoming Events is the biggest
 * rich-result lever here.
 */
import type { CalendarEventRow } from '@/integrations/supabase/eventRpcs';
import { absoluteEventHref } from '@/lib/seo/eventHref';
import { type WallClock, wallClockToInstant } from '@/lib/time/wallClock';
import { serialiseJsonLd } from '@/lib/serialiseJsonLd';
import { EVENT_ATTENDANCE_MODE_OFFLINE } from '@/lib/claims';

// The stored clock is local-as-UTC; converting with Europe/London yields the
// true instant Google needs (a raw stamp is +1h in BST AND invalid ISO 8601 --
// space separator). occurrence_starts_at / occurrence_ends_at already carry the
// correct per-row date -- incl. the next day for a cross-midnight party and the
// last day of a multi-day festival -- so we convert them directly. (Composing
// from instance_date + time-of-day, as an earlier revision did, put a
// cross-midnight endDate BEFORE its startDate on ~26% of rows.)
const LONDON = 'Europe/London';
const toInstantIso = (wc: WallClock | null): string | null =>
  wallClockToInstant(wc, LONDON)?.toISOString() ?? null;

export interface BuildEventListJsonLdInput {
  events: CalendarEventRow[];
  /** Absolute origin, e.g. 'https://bachatacalendar.co.uk'. */
  origin: string;
  /** Cap the number of events emitted to keep the payload sane. */
  limit?: number;
}

// City slugs are stored as `<city>-<country>` (e.g. `london-gb`). Strip the
// 2-letter country suffix before turning the rest into a Title Case display
// name so Schema.org's addressLocality reads like "London" not "London gb".
// Returns null for a slug that resolves to nothing, so the caller omits the
// field rather than emitting an empty string.
const slugToLocality = (slug: string | null | undefined): string | null => {
  if (!slug) return null;
  const withoutCountry = slug.replace(/-[a-z]{2}$/i, '');
  const locality = withoutCountry
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
  return locality || null;
};

export const buildEventListJsonLd = ({
  events,
  origin,
  limit = 25,
}: BuildEventListJsonLdInput): Record<string, unknown> => {
  const itemListElement: Array<Record<string, unknown>> = [];
  for (const e of events) {
    if (itemListElement.length >= limit) break;

    // PHASE-Q GATE: city_timezone is asEventTimeZone-normalised at the codec
    // ('UTC' -> null -> London-safe). Only London rows get a converted instant;
    // non-London (Tunis/Madrid) rows are held out until the convention is verified.
    const tz = e.city_timezone;
    if (tz != null && tz !== 'Europe/London') continue;

    // A valid schema.org Event needs a startDate; skip rows we can't convert.
    const startDate = toInstantIso(e.occurrence_starts_at);
    if (!startDate) continue;

    const eventUrl = absoluteEventHref(origin, e);
    // A row with no city_slug used to be called London. Every row this feed
    // emits today IS London (the Phase-Q gate above holds every other timezone
    // out), which is exactly what made the default invisible rather than
    // harmless: it was a claim the data had never supported, waiting for the
    // gate to lift. Unknown locality, no addressLocality.
    const locality = slugToLocality(e.city_slug);
    // Description: emit only what the row actually carries. The template this
    // replaces was generated prose that described nothing -- and 0 of the 25
    // rows this page emits today carry a real description, so every description
    // in the ItemList was manufactured from the event's own title.
    // meta_data is jsonb, so this can be a non-string (an object would land in
    // the JSON-LD where schema.org wants Text), whitespace-only, or arbitrarily
    // long -- and it is inlined x25 into the homepage's server HTML.
    // buildEventJsonLd trims and caps at 5000 for exactly that reason; match it.
    const rawDescription = (e.meta_data as unknown as { description?: unknown } | null)
      ?.description;
    const description =
      typeof rawDescription === 'string' && rawDescription.trim()
        ? rawDescription.trim().slice(0, 5000)
        : null;

    const event: Record<string, unknown> = {
      '@type': 'Event',
      name: e.name,
      startDate,
      url: eventUrl,
      // is_cancelled rides on the wire and was previously unread: every node
      // asserted EventScheduled, a cancelled occurrence included.
      eventStatus: e.is_cancelled
        ? 'https://schema.org/EventCancelled'
        : 'https://schema.org/EventScheduled',
      eventAttendanceMode: EVENT_ATTENDANCE_MODE_OFFLINE,
    };
    if (description) event.description = description;

    // Organizer: the row carries primary_organiser_name and it was DISCARDED,
    // so all 25 nodes named Bachata Calendar as the organiser of nights run by
    // 19 different businesses. Emit the real name, or omit the field entirely.
    // No performer and no offers node: this feed carries no lineup and no
    // ticket data at all, so both were pure invention (a "Bachata Artists"
    // PerformingGroup, and an Offer asserting InStock for a non-existent sale).
    const organiserName = e.primary_organiser_name?.trim();
    if (organiserName) {
      event.organizer = { '@type': 'Organization', name: organiserName };
    }

    const endDate = toInstantIso(e.occurrence_ends_at);
    if (endDate) event.endDate = endDate;
    if (Array.isArray(e.photo_url) && e.photo_url.length > 0) {
      event.image = [e.photo_url[0]];
    }
    // addressCountry was the literal 'GB' here too, and is DELETED rather than
    // derived -- same call as buildEventJsonLd. Deriving it here is worse than
    // there, not better: the Phase-Q gate above only skips rows with a non-null
    // non-London timezone, so a row with a null city_timezone and a foreign
    // city_slug would emit a real foreign country beside a startDate converted
    // in Europe/London. A correct country on a wrong instant is a new false
    // claim, not a fixed one. The gate leak has to be closed before the
    // derivation lands here at all; both are queued together.
    const address: Record<string, string> = { '@type': 'PostalAddress' };
    if (locality) address.addressLocality = locality;
    const placeName = e.location || locality;
    // city_slug is genuinely nullable on the wire (eventRpcs' NullableWireCol:
    // rows predating the backfill), so with no `location` string either, this
    // Place would carry an address object with no address in it. An empty
    // container states nothing while looking like it states something; emit
    // only what has content, and omit `location` when there is none.
    //
    // `placeName` alone is the whole condition here, unlike buildEventJsonLd
    // where a street address can exist without a name. `address` gains only
    // `addressLocality`, from `locality` -- and `placeName` is
    // `e.location || locality`, so a filled address implies a name. An
    // `|| hasAddress` disjunct here was dead: mutating it away left all 17
    // cases green because no input can reach it.
    if (placeName) {
      const place: Record<string, unknown> = { '@type': 'Place' };
      place.name = placeName;
      if (locality) place.address = address;
      event.location = place;
    }

    itemListElement.push({
      '@type': 'ListItem',
      position: itemListElement.length + 1,
      item: event,
    });
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement,
  };
};

/**
 * Stringify the payload for a <script type="application/ld+json"> tag, or null
 * when no eligible events remain (e.g. an all-non-London feed under the Phase-Q
 * gate) -- the caller then omits the script rather than emit an empty ItemList.
 */
export const renderEventListJsonLd = (input: BuildEventListJsonLdInput): string | null => {
  const payload = buildEventListJsonLd(input);
  const items = payload.itemListElement as unknown[];
  return items.length > 0 ? serialiseJsonLd(payload) : null;
};
