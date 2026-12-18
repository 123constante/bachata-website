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
// An ended night must be over by more than the page's 6-hour grace window, so it is the Friday before
// (its date texts differ from the mockup's: fake-data text, excepted for the two ended cases).
const PAST = { starts_at: '2026-12-11T20:00:00+00:00', ends_at: '2026-12-12T01:00:00+00:00', local_date: '2026-12-11', is_past: true, is_upcoming: false };
export const EVENTS = {
  [id(1)]: snapshot(id(1)),
  [id(2)]: snapshot(id(2), { occ: PAST }), // ended (the night ran earlier today)
  [id(3)]: snapshot(id(3), { occ: { is_cancelled: true, cancellation_reason_label: null } }), // cancelled
  [id(4)]: snapshot(id(4), { event: { lifecycle_status: 'paused' } }), // not taking names
  [id(5)]: snapshot(id(5), { meta: { whatsapp_link: 'https://t.me/examplegroup' } }), // other chat app
  [id(6)]: snapshot(id(6), { meta: { whatsapp_link: null } }), // no chat link
  [id(7)]: snapshot(id(7), { actions: { ticket_url: null } }), // no ticket link
  // Browser walk only, not a case (no spec): open /event/<id(8)> on a dev server started with `env`.
  // long title, venue name and address must wrap, the share icon covers nothing.
  [id(8)]: snapshot(id(8), {
    event: { name: 'Bachata Sensual Social and Workshop Weekend at the Old Riverside Ballroom' },
    venue: { name: 'The Grand Old Riverside Ballroom and Dance Studios', address_line: 'Unit 14, Riverside Industrial Estate, Long Warehouse Road' },
  }),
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
const at = (n) => [{ goto: `/event/${id(n)}` }];
const NAMES23 = [...NAMES, 'Ana', 'Luis', 'Mei', 'Tom', 'Priya', 'Nico', 'Bea', 'Omar', 'Lena', 'Jon', 'Ivy', 'Raf', 'Zoe', 'Ben', 'Mara', 'Theo'];
const people = (names) => names.map((first_name, i) => ({ dancer_profile_id: `d1000000-0000-4000-8000-${String(i).padStart(12, '0')}`, first_name, photo_url: null }));
const nights = (count, names) => ({ get_nights_going_v1: [{ occurrence_id: OCC, going_count: count, people: people(names) }] });
const TAP = { waitText: 'I\u2019m going' };
const GO = { clickRole: ['button', 'I\u2019m going'] };
const never = () => new Promise(() => undefined);
// Saved: the count answers 8 after the save, the viewer is on the list.
const savedGoing = () => {
  let saved = false;
  return {
    set_my_going_v1: () => { saved = true; return { body: { occurrence_id: OCC, going: true, changed: true, going_count: 8 } }; },
    get_nights_going_v1: () => ({ body: [{ occurrence_id: OCC, going_count: saved ? 8 : 7, people: people(NAMES) }] }),
    get_my_going_v1: () => ({ body: { upcoming: saved ? [{ occurrence_id: OCC, public_event_id: id(1), occurrence_date: TODAY }] : [], past: [] } }),
  };
};
const SIGNED_OUT = { signedOut: true };
// In-site ticket rows (ticket_types_public_v2, the probe's read with the price-step flags off).
const TICKET = { id: 't1000000-0000-4000-8000-000000000001', name: 'Entry', price_pence: 1200, currency: 'GBP', occurrence_id: null, kind: null, sales_open_at: null, sales_close_at: null, effective_close_at: null };
const tickets = (rows) => ({ ticket_types_public_v2: rows === null ? never : rows.map((r) => ({ ...TICKET, ...r })) });
const SOLD_OUT = tickets([{ status: 'sold_out', remaining: 0, sold_out: true }]);
const NOT_YET = tickets([{ status: 'on_sale', remaining: 80, sales_open_at: '2027-01-08T10:00:00+00:00' }]);
const CHOOSE_NIGHT = tickets([{ status: 'on_sale', remaining: null }]); // a per-night type with no night asked for
const CHECKING = tickets(null); // the probe never answers
// A guest (anonymous) session: the stored session's user is anonymous.
// The runner's init script writes the signed-in session again on every navigation, so the stored user is
// edited AFTER load (no reload) and supabase-js is told on its own cross-tab channel (BroadcastChannel named after the storage key).
const ANON = { eval: `(() => { const k = Object.keys(localStorage).find((x) => x.endsWith('-auth-token')); const v = JSON.parse(localStorage.getItem(k)); v.user.is_anonymous = true; v.access_token += 'x'; localStorage.setItem(k, JSON.stringify(v)); new BroadcastChannel(k).postMessage({ event: 'SIGNED_IN', session: v }); })()` };

// Unchanged page around the boxes the mockup draws (header, breadcrumb, title, the bento sections,
// the footer): the mockup has stand-in pictures there. Extras listed by label, never a catch-all.
const STAND_IN = 'Stand-in for the unchanged page.';
const STAND_IN_EXTRAS = [
  'a.flex', 'button.flex', 'a.transition-colors', 'span.text-foreground', 'span.text-primary', 'span.text-[10px] "Tap to expand"',
  'div.text-center "Schedule"', 'div.py-2', 'a.inline-flex "Something wrong on this page? Tell us"', 'h2.text-sm', 'a.rounded-sm', 'div.text-xs',
  'span.my-0.5 "Level"', 'span.block "was the dancing?"', 'span.block "What"', 'button.relative "Strong"', 'button.relative "Mostly beginners"', 'button.relative "Mixed"',
];
// Every element the mockup draws below the top stand-in picture (by label), for the y offset above.
const SHIFTED = [
  'button.share', 'small "', 'span.big', 'h3 "Magdalen Hall"', 'span.addr', 'span.walk', 'button.tile', 'span.e "', 'h2 "', 'button.wa', 'p.night', 'p.num', 'p.sub',
  'button.who', 'span.stack', 'span.face', 'span.names', 'button.go', 'p.line', 'div.go', 'u "Try again"', 'div.sk',
];

// ONE font exception (owner): the site keeps Inter; the mockup's Libre Franklin was a mockup mistake. These are
// the font family and the text widths it causes (measured 2026-12-18), nothing else.
const FONT = 'owner click 2026-12-18: site font Inter; mockup used Libre Franklin';
const FONT_WIDTHS = [['*', 'fontFamily'], ['span.big "18"', 'width'], ['small "DECEMBER"', 'width'], ['span.e', 'width'], ['button.wa', 'width'], ['button.wa', 'x']];

export default {
  env: {
    NODE_OPTIONS: `--import ${fileURLToPath(import.meta.url)}`, SCREEN_CHECK_EVENT_SSR: '1',
    VERCEL_ENV: 'preview', VITE_ENABLE_GOING_PREVIEW: 'true', VITE_ENABLE_VENUE_ADD: 'true',
    // The in-site ticket bar states (sold out, not yet, choose a night, checking). With no ticket rows the probe
    // answers 'none' and the bar is the organiser's TICKETS link, as in every other case.
    VITE_ENABLE_PUBLIC_TICKETING: 'true', VITE_ENABLE_EVENT_SHEET_BAR: 'true',
  },
  cases: [
    { key: 'full-page', steps: [{ goto: EVENT }], reach: 'Magdalen Hall', rpc: GOING(), anchors: {} },
    { key: 'nobody-yet', steps: at(1), reach: 'will it be you?', rpc: { ...GOING(), ...nights(0, []) }, anchors: {} },
    { key: 'one-person', steps: at(1), reach: 'Urszula \u203a', rpc: { ...GOING(), ...nights(1, ['Urszula']) }, anchors: {} },
    { key: 'tapped-going', steps: [...at(1), TAP, GO], reach: '\u2713 You\u2019re going', rpc: { ...GOING(), ...savedGoing() }, anchors: {} },
    { key: 'everyone-sheet', steps: [...at(1), { click: 'Urszula, Karla and 5 others \u203a' }], reach: '7 going', rpc: GOING(), anchors: {} },
    { key: 'everyone-sheet-23', steps: [...at(1), { click: 'Urszula, Karla and 21 others \u203a' }], reach: '23 going', rpc: { ...GOING(), ...nights(23, NAMES23) }, anchors: {} },
    { key: 'signed-out', ...SIGNED_OUT, steps: at(1), reach: 'I\u2019m going', rpc: GOING(), anchors: {} },
    { key: 'signed-out-tapped', ...SIGNED_OUT, steps: [...at(1), TAP, GO], reach: 'Say you\u2019re going', rpc: GOING(), anchors: {} },
    { key: 'pop-up-closed', ...SIGNED_OUT, steps: [...at(1), TAP, GO, { waitText: 'Continue browsing' }, { clickRole: ['button', 'Continue browsing'] }, { wait: 400 }], reach: 'I\u2019m going', rpc: GOING(), anchors: {} },
    { key: 'guest', steps: [...at(1), TAP, ANON, { wait: 800 }], reach: 'I\u2019m going', rpc: GOING(), anchors: {} },
    { key: 'guest-tapped', steps: [...at(1), TAP, ANON, { wait: 800 }, GO], reach: 'Say you\u2019re going', rpc: GOING(), anchors: {} },
    { key: 'unfinished', steps: at(1), reach: 'I\u2019m going', rpc: { ...GOING(), profile_complete_v1: false }, anchors: {} },
    { key: 'unfinished-tapped', steps: [...at(1), TAP, GO], reach: 'Say you\u2019re going', rpc: { ...GOING(), profile_complete_v1: false }, anchors: {} },
    { key: 'no-profile', steps: at(1), reach: 'I\u2019m going', rpc: { ...GOING(), _my_dancer_profile_id_v1: null }, anchors: {} },
    { key: 'no-profile-tapped', steps: [...at(1), TAP, GO], reach: 'Say you\u2019re going', rpc: { ...GOING(), _my_dancer_profile_id_v1: null }, anchors: {} },
    { key: 'saving', steps: [...at(1), TAP, GO], reach: 'Saving\u2026', rpc: { ...GOING(), set_my_going_v1: never }, anchors: {} },
    { key: 'save-failed', steps: [...at(1), TAP, GO], reach: 'Couldn\u2019t save. Check your connection and try again.', rpc: { ...GOING(), set_my_going_v1: () => ({ abort: true }) }, anchors: {} },
    { key: 'loading', steps: at(1), reach: 'Magdalen Hall', rpc: { ...GOING(), get_nights_going_v1: never }, anchors: {} },
    { key: 'load-failed', steps: at(1), reach: 'Try again', rpc: { ...GOING(), get_nights_going_v1: () => ({ status: 500, body: { message: 'boom' } }) }, anchors: {} },
    { key: 'ended', steps: at(2), reach: 'This night is over.', rpc: GOING(), anchors: {} },
    { key: 'ended-went', steps: at(2), reach: '\u2713 You went', rpc: { ...GOING(), ...nights(8, NAMES), get_my_going_v1: { upcoming: [], past: [{ occurrence_id: OCC, public_event_id: id(2), occurrence_date: TODAY }] } }, anchors: {} },
    { key: 'cancelled', steps: at(3), reach: 'The organiser cancelled this night.', rpc: GOING(), anchors: {} },
    { key: 'no-names-now', steps: at(4), reach: 'This event isn\u2019t taking names right now.', rpc: GOING(), anchors: {} },
    { key: 'other-chat', steps: at(5), reach: 'Join the event\u2019s group chat', rpc: GOING(), anchors: {} },
    { key: 'no-chat-link', steps: at(6), reach: 'Who\u2019s going', rpc: GOING(), anchors: {} },
    { key: 'sold-out', steps: at(1), reach: 'Tickets elsewhere', rpc: { ...GOING(), ...SOLD_OUT }, anchors: {} },
    { key: 'not-on-sale-yet', steps: at(7), reach: 'Not yet', rpc: { ...GOING(), ...NOT_YET }, anchors: {} },
    { key: 'choose-a-night', steps: at(7), reach: 'Choose a night', rpc: { ...GOING(), ...CHOOSE_NIGHT }, anchors: {} },
    { key: 'checking-tickets', steps: at(1), reach: 'I\u2019m going', rpc: { ...GOING(), ...CHECKING }, anchors: {} },
    { key: 'no-ticket-link', steps: at(7), reach: 'I\u2019m going', rpc: GOING(), anchors: {} },
  ],
  exceptions: [
    ...STAND_IN_EXTRAS.map((element) => ({ case: '*', element, property: 'present', reason: STAND_IN })),
    { case: '*', element: 'img', property: '*', reason: `${STAND_IN} The mockup's three stand-in pictures (top of page, organiser to raffle, tags to footer) are images; on the page they are the real sections.` },
    ...SHIFTED.map((element) => ({ case: '*', element, property: 'y', reason: `${STAND_IN} Its stand-in picture is a different height from the real sections above, so everything below it sits higher or lower by that amount; spacing inside each box matches.` })),
    { case: '*', element: 'svg', property: 'present', reason: 'The runner never collects svg or path (collect() skips them); the share and chat icons are on the page.' },
    { case: '*', element: 'path', property: 'present', reason: 'The runner never collects svg or path (collect() skips them); the share and chat icons are on the page.' },
    ...['ended', 'ended-went'].flatMap((c) => ['span.big "18"', 'small "FRIDAY"', 'small "DECEMBER"', 'p.night "Friday 18 Dec"', '"11"', '"Friday 11 Dec"'].map((element) => ({ case: c, element, property: '*', reason: 'Fake-data text: an ended night is the Friday before (11 Dec), past the page\u2019s 6-hour grace window; the mockup shows 18 Dec.' }))),
    { case: '*', element: 'span.flag', property: 'present', reason: 'Flag SVG in place of the emoji (CityBlock.tsx: Windows shows letters for flag emoji); its country code comes from a cities table read the runner cannot answer, so no flag is drawn here.' },
    { case: '*', element: 'span.city "LONDON"', property: 'y', reason: 'Follows the flag above it (flag SVG in place of the emoji, not drawn here; see span.flag).' },
    ...['h2 "Group chat"', 'h2 "Who\u2019s going"', 'h2 "Who went"', 'h2 "Dance level at the Social"'].map((element) => ({ case: '*', element, property: 'margin', reason: 'Full-bleed by a negative margin (-mx-2 cancels the page wrapper padding): x and width match the mockup, the text does not move.' })),
    // Owner decisions 2026-12-18.
    ...FONT_WIDTHS.map(([element, property]) => ({ case: '*', element, property, reason: FONT })),
    { case: '*', element: 'button.buy "TICKETS"', property: 'lineHeight', reason: 'owner click 2026-12-18: TICKETS bar line height accepted as is.' },
    // Everyone sheet: each face is a link to the dancer's profile (emitProfileView, data-contracts rule), the mockup drew
    // a button. The runner pairs by tag, so the mockup's card buttons pair with other page buttons; the face and name
    // inside each card (span.cm-ph, span.cm-nm) are still compared, position and size.
    ...['everyone-sheet', 'everyone-sheet-23'].flatMap((c) => [
      { case: c, element: 'a.cm-card', property: 'present', reason: 'owner click 2026-12-18: tiles stay links; a sheet card opens the dancer profile.' },
      { case: c, element: 'button.cm-card', property: '*', reason: 'owner click 2026-12-18: tiles stay links; the card is a.cm-card, its face and name are compared.' },
      { case: c, element: 'span.truncate "Search events, venues, people\u2026"', property: 'present', reason: `${STAND_IN} The site header search under the dimmed backdrop.` },
    ]),
    ...['button.x "\u2715"', 'button.absolute'].map((element) => ({ case: '*', element, property: 'present', reason: 'owner click 2026-12-18: the pop-up close is the shared dialog icon (accepted as is).' })),
    // The quiet bar draws its word with text-transform: uppercase (EventStickyActionBar.tsx); the mockup typed capitals.
    // On screen both read SOLD OUT / NOT YET / CHOOSE A NIGHT; the runner compares the text node, so they pair by text and miss.
    ...[['sold-out', 'SOLD OUT', 'Sold out'], ['not-on-sale-yet', 'NOT YET', 'Not yet'], ['choose-a-night', 'CHOOSE A NIGHT', 'Choose a night']].flatMap(([c, spec, built]) => [
      { case: c, element: `button.buy "${spec}"`, property: 'present', reason: `Same words on screen: the bar uppercases "${built}" with CSS (text-transform), the mockup typed capitals.` },
      { case: c, element: `button "${built}"`, property: 'present', reason: `Same words on screen: the bar uppercases "${built}" with CSS (text-transform), the mockup typed capitals.` },
    ]),
    // Review round (finish5.md, 2026-12-18): known-good differences, each with its reason.
    ...['signed-out-tapped', 'guest-tapped', 'unfinished-tapped', 'no-profile-tapped'].flatMap((c) =>
      ['h3 "Say you\u2019re going"', 'p "Sign in or create', 'p "Your account has no dancer profile yet', 'button.p "', 'button.o "Create account"', 'button.g "Continue browsing"'].map((element) => ({ case: c, element, property: 'y', reason: `${FONT}. The pop-up text wraps differently in Inter, so the pop-up sits about 6.8px higher and its buttons lower; same layout.` }))),
    ...['signed-out-tapped', 'guest-tapped'].flatMap((c) => ['button.p "Sign in"', 'button.o "Create account"'].map((element) => ({ case: c, element, property: 'backgroundColor', reason: 'Sign in is orange at 0.9 over the dark pop-up, Create account black on the dark ground; same tone to the eye (AuthPromptModal, shared).' }))),
    ...['unfinished', 'unfinished-tapped', 'no-profile', 'no-profile-tapped'].flatMap((c) => [
      ...['p.text-[14px] "', 'p.text-[13px] "', 'a.inline-flex "', 'button.-my-[11px]', 'span "Add your first name', 'span "Your account has no dancer profile', 'p.text-[16px] "Add your'].map((element) => ({ case: c, element, property: 'present', reason: `${STAND_IN} The old site-wide "Finish your profile" / "dancer profile is missing" banner from AppChrome, on every live page for this viewer.` })),
      { case: c, element: 'button.share', property: 'x', reason: `${STAND_IN} The AppChrome profile banner above narrows the hero row: share at x 331 vs 340.` },
    ]),
    { case: 'unfinished-tapped', element: 'p "Add your city and photo', property: 'present', reason: 'The words follow the fields really missing (the fixture profile misses first name, city, dance role and photo); the mockup shows a two-field example.' },
    { case: 'saving', element: 'div.go "Saving', property: 'width', reason: FONT },
    { case: 'save-failed', element: 'p.line "Couldn\u2019t save', property: 'height', reason: `${FONT}: the line is a few px wider in Inter and wraps to two lines.` },
    ...[['x'], ['width']].map(([property]) => ({ case: 'load-failed', element: 'u "Try again"', property, reason: FONT })),
    ...['p.line "Couldn\u2019t load', 'u "Try again"'].map((element) => ({ case: 'load-failed', element, property: 'height', reason: 'owner accepted 2026-12-18: Try again is a 44px tap target.' })),
    ...['lineHeight', 'color', 'backgroundColor'].map((property) => ({ case: 'sold-out', element: 'a.else "Tickets elsewhere"', property, reason: 'The "Tickets elsewhere" strip is 3-6 colour levels off and 19.5 vs 18.2px line height (EventStickyActionBar.tsx, shared bar); same to the eye.' })),
    ...['x', 'width', 'margin'].flatMap((property) => [['tapped-going', 'div.go "\u2713 You\u2019re going"'], ['ended-went', 'div.go "\u2713 You went"']].map(([c, element]) => ({ case: c, element, property, reason: FONT }))),
    { case: 'loading', element: 'a "TICKETS"', property: 'present', reason: 'This case is the going list loading on a loaded page (get_nights_going_v1 never answers); the ticket bar never waits on the going list. It also stays mounted while the page itself loads: hiding it then delayed its ticket probe and flashed a pending placeholder after load (ticketLeadPage.matrix red), so that part of the mockup loading screen is a known visible difference.' },
    ...[['cancelled', ['div.text-[13px] "This event has been cancelled"', 'span.shrink-0 "CANCELLED"', 'div.text-[18px] "Cancelled"', 'div.mt-1 "This event will not take place"']], ['no-names-now', ['div.text-[13px] "On hiatus', 'div.mt-0.5 "Check back later', 'span.shrink-0 "PAUSED"']]].flatMap(([c, els]) => els.map((element) => ({ case: c, element, property: 'present', reason: 'Existing page behaviour kept on purpose: the old CANCELLED / PAUSED banner is information the mockup does not show (visible difference, listed for the release line).' }))),
    ...['a.relative', 'button.relative'].map((element) => ({ case: '*', element, property: 'present', reason: 'owner click 2026-12-18: tiles stay links (accepted as is).' })),
    { case: 'cancelled', element: 'span.big "18"', property: 'color', reason: 'owner click 2026-12-18: dimmed cancelled date tile accepted as is.' },
  ],
};
