// Screen-check cases: the event page, round 2 (top boxes, Group chat, Who's going, I'm going pop-up).
// Same export shape as screen-check.cases.mjs; how-to in docs/screen-check.md. Fake data only.
//
// /event/:id loads its event on the SERVER (app/routes/event.tsx loader), where the runner's browser
// stub cannot reach. So this file is also a Node preload: `env.NODE_OPTIONS` imports it into the dev
// server, and with SCREEN_CHECK_EVENT_SSR=1 it answers the server's Supabase calls from EVENTS below
// (resolve_public_event_ref_v1 and event_view_p5; anything else gets an empty answer). The browser's
// calls are answered from each case's `rpc` map as usual. Nothing reaches a real project.
import { fileURLToPath } from 'node:url';

const TODAY = '2026-12-18'; // the mockup's night: Friday 18 December
const id = (n) => `e1000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const OCC = 'f1000000-0000-4000-8000-000000000001';
// Stand-in pictures (no network): plain colour fills.
const PIC = (c) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='600' height='800'><rect width='600' height='800' fill='${c}'/></svg>`)}`;
const NAMES = ['Urszula', 'Karla', 'Jaroslava', 'Jacqueline', 'Orlin', 'Rebecca', 'Sam'];

/** An event_view_p5 snapshot_compat answer, modelled on a live one (2026-12-18 shape survey). */
const snapshot = (eventId, o = {}) => {
  const occ = {
    lineup: { djs: [], dancers: [], vendors: [], teachers: [], videographers: [] },
    starts_at: `${TODAY}T20:00:00+00:00`, ends_at: '2026-12-19T01:00:00+00:00', local_date: TODAY, timezone: 'Europe/London',
    is_live: false, is_past: false, is_upcoming: true, is_cancelled: false, occurrence_id: OCC, has_timed_session: true,
    cancellation_reason_label: null, ...o.occ,
  };
  return {
    version: 1, no_door: false, event_id: eventId, occurrence_id: OCC, organiser_byline: null, byline_organisers: [],
    event: {
      name: 'Example Social', type: 'social', level: null, format: 'social', status: 'published', category: 'social', back_on: null,
      ended_on: null, featured: false, ran_from: null, key_times: null, created_by: null, night_note: null, photo_urls: [], video_urls: [],
      description: null, signup_rule: null, is_published: true, music_styles: [], derived_level: null, hero_image_url: null,
      cover_image_url: PIC('#6b3f5a'), payment_methods: null, level_vote_count: 0, lifecycle_status: 'live',
      meta_data_public: { whatsapp_link: 'https://chat.whatsapp.com/ExampleGroup', ...o.meta },
      actions: { pricing: null, ticket_url: 'https://tickets.example/night', website_url: null, facebook_url: null, instagram_url: null, ...o.actions },
      ...o.event,
    },
    attendance: { preview: [], going_count: 0, interested_count: 0, current_user_status: null },
    organisers: [], organiser_card: null, occurrences: [occ], occurrence_effective: occ,
    location_default: {
      timezone: 'Europe/London',
      city: { id: 'c1000000-0000-4000-8000-000000000001', name: 'London', slug: 'london-gb' },
      venue: {
        id: 'v1000000-0000-4000-8000-000000000001', name: 'Magdalen Hall', address_line: 'Purbrook Street', postcode: 'SE1 3DQ',
        timezone: 'Europe/London', image_url: PIC('#4a5d6e'), gallery_urls: [], facilities_new: [], capacity: null,
        floor_type: null, description: null, google_maps_link: 'https://maps.example/magdalen-hall',
        transport_json: { nearest_stations: [{ mode: 'rail', station: 'London Bridge Station', line_names: [], walking_distance_minutes: 12 }] },
        ...o.venue,
      },
    },
  };
};

/** Event id -> server answer. A case picks its event by id in its URL. */
export const EVENTS = {
  [id(1)]: snapshot(id(1)),
};

// ---- Node preload (dev server only) ---------------------------------------------------------
if (process.env.SCREEN_CHECK_EVENT_SSR === '1') {
  const real = globalThis.fetch;
  const json = (v) => new Response(JSON.stringify(v), { status: 200, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url ?? String(input));
    if (!url.hostname.endsWith('.supabase.co')) return real(input, init);
    let body = {};
    try { body = JSON.parse(init?.body ?? (typeof input === 'object' && input.body ? await input.clone().text() : '{}')); } catch { body = {}; }
    const name = url.pathname.match(/\/rpc\/([\w-]+)$/)?.[1];
    if (name === 'resolve_public_event_ref_v1') return json(EVENTS[body.p_param] ? { id: body.p_param, slug: null } : null);
    if (name === 'event_view_p5') return json(EVENTS[body.p_target?.series_id] ?? null);
    return json(name ? null : []);
  };
}

// A signed-in dancer with a finished profile (the mockup's "Signed in" state).
const FINISHED = { _my_dancer_profile_id_v1: 'b1000000-0000-4000-8000-000000000001', profile_complete_v1: true };
const GOING = (n = NAMES.length, extra = {}) => ({
  ...FINISHED,
  event_view_p5: (b) => ({ body: EVENTS[b.p_target?.series_id] ?? null }),
  get_my_going_v1: { upcoming: [], past: [] },
  series_level_summary_p5_v1: { series_id: id(1), vote_count: 0, threshold: 5, counts: null, derived_level: null, my_level: null },
  get_nights_going_v1: [{ occurrence_id: OCC, going_count: n, people: NAMES.slice(0, n).map((first_name, i) => ({ dancer_profile_id: `d1000000-0000-4000-8000-00000000000${i}`, first_name, photo_url: null })) }],
  ...extra,
});
const EVENT = `/event/${id(1)}`;

export default {
  env: {
    NODE_OPTIONS: `--import ${fileURLToPath(import.meta.url)}`, SCREEN_CHECK_EVENT_SSR: '1',
    VERCEL_ENV: 'preview', VITE_ENABLE_GOING_PREVIEW: 'true', VITE_ENABLE_VENUE_ADD: 'true',
  },
  cases: [
    { key: 'full-page', steps: [{ goto: EVENT }], reach: 'Magdalen Hall', rpc: GOING(), anchors: {} },
  ],
  exceptions: [],
};
