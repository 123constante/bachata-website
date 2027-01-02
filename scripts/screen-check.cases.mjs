// Screen-check cases: the poster sign-up path (flags.dancerSignupPoster). Each case says how to reach
// its state; scripts/screen-check.mjs answers every Supabase call from `rpc` (fake data only).
// Add a case = add an entry here; the script needs no change. See docs/screen-check.md.

const CITY = 'c1000000-0000-4000-8000-000000000001';
const ALL = ['first_name', 'city', 'role', 'photo', 'started_year', 'styles', 'bio_social'];

/** my_dancer_edit_v1 answer: a new dancer with `set` filled in; `missing` follows what is set. */
const profile = (set = {}) => {
  const p = {
    profile_id: 'b1000000-0000-4000-8000-000000000001', user_id: '11111111-1111-4111-8111-111111111111',
    display_name: null, first_name: null, surname: null, hide_surname_publicly: false, based_city_id: null, city_name: null,
    dance_role: null, nationality: null, languages: [], bio: null, instagram: null, facebook: null, website_url: null,
    whatsapp: null, show_whatsapp_publicly: true, show_going_photo: false, avatar_url: null, dance_started_year: null,
    favorite_styles: [], favorite_songs: [], achievements: [], other_roles: [], buyer_roles: ['dancer'],
    is_active: true, erase_requested_at: null, linked_from_admin: false, looking_for_partner: null, ...set,
  };
  const has = { first_name: p.first_name, city: p.based_city_id, role: p.dance_role, photo: p.avatar_url, started_year: p.dance_started_year, styles: p.favorite_styles.length || null, bio_social: p.bio };
  const missing = ALL.filter((k) => !has[k]);
  return { ...p, complete: missing.length === 0, strength: { pct: 100 - missing.length * 12, next_step: missing[0] ?? null, missing } };
};

const CITIES = ['London', 'Birmingham', 'Leeds', 'Sheffield', 'Manchester'].map((name, i) => ({
  city_id: i === 0 ? CITY : `c1000000-0000-4000-8000-00000000001${i}`, city_name: name, city_slug: name.toLowerCase(),
  country_name: 'United Kingdom', display_name: `${name}, United Kingdom`,
}));

const base = (me) => ({
  dancer_area_gate_v1: { open: false, allowed: true },
  my_dancer_edit_v1: me,
  search_cities_any_v1: CITIES,
  'storage-sign-upload': { ok: true, publicUrl: 'https://img.example/new.jpg', key: 'avatars/u/x.jpg' },
  'storage-delete-object': { ok: true },
});
// The photo uploaded, then the profile save never arrived (connection dropped): spec Photo-not-saved.
const dropped = () => ({ abort: true });

const ON_PHOTO = profile({ first_name: 'Ana', based_city_id: CITY, city_name: 'London', dance_role: 'Follower', dance_started_year: 2020, favorite_styles: ['Sensual'], looking_for_partner: false });

// Onboarding steps 1-9 (fake data): each profile stops the resume on the named step.
const AT_LEAD = profile({ first_name: 'Ana', based_city_id: CITY, city_name: 'London' });
const AT_STYLES = profile({ ...AT_LEAD, dance_role: 'Follower' });
const AT_YEARS = profile({ ...AT_STYLES, favorite_styles: ['Bachata Sensual'] });
const AT_PARTNER = profile({ ...AT_YEARS, dance_started_year: 2020 });
const WITH_PHOTO = profile({ ...ON_PHOTO, avatar_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' });
// A photo already saved: the onboarding photo step (session mark), then bio, then Done.
const PHOTO_BACK = { 'da-onboarding-v3-photo': '1' };
const saved = (me) => ({ save_my_dancer_profile_v2: () => ({ body: me }) });
const rateLimited = () => ({ status: 400, body: { code: 'P0001', message: 'rate_limited', details: null, hint: null } });
// The shared uploader's one file input: step 8 picks, moves and saves the photo without leaving /app/welcome (P772).
const PICK_INPUT = '[data-testid="face-input"]';
// A file the browser cannot decode, handed to that input (the `file` step only sends a good JPEG).
const BAD_FILE = `(() => { const i = document.querySelector('[data-testid="face-input"]'); const d = new DataTransfer();
  d.items.add(new File([new Uint8Array([1, 2, 3, 4])], 'me.jpg', { type: 'image/jpeg' })); i.files = d.files; i.dispatchEvent(new Event('change', { bubbles: true })); })()`;
// Camera permission denied while on step 8: the uploader has one button and asks for no camera, so nothing changes.
const CAMERA_OFF = `(() => { const q = navigator.permissions.query.bind(navigator.permissions);
  navigator.permissions.query = (d) => (d && d.name === 'camera' ? Promise.resolve({ state: 'denied', onchange: null, addEventListener() {}, removeEventListener() {} }) : q(d)); })()`;
// The fake JPEG is no real face, so the face finder refuses it: opened from another page with the finder's files
// blocked, the uploader lets the photo through unchecked (its own fail-open), then moves on in-app to step 8.
const NO_FINDER = `(() => { const f = window.fetch.bind(window); window.fetch = (u, o) => (String(u && u.url || u).includes('/mediapipe/') ? Promise.reject(new TypeError('blocked')) : f(u, o));
  history.pushState({}, '', '/app/welcome'); dispatchEvent(new PopStateEvent('popstate')); })()`;
const TO_PREVIEW = [{ goto: '/app/home' }, { wait: 1500 }, { eval: NO_FINDER }, { waitText: 'Show us your face' }, { file: PICK_INPUT }, { waitText: 'Choose another photo' }, { clickRole: ['button', 'Next'] }, { waitText: 'This is how people will see you.' }];
// Main button and photo circle: matched by these selectors, not by their text (a selector that finds
// nothing falls back to the text). One of each exists per state, so the first hit is the one.
const ANCHORS = {
  go: '[data-testid="onboarding-continue"], .poster-signup-pin > .poster-signup-go, .photo-signup-go',
  face: '[data-testid="face-live"], [data-testid="face-empty"], [data-testid="face-move-box"], [data-testid="face-preview"]',
};

export default {
  // The dev server's env for every case.
  env: { VITE_ENABLE_GIG_POSTER: 'true', VITE_ENABLE_DANCER_ONBOARDING_V3: 'true', VITE_ENABLE_DANCER_SIGNUP_POSTER: 'true' },
  cases: [
    { key: 'Name', steps: [{ goto: '/app/welcome' }], reach: 'What do we call you?', rpc: base(profile()), anchors: ANCHORS },
    { key: 'City', steps: [{ goto: '/app/welcome' }, { waitText: 'London' }, { click: 'London' }], reach: 'Where do you dance?', rpc: base(profile({ first_name: 'Ana' })), anchors: ANCHORS },
    { key: 'Photo-compulsory', steps: [{ goto: '/app/welcome' }], reach: 'Add a photo to continue.', rpc: base(ON_PHOTO), anchors: ANCHORS },
    { key: 'Crop-photo', steps: [{ goto: '/app/welcome' }, { waitText: 'Show us your face' }, { file: PICK_INPUT }], reach: 'Choose another photo', rpc: base(ON_PHOTO), anchors: ANCHORS },
    {
      key: 'Offline',
      steps: [...TO_PREVIEW, { offline: true }, { wait: 300 }],
      reach: 'You are offline. You can still pick and crop a photo; saving needs a connection.', rpc: base(ON_PHOTO), anchors: ANCHORS,
    },
    {
      key: 'Photo-not-saved',
      steps: [...TO_PREVIEW, { clickRole: ['button', 'Use this photo'] }],
      reach: 'Try again', rpc: { ...base(ON_PHOTO), save_my_dancer_profile_v2: dropped }, anchors: ANCHORS,
    },
    { key: 'Roles-once', steps: [{ goto: '/app/welcome' }], reach: 'Who’s hitting the floor?', rpc: base(profile({ buyer_roles: [] })), anchors: ANCHORS },
    { key: 'Lead', steps: [{ goto: '/app/welcome' }], reach: 'Lead, follow, or both?', rpc: base(AT_LEAD), anchors: ANCHORS },
    { key: 'Styles', steps: [{ goto: '/app/welcome' }, { waitText: 'Zouk' }, { clickRole: ['button', 'Zouk'] }], reach: 'Which styles do you dance?', rpc: base(AT_STYLES), anchors: ANCHORS },
    { key: 'Years', steps: [{ goto: '/app/welcome' }], reach: 'When did you start dancing?', rpc: base(AT_YEARS), anchors: ANCHORS },
    { key: 'Partner-question', steps: [{ goto: '/app/welcome' }], reach: 'Looking for a dance partner?', rpc: base(AT_PARTNER), anchors: ANCHORS },
    { key: 'Partner-sheet', steps: [{ goto: '/app/welcome' }, { clickRole: ['radio', 'Yes, I am'] }, { clickRole: ['button', 'Continue'] }, { waitText: 'Your ideal partner' }], reach: 'Your ideal partner', rpc: base(AT_PARTNER), anchors: { face: ANCHORS.face } /* two main buttons (Continue under the sheet, Save): matched by text */ },
    { key: 'Photo-added', steps: [{ goto: '/app/welcome' }], reach: 'Choose another photo', sessionStorage: PHOTO_BACK, rpc: base(WITH_PHOTO), anchors: ANCHORS },
    { key: 'Bio', steps: [{ goto: '/app/welcome' }, { waitText: 'Choose another photo' }, { clickRole: ['button', 'Use this photo'] }], reach: 'Tell us about you', sessionStorage: PHOTO_BACK, rpc: { ...base(WITH_PHOTO), ...saved(WITH_PHOTO) }, anchors: ANCHORS },
    {
      key: 'Done',
      steps: [{ goto: '/app/welcome' }, { waitText: 'Choose another photo' }, { clickRole: ['button', 'Use this photo'] }, { waitText: 'Tell us about you' }, { clickRole: ['button', 'Skip for now'] }],
      reach: 'Go to my Home', sessionStorage: PHOTO_BACK, rpc: { ...base(WITH_PHOTO), ...saved(WITH_PHOTO) }, anchors: ANCHORS,
    },
    { key: 'Loading', steps: [{ goto: '/app/welcome' }], reach: 'One moment', rpc: { ...base(null), my_dancer_edit_v1: () => new Promise(() => {}) }, anchors: ANCHORS },
    { key: 'Back-again', steps: [{ goto: '/app/welcome' }, { waitText: 'Lead, follow, or both?' }, { goto: '/app/welcome' }], reach: 'Carry on where I was', rpc: base(AT_LEAD), anchors: ANCHORS },
    {
      key: 'No-city-match',
      steps: [{ goto: '/app/welcome' }, { waitText: 'Where do you dance?' }, { fill: ['Search for your city', 'Atlantis'] }, { wait: 600 }],
      reach: 'No match. Message us and we add your city', rpc: { ...base(profile({ first_name: 'Ana' })), search_cities_any_v1: [] }, anchors: ANCHORS,
    },
    {
      key: 'Save-failed',
      steps: [{ goto: '/app/welcome' }, { waitText: 'What do we call you?' }, { fill: ['First name', 'Ana'] }, { clickRole: ['button', 'Continue'] }],
      reach: 'Try again', rpc: { ...base(profile()), save_my_dancer_profile_v2: rateLimited }, anchors: ANCHORS,
    },
    { key: 'Photo-refused', steps: [{ goto: '/app/welcome' }, { waitText: 'Show us your face' }, { eval: BAD_FILE }], reach: 'We could not open that photo. Choose a JPG, PNG or WebP photo instead. Pick another photo to carry on.', rpc: base(ON_PHOTO), anchors: ANCHORS },
    { key: 'Camera-off', steps: [{ goto: '/app/welcome' }, { waitText: 'Show us your face' }, { eval: CAMERA_OFF }], reach: 'Upload photo', rpc: base(ON_PHOTO), anchors: ANCHORS },
  ],
  // Known-good differences: { case ('*' = all), element (part of the label), property ('*' = all), reason }. Printed on every run.
  exceptions: [
    { case: '*', element: 'button.back', property: 'lineHeight', reason: 'browser default: a <button> reports line-height normal as 13.3333px' },
    { case: '*', element: 'button.back', property: 'present', reason: 'owner-chosen round bordered back arrow (P491 S3, #3462) replaces the spec text chevron' },
    { case: '*', element: 'poster-signup-back', property: 'present', reason: 'owner-chosen round bordered back arrow (P491 S3, #3462) replaces the spec text chevron' },
    { case: 'Photo-compulsory', element: 'p "A photo is required', property: 'margin', reason: 'the spec lead 18px and face 6px margins collapse to 18px; this flex column adds them, so the lead gives 6px back. The face margin (6px) and every y match the spec' },
    { case: 'Photo-added', element: 'p "A photo is required', property: 'margin', reason: 'same as Photo-compulsory: the spec lead 18px and face 6px margins collapse to 18px; this flex column adds them, so the lead gives 6px back' },
    ...['Photo-added', 'Crop-photo', 'Offline', 'Photo-not-saved'].map((c) => ({ case: c, element: 'div.face', property: 'text', reason: 'fake data: the mockup writes placeholder words in the circle where the person\u2019s photo goes; the built circle shows the photo (its name is screen-reader text in a child)' })),
    { case: '*', element: 'span.n', property: 'x', reason: 'follows the owner-chosen round back arrow, which is wider than the spec chevron' },
  ],
};
