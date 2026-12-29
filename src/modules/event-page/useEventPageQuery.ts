import { parkingText } from '@/lib/venueFacts';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { resolveEventImage } from '@/lib/utils';
import { pickEventCoverSource } from '@/lib/eventCoverImage';
import { safeExternalHref } from '@/lib/url';
import { asEventTimeZone, asWallClock, type WallClock } from '@/lib/time/wallClock';
import { forAskedNight } from '@/modules/event-page/noComingDate';
import type { EventPageCourse, EventPageDerivedLevel, EventPageEventLevel, EventPageKeyTimes, EventPageLateJoin, EventPagePerson, EventPagePromoCode, EventPageSnapshot, EventPageSnapshotOccurrence, EventPageTicket } from '@/modules/event-page/types';

// ---------------------------------------------------------------------------
// JSON helpers — safe extraction from untyped RPC payloads
// ---------------------------------------------------------------------------

type JsonRecord = Record<string, unknown>;

const asObject = (value: unknown): JsonRecord | null => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as JsonRecord;
};

const asString = (value: unknown): string | null => {
  return typeof value === 'string' && value.trim() ? value : null;
};

// Brand a stored wall-clock string as WallClock (null if absent). The event-page
// boundary producer -- see src/lib/time/wallClock.ts.
const asWallClockOrNull = (value: unknown): WallClock | null => {
  const s = asString(value);
  return s ? asWallClock(s) : null;
};

const asBoolean = (value: unknown): boolean => value === true;

const asNumber = (value: unknown): number | null => {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
};

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/**
 * The one mapping for the snapshot's public `version`. A non-negative safe
 * integer or null: absent (pre-version RPC), null, a string, an object, a
 * fraction, a negative or a value past 2^53 (precision already lost) all map
 * to null. Never throws -- a bad version must not block the page.
 */
const parseSnapshotVersion = (value: unknown): number | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;

const asEventLevel = (value: unknown): EventPageEventLevel => {
  const s = asString(value);
  return s === 'beginner' || s === 'intermediate' || s === 'advanced' || s === 'all_levels' ? s : null;
};

const DERIVED_LEVELS: readonly string[] = ['mostly_beginners', 'mixed', 'strong'];
const asDerivedLevel = (value: unknown): EventPageDerivedLevel | null => {
  const s = asString(value);
  return s !== null && DERIVED_LEVELS.includes(s) ? (s as EventPageDerivedLevel) : null;
};

const requireObject = (value: unknown, label: string): JsonRecord => {
  const objectValue = asObject(value);
  if (!objectValue) {
    throw new Error(`Invalid event page snapshot: ${label} must be an object`);
  }
  return objectValue;
};

const requireArray = (value: unknown, label: string): unknown[] => {
  if (!Array.isArray(value)) {
    throw new Error(`Invalid event page snapshot: ${label} must be an array`);
  }
  return value;
};

const requireString = (value: unknown, label: string): string => {
  const stringValue = asString(value);
  if (!stringValue) {
    throw new Error(`Invalid event page snapshot: ${label} must be a non-empty string`);
  }
  return stringValue;
};

// ---------------------------------------------------------------------------
// Occurrence normalizer
// ---------------------------------------------------------------------------

const parsePerson = (value: unknown, hrefBase: string | null, label: string): EventPagePerson | null => {
  const raw = requireObject(value, label);
  const id = requireString(raw.id, `${label}.id`);
  return {
    id,
    displayName: asString(raw.display_name),
    avatarUrl: asString(raw.avatar_url),
    href: hrefBase ? `${hrefBase}${id}` : null,
    // Organiser-only contact fields. Snapshot RPC includes them only for
    // organisers; lineup payloads omit them, in which case they read as null.
    website: asString(raw.website),
    instagram: asString(raw.instagram),
    facebook: asString(raw.facebook),
    contactPhone: asString(raw.contact_phone),
  };
};

const parsePeople = (value: unknown, hrefBase: string | null, label: string): EventPagePerson[] => {
  return requireArray(value, label)
    .map((item, index) => parsePerson(item, hrefBase, `${label}[${index}]`))
    .filter((item): item is EventPagePerson => item !== null);
};

const parseOccurrence = (value: unknown, label: string): EventPageSnapshotOccurrence | null => {
  if (value === null) return null;
  const raw = requireObject(value, label);
  const occurrenceId = requireString(raw.occurrence_id, `${label}.occurrence_id`);
  const lineup = requireObject(raw.lineup, `${label}.lineup`);
  return {
    occurrenceId,
    startsAt: asWallClockOrNull(raw.starts_at),
    endsAt: asWallClockOrNull(raw.ends_at),
    localDate: asWallClockOrNull(raw.local_date),
    timezone: asEventTimeZone(raw.timezone),
    isCancelled: asBoolean(raw.is_cancelled),
    cancellationReasonLabel: asString(raw.cancellation_reason_label),
    hasTimedSession: typeof raw.has_timed_session === 'boolean' ? raw.has_timed_session : null,
    // Add next month: event_view_p5 block_no; absent on older payloads -> null (= block 1).
    blockNo: typeof raw.block_no === 'number' && Number.isInteger(raw.block_no) ? raw.block_no : null,
    isLive: asBoolean(raw.is_live),
    isPast: asBoolean(raw.is_past),
    isUpcoming: asBoolean(raw.is_upcoming),
    lineup: {
      teachers: parsePeople(lineup.teachers, '/teachers/', `${label}.lineup.teachers`),
      djs: parsePeople(lineup.djs, '/djs/', `${label}.lineup.djs`),
      dancers: parsePeople(lineup.dancers, '/dancers/', `${label}.lineup.dancers`),
      vendors: parsePeople(lineup.vendors, '/vendors/', `${label}.lineup.vendors`),
      videographers: parsePeople(lineup.videographers, '/videographers/', `${label}.lineup.videographers`),
    },
  };
};

/** Anything but the three agreed shapes reads null: never a guessed late rule. */
const parseLateJoin = (value: unknown): EventPageLateJoin | null => {
  const raw = asObject(value);
  if (raw?.rule === 'no' || raw?.rule === 'any') return { rule: raw.rule };
  const upTo = asNumber(raw?.up_to);
  return raw?.rule === 'upto' && upTo !== null && Number.isInteger(upTo) && upTo >= 1 ? { rule: 'upto', upTo } : null;
};

/** A missing or unreadable `course` reads null: the page then renders from the occurrences alone. */
const parseCourse = (value: unknown): EventPageCourse | null => {
  const raw = asObject(value);
  if (!raw) return null;
  return {
    finished: raw.finished === true,
    classes: asArray(raw.classes).reduce<EventPageCourse['classes']>((acc, item) => {
      const c = asObject(item);
      const occurrenceId = asString(c?.occurrence_id);
      if (c && occurrenceId) {
        acc.push({ occurrenceId, date: asString(c.date) ?? '', runNo: asNumber(c.run_no) ?? 1, isExtra: c.is_extra === true });
      }
      return acc;
    }, []),
  };
};

// ---------------------------------------------------------------------------
// Top-level snapshot normalizer
// ---------------------------------------------------------------------------

// Exported for the RR7 framework-mode loader (app/routes/event.tsx) so the
// server prefetch parses identically to the client hook — the dehydrated cache
// entry must be byte-equal to what useEventPageQuery would produce, or hydration
// refetches. (spike/rr7-framework-mode)
export const parseEventPageSnapshot = (value: unknown): EventPageSnapshot | null => {
  if (value === null) return null;
  const payload = requireObject(value, 'snapshot');
  const eventId = requireString(payload.event_id, 'snapshot.event_id');
  const event = requireObject(payload.event, 'snapshot.event');
  const actions = requireObject(event.actions, 'snapshot.event.actions');
  const metaPub = asObject(event.meta_data_public) ?? {};
  const locationDefault = requireObject(payload.location_default, 'snapshot.location_default');
  const attendance = requireObject(payload.attendance, 'snapshot.attendance');
  if (!payload) return null;

  return {
    eventId,
    occurrenceId: asString(payload.occurrence_id),
    version: parseSnapshotVersion(payload.version),
    noDoor: payload.no_door === true,
    ...(typeof payload.has_coming_date === 'boolean' ? { hasComingDate: payload.has_coming_date } : {}),
    course: parseCourse(payload.course),
    event: {
      name: asString(event.name),
      description: asString(event.description),
      date: asWallClockOrNull(event.date),
      type: asString(event.type),
      format: asString(event.format),
      category: asString(event.category),
      timezone: asEventTimeZone(event.timezone),
      citySlug: asString(event.city_slug),
      location: asString(event.location),
      status: asString(event.status),
      lifecycleStatus: asString(event.lifecycle_status),
      // asString, deliberately: ended_on and ran_from are naive London date
      // strings and must reach the view as-stored. asWallClockOrNull would brand
      // them timestamps, which is what licenses the Date/Intl math that shifts a
      // 'YYYY-MM-DD' by a day either side of a BST boundary.
      endedOn: asString(event.ended_on),
      // Naive London 'YYYY-MM-DD' as-stored (pause-until W4); an absent key reads null.
      backOn: asString(event.back_on),
      ranFrom: asString(event.ran_from),
      // Not in prod until admin #2037 is applied: an absent key parses to null (unset).
      signupRule:
        event.signup_rule === 'drop_in' || event.signup_rule === 'sign_up_first' ? event.signup_rule : null,
      lateJoin: parseLateJoin(event.late_join),
      isPublished: event.is_published !== false,
      createdBy: asString(event.created_by),
      // No cover but a gallery: the first gallery picture is the cover
      // (pickEventCoverSource). imageUrl is what the cover tile, the video
      // poster, JSON-LD and og:image all read, so this is the one place.
      imageUrl:
        resolveEventImage(
          null,
          pickEventCoverSource(
            asString(event.cover_image_url) ?? asString(event.hero_image_url),
            asArray(event.photo_urls),
          ),
        ) ?? null,
      posterUrl: asString(event.poster_url),
      // Trimmed, so CoverBlock's `url !== imageUrl` dedupe matches the
      // (trimmed) gallery-fallback cover and never shows it twice.
      galleryUrls: asArray(event.photo_urls)
        .map((s) => asString(s)?.trim() ?? null)
        .filter((s): s is string => s !== null),
      videoUrls: asArray(event.video_urls)
        .map((s) => asString(s))
        .filter((s): s is string => s !== null),
      musicStyles: asArray(event.music_styles)
        .map((s) => asString(s))
        .filter((s): s is string => s !== null),
      // The public view sends payment_methods as a jsonb array of codes (_public_payment_methods_v1);
      // older shapes sent the stored comma text. Accept both, else the pay line and door wording never show.
      paymentMethods: Array.isArray(event.payment_methods)
        ? (event.payment_methods.filter((c): c is string => typeof c === 'string' && c.trim() !== '').join(',') || null)
        : asString(event.payment_methods),
      level: asEventLevel(event.level),
      derivedLevel: asDerivedLevel(event.derived_level),
      levelVoteCount: typeof event.level_vote_count === 'number' ? event.level_vote_count : null,
      keyTimes: (() => {
        const kt = asObject(event.key_times);
        if (!kt) return null;
        const classes = asObject(kt.classes);
        const party = asObject(kt.party);
        if (!classes && !party) return null;
        const result: EventPageKeyTimes = {};
        if (classes) result.classes = { start: asString(classes.start) ?? '', end: asString(classes.end) ?? '' };
        if (party) result.party = { start: asString(party.start) ?? '', end: asString(party.end) ?? '' };
        return result;
      })(),
      metaDataPublic: asObject(event.meta_data_public) ?? {},
      tickets: (() => {
        // Workstream 3 of the long-term cleanup unified pass/promo shapes
        // across admin + series + Website. Strict parser: rows without `id`
        // are dropped (only ever indicates malformed data; admin generates
        // ids on create per OccurrenceEditorPage.tsx).
        const raw = asObject(event.meta_data_public);
        return asArray(raw?.tickets).reduce<EventPageTicket[]>((acc, item) => {
          const t = asObject(item);
          const kind = t?.kind === 'course' || t?.kind === 'one_class' ? t.kind : null;
          // A typed course price is known by its kind, so it needs no id of its own.
          const id = asString(t?.id) ?? kind;
          if (!id) return acc;
          // price/quantity arrive as strings from the unified pass editor,
          // but older admin rows persisted JSON numbers -- asString silently
          // dropped those, so real prices never reached the page or its
          // JSON-LD offers. Accept both shapes.
          acc.push({
            id,
            name: asString(t?.name) ?? '',
            // `price` alone has NO '' default, unlike name/quantity/description:
            // it feeds buildEventJsonLd, and '' is not null, so it cleared the
            // builder's `!= null` guard and published `price: ""` -- invalid
            // structured data, live on prod until 2026-09-08
            // (/event/bachazouk-bootcamp-leader-workshop). A row with no price
            // is priceless; null is how the offer says so by omitting the field.
            price: typeof t?.price === 'number' ? String(t.price) : asString(t?.price),
            currency: asString(t?.currency),
            quantity: typeof t?.quantity === 'number' ? String(t.quantity) : asString(t?.quantity) ?? '',
            description: asString(t?.description) ?? '',
            ...(kind ? { kind } : {}),
          });
          return acc;
        }, []);
      })(),
      promoCodes: (() => {
        const raw = asObject(event.meta_data_public);
        return asArray(raw?.promo_codes).reduce<EventPagePromoCode[]>((acc, item) => {
          const p = asObject(item);
          const id = asString(p?.id);
          if (!id) return acc;
          const discountType = asString(p?.discount_type);
          acc.push({
            id,
            code: asString(p?.code) ?? '',
            discount_type: discountType === 'fixed' ? 'fixed' : 'percent',
            discount_amount: typeof p?.discount_amount === 'number' ? p.discount_amount : 0,
            currency: asString(p?.currency) ?? '',
            limit: asString(p?.limit) ?? '',
            valid_until: asString(p?.valid_until) ?? '',
          });
          return acc;
        }, []);
      })(),
      actions: {
        // Render-time defence: bad ticket_url values (e.g. legacy junk from
        // before validation was tightened on 2026-05-12) fall through to
        // null so no broken Tickets button is rendered. DB CHECK +
        // admin_save_event_v2 wrapper validation prevent new bad values,
        // but this is the floor for anything that slipped through.
        ticketUrl: safeExternalHref(asString(actions.ticket_url)) ?? null,
        websiteUrl: asString(actions.website_url),
        facebookUrl: asString(actions.facebook_url),
        instagramUrl: asString(actions.instagram_url),
        whatsappLink: safeExternalHref(asString(metaPub.whatsapp_link)) ?? null,
        tiktokUrl: asString(metaPub.tiktok_url),
        livestreamUrl: asString(metaPub.livestream_url),
        pricing: (actions.pricing as Json | null | undefined) ?? null,
      },
      // Per-occurrence "featured" override (admin migration 20260531200000).
      // null = inherit series default. Series-level featured is not yet a
      // snapshot field; UI consumers can layer that in later.
      featured: typeof event.featured === 'boolean' ? event.featured : null,
    },
    organisers: parsePeople(payload.organisers, '/organisers/', 'snapshot.organisers'),
    organiserCard: (() => {
      const card = asObject(payload.organiser_card);
      const slot1 = asString(card?.slot_1);
      const slot2 = asString(card?.slot_2);
      // No screen sets these any more, so new events store neither: show website + Instagram.
      if (!slot1 && !slot2) return { slot1: 'website', slot2: 'instagram' };
      return { slot1, slot2 };
    })(),
    occurrences: requireArray(payload.occurrences, 'snapshot.occurrences')
      .map((item, index) => parseOccurrence(item, `snapshot.occurrences[${index}]`))
      .filter((item): item is EventPageSnapshotOccurrence => item !== null),
    occurrenceEffective: parseOccurrence(payload.occurrence_effective ?? null, 'snapshot.occurrence_effective'),
    locationDefault: {
      city: locationDefault.city
        ? {
            id: asString(requireObject(locationDefault.city, 'snapshot.location_default.city').id),
            name: asString(requireObject(locationDefault.city, 'snapshot.location_default.city').name),
            slug: asString(requireObject(locationDefault.city, 'snapshot.location_default.city').slug),
          }
        : null,
      venue: (() => {
        if (!locationDefault.venue) return null;
        const v = requireObject(locationDefault.venue, 'snapshot.location_default.venue');
        const tj = asObject(v.transport_json);
        return {
          linkable: v.linkable !== false,
          id: asString(v.id),
          name: asString(v.name),
          address: asString(v.address_line),
          postcode: asString(v.postcode),
          google_maps_link: asString(v.google_maps_link),
          image_url: asString(v.image_url),
          gallery_urls: asArray(v.gallery_urls)
            .map((s) => asString(s))
            .filter((s): s is string => s !== null),
          transport_json: tj
            ? {
                notes: asString(tj.notes) ?? undefined,
                nearest_stations: asArray(tj.nearest_stations).reduce<
                  Array<{ station: string; line_names: string[]; walking_distance_minutes: number; mode: string | null }>
                >((acc, item) => {
                  const s = asObject(item);
                  if (!s) return acc;
                  acc.push({
                    station: asString(s.station) ?? '',
                    line_names: asArray(s.line_names)
                      .map((l) => asString(l))
                      .filter((l): l is string => l !== null),
                    walking_distance_minutes: asNumber(s.walking_distance_minutes) ?? 0,
                    mode: asString(s.mode),
                  });
                  return acc;
                }, []),
              }
            : null,
          description: asString(v.description),
          capacity: asNumber(v.capacity),
          floor_type: asString(v.floor_type),
          facilities_new: asArray(v.facilities_new)
            .map((s) => asString(s))
            .filter((s): s is string => s !== null),
          parking: parkingText(v.parking_json) ?? asString(v.parking),
          wheelchair: asString(v.wheelchair),
          id_required: typeof v.id_required === 'boolean' ? v.id_required : null,
          cloakroom_available: typeof v.cloakroom_available === 'boolean' ? v.cloakroom_available : null,
          bar_available: typeof v.bar_available === 'boolean' ? v.bar_available : null,
          timezone: asEventTimeZone(v.timezone),
        };
      })(),
      timezone: asEventTimeZone(locationDefault.timezone),
    },
    attendance: {
      goingCount: asNumber(attendance.going_count) ?? 0,
      interestedCount: asNumber(attendance.interested_count) ?? 0,
      currentUserStatus: asString(attendance.current_user_status),
      preview: parsePeople(attendance.preview, null, 'snapshot.attendance.preview'),
    },
  };
};

// ---------------------------------------------------------------------------
// React Query hook
// ---------------------------------------------------------------------------

export const eventPageQueryKey = (eventId?: string | null, occurrenceId?: string | null) => [
  'event-page-snapshot',
  eventId ?? null,
  occurrenceId ?? null,
] as const;

export const useEventPageQuery = (eventId?: string | null, occurrenceId?: string | null) => {
  return useQuery<EventPageSnapshot | null, Error>({
    queryKey: eventPageQueryKey(eventId, occurrenceId),
    queryFn: async () => {
      if (!eventId) return null;

      // Phase 5.6 cutover: route through event_view_p5(snapshot_compat). Compat
      // is byte-equal to the legacy get_event_page_snapshot_v2 by delegation
      // (admin migration 20260601030000).
      const { data, error } = await supabase.rpc('event_view_p5' as never, {
        p_target: {
          series_id: eventId,
          ...(occurrenceId ? { occurrence_id: occurrenceId } : {}),
        },
        p_viewer: { role: 'anon', shape: 'snapshot_compat' },
      } as never);
      if (error) {
        // Wrap raw PostgrestError so error message is properly typed and serializable.
        throw new Error(error.message ?? JSON.stringify(error));
      }

      return forAskedNight(parseEventPageSnapshot(data), occurrenceId);
    },
    enabled: Boolean(eventId),
    // Matches the ISR edge window (s-maxage=3600, detailLoader cacheHeaders):
    // the SSR loader dehydrates this exact key, so a shorter staleTime made
    // every cache-HIT page re-issue the RPC it was just served with on mount.
    // refetchOnWindowFocus (global default: true) still refreshes stale tabs.
    staleTime: 1000 * 60 * 60,
  });
};
