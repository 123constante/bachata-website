// Screen-check cases: the Tickets tab and Home on the poster path (flags.dancerSignupPoster).
// Same export shape as screen-check.cases.mjs; how-to in docs/screen-check.md. Fake data only.
import base from './screen-check.cases.mjs';

const ORDER = 'a1000000-0000-4000-8000-000000000001';
const TOKEN = 'a'.repeat(64);
const NIGHT = 'Example night';
const ME = {
  profile_id: 'b1000000-0000-4000-8000-000000000001', user_id: '11111111-1111-4111-8111-111111111111', first_name: null, surname: null, display_name: null,
  hide_surname_publicly: false, based_city_id: null, city_name: null, dance_role: null, nationality: null, languages: [], bio: null, instagram: null,
  facebook: null, website_url: null, whatsapp: null, show_whatsapp_publicly: true, show_going_photo: false, avatar_url: null, dance_started_year: null,
  favorite_styles: [], favorite_songs: [], achievements: [], other_roles: [], buyer_roles: ['dancer'], is_active: true, erase_requested_at: null,
  linked_from_admin: false, looking_for_partner: null, complete: false, strength: { pct: 16, next_step: 'first_name', missing: ['first_name', 'city', 'role', 'photo', 'started_year', 'styles', 'bio_social'] },
};
const row = (n, extra = {}) => ({
  ticket_id: `d1000000-0000-4000-8000-00000000000${n}`, order_id: ORDER, event_title: NIGHT, occurrence_date: '2026-12-19', start_time: '20:00',
  ticket_type_name: 'Entry', qr_token: TOKEN, short_code: 'K7M2QX', checked_in: false, night_cancelled: false, refunded: false, ...extra,
});
const mine = (...rows) => ({ tickets: rows, truncated: false, total_count: rows.length });
const paid = { status: 'paid', ticket_count: 1, event_title: NIGHT, event_date: '2026-12-19', event_id: 'e1000000-0000-4000-8000-000000000001' };
const rpc = (o = {}) => ({
  dancer_area_gate_v1: { open: false, allowed: true }, my_dancer_edit_v1: ME, ticket_order_public_status_v1: paid,
  my_ticket_order_qr_v1: { tickets: [{ ticket_id: row(1).ticket_id, ticket_type_name: 'Entry', qr_token: TOKEN, checked_in: false, short_code: 'K7M2QX', occurrence_id: null }] },
  my_tickets_v1: mine(row(1)), ...o,
});
const TICKETS = '/app/tickets';
const WITH_ORDER = `${TICKETS}?o=${ORDER}`;

export default {
  env: { ...base.env, VITE_ENABLE_DANCER_LAYOUT_C: 'true', VITE_ENABLE_PUBLIC_TICKETING: 'true', VITE_ENABLE_POSTPAY_TICKETS_TAB: 'true' },
  cases: [
    { key: 'Ticket-option-3', steps: [{ goto: WITH_ORDER }], reach: 'Tap to show at the door', rpc: rpc(), anchors: { mini: '[data-testid="tickets-mini"]' } },
    // The big QR: tap the small one. Same data as Ticket-option-3.
    { key: 'Ticket-option-3-big', steps: [{ goto: WITH_ORDER }, { waitText: 'Tap to show at the door' }, { click: 'Tap to show at the door' }], reach: 'Show this at the door', rpc: rpc(), anchors: { go: '[data-testid="tickets-big-close"]' } },
    // Closed again after the big QR: the screen is the small-QR screen.
    { key: 'Ticket-option-3-close', steps: [{ goto: WITH_ORDER }, { waitText: 'Tap to show at the door' }, { click: 'Tap to show at the door' }, { waitText: 'Show this at the door' }, { clickRole: ['button', 'Close the door view'] }], reach: 'Tap to show at the door', rpc: rpc(), anchors: { mini: '[data-testid="tickets-mini"]' } },
    { key: 'No-tickets', steps: [{ goto: TICKETS }], reach: 'Nights you book show here', rpc: rpc({ my_tickets_v1: mine() }), anchors: { mini: '[data-testid="tickets-mini"]' } },
    {
      key: 'Several-tickets', steps: [{ goto: TICKETS }], reach: '+2 more tickets', anchors: { mini: '[data-testid="tickets-mini"]' },
      rpc: rpc({ my_tickets_v1: mine(row(1), row(2), row(3)) }),
    },
    // Owner has not decided: the app shows "No upcoming tickets" instead of the mockup card (see exceptions).
    { key: 'Night-over', steps: [{ goto: TICKETS }], reach: 'No upcoming tickets', rpc: rpc({ my_tickets_v1: mine(row(1, { occurrence_date: '2026-12-10' })) }), anchors: { mini: '[data-testid="tickets-mini"]' } },
    { key: 'Refunded', steps: [{ goto: TICKETS }], reach: 'No upcoming tickets', rpc: rpc({ my_tickets_v1: mine(row(1, { refunded: true, qr_token: null, short_code: null, order_refunded_pence: 1000 })) }), anchors: { mini: '[data-testid="tickets-mini"]' } },
    // The ticket read never answers (the case holds it open): the skeleton, then (after 8 s) the slow line.
    // No anchors: neither state has a mini ticket, and an anchor selector that finds nothing waits 30 s, long enough to
    // turn the loading line into the slow line before the compare.
    { key: 'Ticket-loading', steps: [{ goto: TICKETS }], reach: 'Loading your ticket\u2026', rpc: rpc({ my_tickets_v1: () => new Promise(() => undefined) }), anchors: {}, settle: 200 },
    { key: 'Ticket-slow', steps: [{ goto: TICKETS }], reach: 'Still loading. Your ticket email has the code too.', rpc: rpc({ my_tickets_v1: () => new Promise(() => undefined) }), anchors: {}, settle: 200 },
    {
      key: 'Ticket-offline', steps: [{ goto: TICKETS }, { waitText: 'We couldn\u2019t load your door codes just now. Your tickets are in your email.' }, { offline: true }, { clickRole: ['button', 'Try again'] }],
      reach: 'You are offline', rpc: rpc({ my_tickets_v1: () => ({ abort: true }) }), anchors: { mini: '[data-testid="tickets-mini"]' },
    },
    // Signed out: the Tickets tab sends the visitor to /auth with returnTo=/app/tickets (AuthGuard). The mockup shows a typed email (no "Enter your email" line).
    {
      key: 'Ticket-signed-out', signedOut: true, steps: [{ goto: TICKETS }, { waitText: 'Your tickets' }, { fill: ['Email', 'ana@screen-check.example'] }],
      reach: 'Sign in with the email you bought with.', rpc: {}, anchors: { go: '.ap-go' },
    },
    { key: 'Home-error', steps: [{ goto: '/app' }], reach: 'We could not load your Home.', rpc: rpc({ my_dancer_edit_v1: () => ({ status: 500, body: { message: 'boom' } }) }), anchors: { mini: '[data-testid="tickets-mini"]' } },
    // Signed out on the code step with the 3 wrong tries already used (MAX_WRONG_CODES): the code step reopens locked.
    {
      key: 'Locked', signedOut: true, steps: [{ goto: '/auth' }], reach: 'Too many tries. Send a new code to carry on.', rpc: {}, anchors: { go: '.ap-go' },
      sessionStorage: { auth_code_step_v1: JSON.stringify({ email: 'ana@screen-check.example', mode: 'signin', at: Date.now() - 5000, wrong: 3 }) },
    },
  ],
  // Known-good differences: { case ('*' = all), element (part of the label), property ('*' = all), reason }.
  exceptions: [
    { case: 'Ticket-offline', element: 'Add your photo and styles', property: 'height', reason: 'Browser default: with the browser switched offline the page font cannot load, so the fallback font sets this line height. Every online case matches.' },
    { case: 'Ticket-offline', element: 'Start', property: 'y', reason: 'Follows the line height above (fallback font while offline).' },
    { case: 'Night-over', element: 'Example night has passed', property: '*', reason: 'Owner has not decided what a finished night shows; the app shows "No upcoming tickets" instead of the mockup card. Do not change until decided.' },
    { case: 'Night-over', element: 'Hope you had a good one', property: '*', reason: 'Owner has not decided what a finished night shows; the app shows "No upcoming tickets" instead of the mockup card. Do not change until decided.' },
    { case: 'Night-over', element: 'No upcoming tickets', property: '*', reason: 'Owner has not decided what a finished night shows; the app shows "No upcoming tickets" instead of the mockup card. Do not change until decided.' },
    { case: 'Night-over', element: 'Nights you book show here', property: '*', reason: 'Owner has not decided what a finished night shows; the app shows "No upcoming tickets" instead of the mockup card. Do not change until decided.' },
    { case: 'Refunded', element: 'Example night', property: '*', reason: 'Owner has not decided what a refunded ticket shows; the app shows "No upcoming tickets" instead of the mockup card. Do not change until decided.' },
    { case: 'Refunded', element: 'This ticket was refunded', property: '*', reason: 'Owner has not decided what a refunded ticket shows; the app shows "No upcoming tickets" instead of the mockup card. Do not change until decided.' },
    { case: 'Refunded', element: 'b "Example night"', property: '*', reason: 'Owner has not decided what a refunded ticket shows; the app shows "No upcoming tickets" instead of the mockup card. Do not change until decided.' },
    { case: 'Refunded', element: 'No upcoming tickets', property: '*', reason: 'Owner has not decided what a refunded ticket shows; the app shows "No upcoming tickets" instead of the mockup card. Do not change until decided.' },
    { case: 'Refunded', element: 'Nights you book show here', property: '*', reason: 'Owner has not decided what a refunded ticket shows; the app shows "No upcoming tickets" instead of the mockup card. Do not change until decided.' },
    { case: 'Ticket-option-3-big', element: 'div.qr "Your QR code"', property: '*', reason: 'Mockup placeholder, fake-data text: the app draws the real QR.' },
    { case: 'Ticket-option-3-close', element: 'div.qr "Your QR code"', property: '*', reason: 'Mockup placeholder, fake-data text: the app draws the real QR.' },
    // The three icon-only tabs (label "a.da-tap", no own text) are exactly the extras; nothing else carries that label on this screen.
    { case: 'Home-error', element: 'a.da-tap', property: 'present', reason: 'Owner 2026-12-17: tabs stay on the load-error screen' },
    { case: 'Home-error', element: 'button.go "Try again"', property: 'y', reason: 'Owner 2026-12-17: tabs stay on the load-error screen' },
  ],
};
