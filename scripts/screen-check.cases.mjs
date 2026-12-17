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
const PHOTO_URL = '/app/me/photo?return=%2Fapp%2Fwelcome';
// Main button and photo circle: matched by these selectors, not by their text (a selector that finds
// nothing falls back to the text). One of each exists per state, so the first hit is the one.
const ANCHORS = {
  go: '[data-testid="onboarding-continue"], .photo-signup-go',
  face: '[data-testid="poster-photo-face"], .photo-signup-face, [data-testid="photo-crop-box"], [data-testid="photo-preview"] img',
};

export default {
  // The dev server's env for every case.
  env: { VITE_ENABLE_GIG_POSTER: 'true', VITE_ENABLE_DANCER_ONBOARDING_V3: 'true', VITE_ENABLE_DANCER_SIGNUP_POSTER: 'true' },
  cases: [
    { key: 'Name', steps: [{ goto: '/app/welcome' }], reach: 'What do we call you?', rpc: base(profile()), anchors: ANCHORS },
    { key: 'City', steps: [{ goto: '/app/welcome' }, { waitText: 'London' }, { click: 'London' }], reach: 'Where do you dance?', rpc: base(profile({ first_name: 'Ana' })), anchors: ANCHORS },
    { key: 'Photo-compulsory', steps: [{ goto: '/app/welcome' }], reach: 'Show us your face', rpc: base(ON_PHOTO), anchors: ANCHORS },
    { key: 'Crop-photo', steps: [{ goto: PHOTO_URL }, { waitText: 'Show us your face' }, { file: '[data-testid="photo-input-library"]' }], reach: 'Choose a different photo', rpc: base(ON_PHOTO), anchors: ANCHORS },
    {
      key: 'Offline',
      steps: [{ goto: PHOTO_URL }, { waitText: 'Show us your face' }, { file: '[data-testid="photo-input-library"]' }, { waitText: 'Choose a different photo' }, { clickRole: ['button', 'Next'] }, { waitText: 'Use this photo' }, { offline: true }, { wait: 300 }],
      reach: 'You are offline. You can still pick and crop a photo; saving needs a connection.', rpc: base(ON_PHOTO), anchors: ANCHORS,
    },
    {
      key: 'Photo-not-saved',
      steps: [{ goto: PHOTO_URL }, { waitText: 'Show us your face' }, { file: '[data-testid="photo-input-library"]' }, { waitText: 'Choose a different photo' }, { clickRole: ['button', 'Next'] }, { clickRole: ['button', 'Use this photo'] }],
      reach: 'Try again', rpc: { ...base(ON_PHOTO), save_my_dancer_profile_v2: dropped }, anchors: ANCHORS,
    },
  ],
  // Known-good differences: { case ('*' = all), element (part of the label), property ('*' = all), reason }. Printed on every run.
  exceptions: [
    { case: '*', element: 'button.back', property: 'lineHeight', reason: 'browser default: a <button> reports line-height normal as 13.3333px' },
    { case: '*', element: 'button.back', property: 'present', reason: 'owner-chosen round bordered back arrow (P491 S3, #3462) replaces the spec text chevron' },
    { case: '*', element: 'poster-signup-back', property: 'present', reason: 'owner-chosen round bordered back arrow (P491 S3, #3462) replaces the spec text chevron' },
    { case: 'Photo-compulsory', element: 'p "A photo is required', property: 'margin', reason: 'the spec lead 18px and face 6px margins collapse to 18px; this flex column adds them, so the lead gives 6px back. The face margin (6px) and every y match the spec' },
    { case: '*', element: 'span.n', property: 'x', reason: 'follows the owner-chosen round back arrow, which is wider than the spec chevron' },
  ],
};
