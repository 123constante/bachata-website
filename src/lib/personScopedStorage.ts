/**
 * Browser storage that belongs to ONE PERSON, cleared at sign-out (owner
 * decision D1, matrix M76): on a shared device the next person must see nothing
 * of the last one. Before this, A's sign-up form state pre-filled B's form
 * (e-mail, name, city), A's "Skip for now" hid B's Finish hop, and a stale
 * pending role could turn B's callback into a sign-up.
 *
 * The ONE caller is AuthProvider (hooks/useAuth): signOut, which every sign-out
 * control goes through (personScopedStorage.test.tsx greps src to keep it so),
 * and its auth listener when the signed-in person changes without a sign-out here
 * (clearPreviousPersonStorage: expiry, another tab, an account swap).
 *
 * The Supabase session (sb-<ref>-auth-token, its -user and -code-verifier
 * companions) IS here (#789 sign-out storage race): it carries the person's
 * e-mail, and sign-out clears this list BEFORE it leaves the page, while
 * supabase-js would only remove the token after the leave has committed.
 *
 * NOT here, on purpose: device prefs / anonymous per-browser ids that are not
 * a person's (activeCitySlug, calendar view, search recents, geolocation,
 * tap-hint dismissal, raffle/viewer session ids, chunk-reload and RUM flags).
 *
 * Import-free on purpose: useAuth is on every page's first load, and a string
 * list is all it needs (the test pins these literals to the constants that
 * write them).
 */

/** Whose unsaved typing this store holds: the last person signed in here. In each store, so a tab judges its own. */
const DRAFT_OWNER_KEY = 'drafts_owner_v1';

export const PERSON_SCOPED_LOCAL_KEYS: readonly string[] = [
  DRAFT_OWNER_KEY,
  'auth_form_state_v1', // contexts/AuthFormContext: e-mail, name, city, role, dance role
  'auth_last_email', // pages/Auth, components/auth/AuthStepper
  'pending_profile_role', // pages/Auth, pages/AuthCallback
  'profile_entry_role', // pages/Auth, components/auth/ProfileEntryFlow
  'auth_pending_return_to', // lib/authRouting AUTH_PENDING_RETURN_TO_KEY
  'profile_last_active_role', // pages/Profile, components/profile/VendorDashboard
  'auth_signup_draft_v1', // legacy sign-up draft (pages/Onboarding clears it)
  'profile_entry_flow', // components/auth/ProfileEntryFlow default storageKey
  'videographer_pre_auth', // pages/CreateVideographerProfile pre-auth draft
  'pending_level_rating', // lib/pendingLevelRating: a vote waiting for sign-in
  'bcal_raffle_pool_entry', // hooks/useRaffleEventBox RAFFLE_POOL_ENTRY_KEY: this phone's last raffle entry
  'dancer_app_held_ratings', // dancer-app/screens/nights/heldRatings: ratings held until the profile is finished
  'bc_home_shape', // lib/profileHomeShape: which grey loading shape to draw for this account
  'tonight_tap_v1', // components/tonight/tonightTap: a Join or See who tap waiting for sign-in
  'course-everyone-draft', // organiser/course/phoneDraft: the course being added, typed text and email
];

export const PERSON_SCOPED_LOCAL_PREFIXES: readonly string[] = [
  'finish_profile_',
  'bc:organiser-edit-draft:', // organiser edit-in-place draft (edit-in-place/draftModel)
  'vendor_dashboard_draft_', // pages/VendorDashboardPage, per user id
  'dancer_app_linked_notice_dismissed:', // dancer app Home, per user id
  'teach.kept:', // teacher-way-in/phoneMemory: ticked styles and skipped extras, per user id
  'org-course:', // organiser/p3/new/course: course drafts and their photos, per user id
  'tixdraft:', // organiser/p3/v2/useTicketDraft: the ticket form being typed
];

/** Whole-key patterns: the Supabase session, whatever the project ref (a regex, since the ref is in the middle). */
const PERSON_SCOPED_LOCAL_PATTERNS: readonly RegExp[] = [
  /^sb-.+-auth-token(?:-user|-code-verifier)?$/, // supabase-js storageKey (integrations/supabase/client)
];

const PERSON_SCOPED_SESSION_KEYS: readonly string[] = [
  DRAFT_OWNER_KEY,
  'dancer_app_entered', // dancer app Home: the once-per-session entered event
  'bc.ticketOrderId', // modules/tickets/orderStorage: the order just paid for (ORDER_STORAGE_KEY)
  'bc.ticketAttempt', // modules/tickets/orderStorage: the checkout in progress
  'bc.ticketSuperseded', // modules/tickets/orderStorage: replaced checkout attempts
  'teach.state', // teacher-way-in/teachState: the typed name, email and words on /teach
  'teach.draft', // teacher-way-in/draft: the hand-off to /teach/questions
  'teach.city', // teacher-way-in/draft CITY_DRAFT_KEY: the city search being typed on /teach/questions
  'teach.tap', // teacher-way-in/draft INVITE_TAP_KEY: the invite or claim link whose button was tapped before the email step
  'teach.class', // teacher-way-in/draft CLASS_DRAFT_KEY: the names and levels being typed on a class invite
  'teach.lessons', // teacher-way-in/lessonsDraft: the private lessons answers being typed in the teacher area
  'teach.rows', // areas/shared/rowDraft: the one detail, or the profile check, being typed in the teacher or DJ area
  'auth_code_step_v1', // lib/codeStep CODE_STEP_KEY (literal: no auth imports in this module)
  'invite_prefill_v1', // lib/invitePrefill: the sender's first name + city for the dancer questions
];

export const PERSON_SCOPED_SESSION_PREFIXES: readonly string[] = [
  'finish_profile_', // lib/auth-otp-routing POST_LOGIN_PROMPT_KEY, SKIP_FINISH_PROFILE_KEY
  'da-poster-draft:', // dancer-app onboarding/posterDraft: unsaved poster sign-up answers, per user id
  'p3-create-draft', // organiser New event: the typed draft and its :early, :sent, :route, :owner keys (p3/new)
];

/** The picked flyer of that draft (p3/new/flyerStore FLYER_DB). */
const FLYER_DB = 'p3-create-flyer';
const clearFlyers = () => {
  try {
    window.indexedDB?.deleteDatabase(FLYER_DB);
  } catch {
    /* storage blocked: nothing was stored either */
  }
};

/** The pictures of a course being added (organiser/course/phoneDraft COURSE_PHOTO_DB). Only a chosen sign-out deletes them. */
const COURSE_PHOTO_DB = 'course-everyone-photo';
const clearCoursePhotos = () => {
  try {
    window.indexedDB?.deleteDatabase(COURSE_PHOTO_DB);
  } catch {
    /* storage blocked: nothing was stored either */
  }
};

/** Person-scoped cookies: 'bc_photo_later' = "Not now" on the photo card (dancer-app/screens/photo/photoNudge). */
const PERSON_SCOPED_COOKIES: readonly string[] = ['bc_photo_later'];

const clearCookies = () => {
  // Site-wide as written on our own hosts, host-only as written elsewhere (a browser ignores a Domain that is not its own).
  for (const name of PERSON_SCOPED_COOKIES) {
    for (const domain of ['', '; Domain=.bachatacalendar.co.uk']) {
      try {
        document.cookie = `${name}=${domain}; Path=/; Max-Age=0; SameSite=Lax`;
      } catch {
        /* cookies blocked: nothing was stored either */
      }
    }
  }
};

const clearFrom = (get: () => Storage, keys: readonly string[], prefixes: readonly string[], patterns: readonly RegExp[] = [], keep: (key: string) => boolean = () => false) => {
  let store: Storage;
  try {
    store = get();
  } catch {
    return; // storage blocked (private mode): nothing was stored either
  }
  try {
    const doomed = new Set(keys);
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (key && (prefixes.some((p) => key.startsWith(p)) || patterns.some((r) => r.test(key)))) doomed.add(key);
    }
    for (const key of doomed) {
      if (keep(key)) continue;
      try {
        store.removeItem(key);
      } catch {
        /* one key failing never stops the rest, or the sign-out */
      }
    }
  } catch {
    /* never break a sign-out over storage */
  }
};

/** Removes every person-scoped key from localStorage and sessionStorage, and the person-scoped cookies. Never throws. */
export const clearPersonScopedStorage = (): void => {
  if (typeof window === 'undefined') return;
  clearFrom(() => window.localStorage, PERSON_SCOPED_LOCAL_KEYS, PERSON_SCOPED_LOCAL_PREFIXES, PERSON_SCOPED_LOCAL_PATTERNS);
  clearFrom(() => window.sessionStorage, PERSON_SCOPED_SESSION_KEYS, PERSON_SCOPED_SESSION_PREFIXES);
  clearCookies();
  clearFlyers();
  clearCoursePhotos();
};

/**
 * Kept when the person changes WITHOUT a sign-out on this page: the next person's own sign-in may
 * have written these before anyone knew who they are (typed code, link sign-up, return-to, a vote).
 */
const SIGN_IN_FLOW_KEYS: ReadonlySet<string> = new Set([
  'pending_profile_role',
  'profile_entry_role',
  'profile_entry_flow',
  'auth_pending_return_to',
  'videographer_pre_auth',
  'pending_level_rating',
  'auth_code_step_v1',
  'invite_prefill_v1',
  'finish_profile_prompt_pending', // armed by the sign-in itself; finish_profile_skipped IS cleared
  'dancer_app_held_ratings', // every entry carries its own user id
  'course-everyone-draft', // typed before the email step, by whoever is signing in now
]);

/** Unsaved typing. An expired session must not lose it (the same person usually signs straight back in). */
const DRAFT_PREFIXES: readonly string[] = ['bc:organiser-edit-draft:', 'vendor_dashboard_draft_', 'da-poster-draft:', 'p3-create-draft', 'teach.', 'org-course:', 'tixdraft:', DRAFT_OWNER_KEY];
const isDraft = (key: string) => DRAFT_PREFIXES.some((p) => key.startsWith(p));

/**
 * The previous person's leftovers (e-mail, name, city, "skip finish profile") once the auth listener
 * says they are gone. NEVER the sb- session keys: they may already be the next person's.
 * `swapped`: a different person is signed in now, so the first one's drafts go too.
 * `nextId`: a store that person already owns keeps its drafts (they signed in first in another tab).
 */
export const clearPreviousPersonStorage = (swapped: boolean, nextId?: string | null): void => {
  if (typeof window === 'undefined') return;
  const theirs = (get: () => Storage): boolean => {
    try {
      return !!nextId && get().getItem(DRAFT_OWNER_KEY) === nextId;
    } catch {
      return false;
    }
  };
  const local = theirs(() => window.localStorage);
  const session = theirs(() => window.sessionStorage);
  const keep = (own: boolean) => (key: string) => SIGN_IN_FLOW_KEYS.has(key) || ((!swapped || own) && isDraft(key));
  clearFrom(() => window.localStorage, PERSON_SCOPED_LOCAL_KEYS, PERSON_SCOPED_LOCAL_PREFIXES, [], keep(local));
  clearFrom(() => window.sessionStorage, PERSON_SCOPED_SESSION_KEYS, PERSON_SCOPED_SESSION_PREFIXES, [], keep(session));
  clearCookies();
  if (swapped && !local) clearFlyers(); // an expired session keeps the flyer with its draft
};

let person: string | null | undefined;
/** Who is signed in now, outside React. null = nobody, undefined = not known yet. */
export const currentPersonId = (): string | null | undefined => person;

/**
 * The auth listener names the person (null = nobody). Typing kept through an expired session, also over a
 * reload or a closed tab, goes when somebody else signs in; the same person finds it again.
 */
export const notePerson = (uid: string | null): void => {
  const previous = person;
  person = uid;
  if (typeof window === 'undefined') return;
  if (!uid) {
    if (previous) ownPendingVote(previous);
    return;
  }
  const claim = (get: () => Storage, keys: readonly string[], prefixes: readonly string[]): boolean => {
    try {
      const was = get().getItem(DRAFT_OWNER_KEY);
      const other = !!was && was !== uid;
      if (other) clearFrom(get, keys, prefixes, [], (key) => !isDraft(key));
      if (was !== uid) get().setItem(DRAFT_OWNER_KEY, uid);
      return other;
    } catch {
      return false; // storage blocked: nothing was kept either
    }
  };
  if (claim(() => window.localStorage, PERSON_SCOPED_LOCAL_KEYS, PERSON_SCOPED_LOCAL_PREFIXES)) clearFlyers();
  claim(() => window.sessionStorage, PERSON_SCOPED_SESSION_KEYS, PERSON_SCOPED_SESSION_PREFIXES);
};

/** A vote tapped signed out and never sent belongs to the person who then signed in, once they leave. */
const ownPendingVote = (uid: string): void => {
  try {
    const vote = JSON.parse(window.localStorage.getItem('pending_level_rating') ?? 'null') as { uid?: string } | null;
    if (vote && !vote.uid) window.localStorage.setItem('pending_level_rating', JSON.stringify({ ...vote, uid }));
  } catch {
    /* unreadable: take() drops it */
  }
};

/**
 * First elements of the query keys whose answer is the same for every visitor. Anything NOT here counts
 * as personal and is dropped when the signed-in person changes, so a new key is safe by default: add one
 * only when a signed-out visitor gets the identical answer: a definer RPC without auth.uid(), or a table
 * whose rows are the same for everyone. 'dancer-profile' (and 'person-snapshot', built from it) is NOT
 * here: row-level security also hands a person their own archived row, under the same key. (In this module because useAuth is on every
 * page's first load, and one more module is one more request.)
 */
export const PUBLIC_QUERY_ROOTS: ReadonlySet<string> = new Set([
  'event-page-snapshot', 'festival-detail', 'festival-event', 'festival-snapshot', 'festival-hub-night',
  'festival-events-live-v2', 'festival-venue-gallery', 'entity-resolve',
  'event-program-items', 'event-program-sections', 'occurrence-program', 'occurrence-override-program',
  'calendar-events', 'map-events', 'tonight-events',
  'entity', 'entities-organisers', 'organiser-events', 'organiser-occ-events', 'organiser-occ-events-past',
  'organiser-stats', 'organiser-event-counts-all', 'organiser-next-event-dates', 'organiser-last-event-dates-v2',
  'public-venue', 'venue-upcoming-events', 'venues-directory', 'videographers', 'dj-profiles-directory',
  'teachers-directory-active-cities', 'teachers-directory-city-name', 'teachers-directory-list',
  'teachers-directory-other-cities', 'discount-partners-with-events',
  'city-canonical', 'city-country-code', 'city-details', 'facility-options',
  'popular-searches', 'public-search', 'public-search-full', 'search-discovery-rows',
  'open-raffles', 'raffle-stats', 'raffle-board', 'raffle-box', 'raffle-winners-strip', 'raffle-winners-wall',
  'dj-profile', 'teacher-profile', 'public-dancer-extras', 'hub-dancer-extras', 'restore-dancer-extras',
  'people-badges', 'profile-program-appearances', 'public-ticket-types', 'search-results',
  'more-events:organiser-flagship-v2', 'more-events:this-week-flagship', 'removed-extra-date',
  'organiser-full-profile', 'organiser-public-contact', 'organiser-public-team', 'organiser-public-team-flags',
  'organiser-picker-teacher-list', 'ambassador-link-public', 'ambassador-link-city',
  'city-search', 'city-search-any', 'org-city-search', 'p3-ob-city', 'door-towns', 'dancer4-city-chips',
  'dancer4-city-search', 'party-cities', 'party-week-cities', 'cancellation-reasons',
]);

export const isPublicQueryKey = (queryKey: readonly unknown[]): boolean =>
  typeof queryKey[0] === 'string' && PUBLIC_QUERY_ROOTS.has(queryKey[0]);
