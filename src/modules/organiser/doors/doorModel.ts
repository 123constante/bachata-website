// Organiser front door: pure logic only (no React, no network). The server's shape is docs/briefs/organiser-doors-build-contract.md.
import { isRealDateKey, keyToUtcNoon, londonTodayKey } from '@/lib/londonDate';
import { currencyOfCountry, decimalPoint, isCurrency, priceCap } from '../shared/currencies';
import { TOWN_LIMITED_LINE, isAbroad, type Town } from '../shared/towns';
import { SECOND_EMAIL, isSignedOutAnswer } from './accessWords';

export { isSignedOutAnswer };
/** After the name: "Is this you?" (08), who are you (09), we are checking (11), has a manager (12), this page is yours (14). */
const MATCH_STEPS = ['match', 'who', 'waiting', 'managed', 'mine'] as const;
type MatchStep = (typeof MATCH_STEPS)[number];
export type DoorStep = 'door' | 'wa' | 'email' | 'code' | 'name' | MatchStep | 'photo' | 'event' | 'venue' | 'flyer' | 'pay' | 'live' | 'later';
const isMatchStep = (s: unknown): s is MatchStep => (MATCH_STEPS as readonly unknown[]).includes(s);
/** The six set-up steps, in order: a step's place is its share of the progress bar. */
export const SETUP_STEPS = ['name', 'photo', 'event', 'venue', 'flyer', 'pay'] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];
export const isSetupStep = (s: unknown): s is SetupStep => (SETUP_STEPS as readonly unknown[]).includes(s);
/** A step the door comes back to after the email is proven: a set-up step or one of the match screens. */
export type KeptStep = SetupStep | MatchStep;
const isKeptStep = (s: unknown): s is KeptStep => isSetupStep(s) || isMatchStep(s);
/** The page that may already be this person's. */
export interface Match { id: string; name: string; city: string }
/** "No, mine is different" holds for that page and that name only. */
export const notMeKey = (name: string, id: string): string => `${name.trim().toLowerCase()}|${id}`;
/** Case 14, 12 or 08 for a page, from the claim rule's hint and whether the page has an owner; 'home' when it is theirs already. */
export const matchScreen = (hint: string | null | undefined, claimed: boolean): 'home' | 'mine' | 'managed' | 'match' =>
  hint === 'yours' ? 'home' : hint === 'email_matches' || hint === 'email_matches_unproven' ? 'mine' : hint === 'managed' || claimed ? 'managed' : 'match';
/**
 * A waiting request brings back "We are checking" in place of the name step or of the screens about that same page.
 * `open` null: the list could not be read, so nothing changes. "We are checking" with nothing waiting any more goes back to the name.
 */
export function withOpenRequests(s: Stored, open: readonly string[] | null): Stored {
  if (!open) return s;
  if (open.length && (s.step === 'name' || s.step === 'waiting' || (isMatchStep(s.step) && !!s.match && open.includes(s.match.id)))) return { ...s, step: 'waiting' };
  return s.step === 'waiting' ? { ...s, step: 'name' } : s;
}
export const percentOf = (s: DoorStep): number => (isSetupStep(s) ? Math.round(((SETUP_STEPS.indexOf(s) + 1) / 6) * 100) : 0);

export type PayMethod = 'door' | 'ticket_link' | 'bank_transfer' | 'cash' | 'free';
/** The five drawn chips, one to one with the server's payment methods. */
export const PAY_CHIPS: readonly (readonly [string, PayMethod])[] = [['Pay at the door', 'door'], ['Ticket link', 'ticket_link'], ['Bank transfer', 'bank_transfer'], ['Cash', 'cash'], ['Free', 'free']];
/** Free clears the others; any other chip clears Free. */
export const togglePay = (pay: PayMethod[], k: PayMethod): PayMethod[] =>
  pay.includes(k) ? pay.filter((x) => x !== k) : k === 'free' ? ['free'] : [...pay.filter((x) => x !== 'free'), k];

export type { Town };
/** A listed venue (id), or a new place held on the phone until the final save (id null). `country`: its ISO code, when known. */
export type DoorVenue =
  | { id: string; name: string; country?: string; city?: string }
  | { id: null; name: string; lat: number; lng: number; address: string; postcode: string; city_name: string; /** The listed town picked for it, sent in place of city_name. */ town_key?: string; country?: string; confirm_new?: boolean };
export interface NearVenue { id: string; name: string; address: string | null; postcode: string | null; city_name: string | null; country?: string; distance_m: number }

export interface Answers {
  email: string; name: string; townText: string; town: Town | null; photoUrl: string;
  event: string; date: string; starts: string; ends: string; venueText: string; venue: DoorVenue | null; flyerUrl: string;
  pay: PayMethod[]; link: string; price: string;
  /** The currency the person chose; '' = the venue country's. */
  currency?: string;
  /** "Who are you?": a few words for the person who answers the request. */
  who: string;
}
export const EMPTY_ANSWERS: Answers = { email: '', name: '', townText: '', town: null, photoUrl: '', event: '', date: '', starts: '', ends: '', venueText: '', venue: null, flyerUrl: '', pay: [], link: '', price: '', who: '' };

const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });
const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' });
/** The closed Date box: "Tue 12 Jan" ('' for no date). Built part by part so no engine adds a comma. */
export function dateWords(key: string): string {
  if (!isRealDateKey(key)) return '';
  const d = new Date(keyToUtcNoon(key));
  return `${WEEKDAY.format(d)} ${d.getUTCDate()} ${MONTH.format(d)}`;
}
/** One line under a venue name: neighbourhood (else postcode), then the town. */
export const venueLine = (v: { postcode?: string | null; city_name?: string | null }, neighbourhood?: string | null): string =>
  [neighbourhood?.trim() || v.postcode?.trim(), v.city_name?.trim()].filter(Boolean).join(', ');

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const HTTPS_RE = /^https:\/\/\S+$/i;
/** null = no price typed; NaN = not a price; else the number (0 to the currency's cap, at most 2 decimals). A typed currency sign is fine. */
export function parsePrice(text: string, currency = 'GBP'): number | null {
  const t = decimalPoint(text.trim().replace(/^\p{Sc}\s*|\s*\p{Sc}$/u, ''));
  if (!t) return null;
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return NaN;
  const n = Number(t);
  return n <= priceCap(currency) ? n : NaN;
}
/** The price's currency: the one chosen, else the venue country's (else the picked town's, for a new place abroad). Null = nobody knows yet, so none is shown and the server decides. */
export function priceCurrency(a: Pick<Answers, 'currency' | 'venue' | 'town'>): string | null {
  if (a.currency) return a.currency;
  const v = a.venue;
  if (!v) return currencyOfCountry(a.town?.code);
  if (v.country) return currencyOfCountry(v.country);
  if (!('lat' in v)) return null;
  // Where the pin and the picked town do not agree, nothing is claimed.
  return isAbroad(null, v) === isAbroad(a.town?.code) ? currencyOfCountry(a.town?.code ?? 'GB') : null;
}

export interface Refusal { reason: string; detail?: string }
/**
 * The server's own checks, run on the phone when Next is tapped (same reasons, so the same words).
 * `noTownHits`: the town search answered and found no town for the typed text. `townsFailed` / `venuesFailed`: the search
 * itself failed (no signal), so there is no list to choose from and no line may ask for a choice.
 */
export function checkStep(step: SetupStep, a: Answers, opts: { today?: string; noTownHits?: boolean; townsFailed?: boolean; townsLimited?: boolean; venuesFailed?: boolean } = {}): Refusal[] {
  const out: Refusal[] = [];
  if (step === 'name') {
    if (!a.name.trim()) out.push({ reason: 'name_or_city_missing', detail: 'name' });
    if (!a.town) out.push(opts.townsFailed ? { reason: opts.townsLimited ? 'town_search_limited' : 'town_search_failed' } : opts.noTownHits && a.townText.trim() ? { reason: 'city_not_found' } : { reason: 'name_or_city_missing', detail: 'city' });
  } else if (step === 'photo') {
    if (!HTTPS_RE.test(a.photoUrl)) out.push({ reason: 'photo_required' });
  } else if (step === 'event') {
    if (!a.event.trim()) out.push({ reason: 'event_invalid', detail: 'name_required' });
    if (!isRealDateKey(a.date)) out.push({ reason: 'event_invalid', detail: 'date_invalid' });
    else if (a.date < (opts.today ?? londonTodayKey())) out.push({ reason: 'date_past' });
    if (!TIME_RE.test(a.starts) || !TIME_RE.test(a.ends)) out.push({ reason: 'event_invalid', detail: 'times_required' });
    else if (a.starts === a.ends) out.push({ reason: 'event_invalid', detail: 'times_invalid' });
  } else if (step === 'venue') {
    if (!a.venue) out.push({ reason: opts.venuesFailed ? 'venue_list_failed' : 'venue_invalid' });
  } else if (step === 'flyer') {
    if (!HTTPS_RE.test(a.flyerUrl)) out.push({ reason: 'flyer_required' });
  } else {
    if (!a.pay.length) out.push({ reason: 'pay_invalid' });
    if (a.pay.includes('ticket_link') && !HTTPS_RE.test(a.link.trim())) out.push({ reason: 'ticket_url_invalid' });
    if (!a.pay.includes('free') && Number.isNaN(parsePrice(a.price, priceCurrency(a) ?? ''))) out.push({ reason: 'price_invalid' });
  }
  return out;
}
/** The first set-up step that is not ready, with its problems (the final tap checks all six again: a date can pass while the set-up waits). */
export function firstProblem(a: Answers, today?: string): { step: SetupStep; problems: Refusal[] } | null {
  for (const step of SETUP_STEPS) {
    const problems = checkStep(step, a, { today });
    if (problems.length) return { step, problems };
  }
  return null;
}

/** p_setup for organiser_setup_v1. No social, no description, no timezone (contract). */
export function setupPayload(a: Answers): Record<string, unknown> {
  const v = a.venue;
  const currency = priceCurrency(a);
  const price = a.pay.includes('free') ? null : parsePrice(a.price, currency ?? '');
  return {
    name: a.name.trim(),
    city: a.town?.id ?? '',
    photo_url: a.photoUrl,
    // Narrow on 'lat': strict mode is off, so a test on `id` does not narrow the union. Only a new place carries lat.
    venue: !v ? null : 'lat' in v ? {
      name: v.name, lat: v.lat, lng: v.lng,
      ...(v.address ? { address: v.address } : {}), ...(v.postcode ? { postcode: v.postcode } : {}), ...(v.town_key || v.city_name ? { city_name: v.town_key || v.city_name } : {}),
      ...(v.confirm_new ? { confirm_new: true } : {}),
    } : { id: v.id },
    event: { name: a.event.trim(), date: a.date, start_time: a.starts, end_time: a.ends, flyer_url: a.flyerUrl },
    pay: {
      methods: a.pay,
      ...(a.pay.includes('ticket_link') ? { ticket_url: a.link.trim() } : {}),
      // The currency on the screen is the one sent. The UK's own is left out: the server picks it, as it does when none could be shown.
      ...(price !== null && !Number.isNaN(price) ? { price, ...(currency && (a.currency || currency !== 'GBP') ? { currency } : {}) } : {}),
    },
  };
}

export const WORDS = {
  fail: 'Something went wrong. Nothing was saved. Your answers are kept, tap again.',
  nameTaken: 'Another organiser page already has that name. Try another.',
  noTown: 'No town called \u201c{town}\u201d. Message us on WhatsApp.',
  tooBig: 'That picture is too big. Choose one under 10 MB.',
  photoFailed: 'The photo did not upload. Check your connection and try again. Your other changes are kept.',
  flyerFailed: 'The photo did not upload. Check your connection and try again. Your text is kept.',
  secondEmail: SECOND_EMAIL,
  nearby: 'Is it one of these?',
  /** Refusals another tap cannot change: the line must not promise that it will. */
  notMade: 'We could not make your page. Message us on WhatsApp.',
} as const;

/** Where a line sits on its step (name and event draw each line under its own box). */
export type Slot = 'name' | 'town' | 'eventName' | 'date' | 'times';
/** `step: 'home'` opens the organiser home; `step: 'email'` goes back to prove the email; both keep every answer and show no line. */
export interface RefusalRow { step: SetupStep | 'email' | 'home'; line: string; slot?: Slot }
const ADD_NAME = 'Add a name.';
const DATE = 'Pick a date that is today or later.';
const TIMES = 'Add a start and end time.';
const CHOOSE_VENUE = 'Choose a venue to carry on.';
const CLOSED = 'New pages are closed right now. Message us on WhatsApp.';
const NOT_MADE: RefusalRow = { step: 'pay', line: WORDS.notMade };
/** THE table: every refusal (answered by the server or found on the phone) -> its step and its words. Keys: reason, or reason:detail. */
const REFUSALS: Readonly<Record<string, RefusalRow>> = {
  name_taken: { step: 'pay', line: WORDS.nameTaken },
  name_invalid: { step: 'name', slot: 'name', line: ADD_NAME },
  'name_or_city_missing:name': { step: 'name', slot: 'name', line: ADD_NAME },
  'name_or_city_missing:city': { step: 'name', slot: 'town', line: 'Choose your town from the list.' },
  city_not_found: { step: 'name', slot: 'town', line: WORDS.noTown },
  city_not_uk: { step: 'name', slot: 'town', line: WORDS.noTown },
  photo_required: { step: 'photo', line: 'Add a logo to continue.' },
  'event_invalid:name_required': { step: 'event', slot: 'eventName', line: ADD_NAME },
  'event_invalid:date_invalid': { step: 'event', slot: 'date', line: DATE },
  date_past: { step: 'event', slot: 'date', line: DATE },
  'event_invalid:times_required': { step: 'event', slot: 'times', line: TIMES },
  'event_invalid:times_invalid': { step: 'event', slot: 'times', line: TIMES },
  flyer_required: { step: 'flyer', line: 'Add your flyer to continue.' },
  pay_invalid: { step: 'pay', line: 'Pick at least one.' },
  ticket_url_invalid: { step: 'pay', line: 'A ticket link must start with https://' },
  price_invalid: { step: 'pay', line: 'Type the price as a number, like 8 or 8.50.' },
  venue_invalid: { step: 'venue', line: CHOOSE_VENUE },
  venue_not_found: { step: 'venue', line: CHOOSE_VENUE },
  venue_not_uk: { step: 'venue', line: 'That place is outside the UK. Message us on WhatsApp.' },
  /** A new place: the pay step asks for its town ("Add the town"). A listed venue: refused as town_needed:listed. */
  town_needed: { step: 'pay', line: 'Which town is it in? Your event cannot go public without it.' },
  'town_needed:listed': { step: 'venue', line: 'We do not know which town that venue is in. Choose another, or add it as a new venue.' },
  venue_nearby: { step: 'pay', line: WORDS.nearby },
  limit_reached: { step: 'pay', line: 'That is the limit for today. Try again tomorrow, or message us on WhatsApp.' },
  flag_off: { step: 'pay', line: CLOSED },
  signup_not_open: { step: 'pay', line: CLOSED },
  signin_doorway_read_only: { step: 'pay', line: WORDS.secondEmail },
  not_publishable: NOT_MADE,
  publish_refused: NOT_MADE,
  not_ready: NOT_MADE,
  event_refused: NOT_MADE,
  setup_invalid: NOT_MADE,
  // Found on the phone only (never sent by the set-up call).
  town_search_failed: { step: 'name', slot: 'town', line: WORDS.fail },
  town_search_limited: { step: 'name', slot: 'town', line: TOWN_LIMITED_LINE },
  venue_list_failed: { step: 'venue', line: WORDS.fail },
  email_invalid: { step: 'email', line: 'Enter a valid email, like name@example.com.' },
  upload_too_big: { step: 'photo', line: WORDS.tooBig },
  'upload_failed:photo': { step: 'photo', line: WORDS.photoFailed },
  'upload_failed:flyer': { step: 'flyer', line: WORDS.flyerFailed },
  already_owns_page: { step: 'home', line: '' },
  not_authenticated: { step: 'email', line: '' },
  email_not_proven: { step: 'email', line: '' },
};
const FAIL_ROW: RefusalRow = { step: 'pay', line: WORDS.fail };
/** Anything the table does not name is the standard line on the pay step. `a` settles the one reason the server sends without saying which box. */
export function refusalRow(r: Refusal, a?: Pick<Answers, 'name' | 'townText'>): RefusalRow {
  const detail = r.detail ?? (r.reason === 'name_or_city_missing' ? (a && !a.name.trim() ? 'name' : 'city') : undefined);
  // Own keys only: a reason is the server's text, and "__proto__" must not find a row.
  const own = (k: string): RefusalRow | null => (Object.prototype.hasOwnProperty.call(REFUSALS, k) ? REFUSALS[k] : null);
  const row = (detail ? own(`${r.reason}:${detail}`) : null) ?? own(r.reason) ?? FAIL_ROW;
  return row.line === WORDS.noTown ? { ...row, line: WORDS.noTown.replace('{town}', a?.townText.trim() ?? '') } : row;
}
/** True when the table has no row for it: the standard line shows and the reason code goes to Sentry. */
export const isUnknownRefusal = (r: Refusal): boolean => refusalRow(r).line === WORDS.fail;

export type SetupAnswer =
  | { kind: 'live'; organiserId: string; slug: string; name: string }
  | { kind: 'refused'; refusal: Refusal; venues: NearVenue[] }
  /** A raised error, a lost reply or an answer nobody can read: `code` is safe to report (never the server's free text). */
  | { kind: 'failed'; code: string };
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const CODE_RE = /^[a-z0-9_]{1,60}$/;
export function parseNearVenues(raw: unknown): NearVenue[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Record<string, unknown>[]).filter((v) => v && typeof v === 'object' && str(v.id) && str(v.name)).map((v) => ({
    id: str(v.id), name: str(v.name), address: str(v.address) || null, postcode: str(v.postcode) || null, city_name: str(v.city_name) || null,
    ...(str(v.country) ? { country: str(v.country) } : {}), distance_m: typeof v.distance_m === 'number' ? v.distance_m : 0,
  }));
}
/** A replayed answer (the same key, sent again) is the first answer: success, never an error. */
export function parseSetupAnswer(data: unknown): SetupAnswer {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  if (d?.ok === true && str(d.organiser_id) && str(d.slug)) return { kind: 'live', organiserId: str(d.organiser_id), slug: str(d.slug), name: str(d.display_name) };
  if (d?.ok === false && CODE_RE.test(str(d.reason))) {
    const detail = str(d.detail);
    return { kind: 'refused', refusal: { reason: str(d.reason), ...(CODE_RE.test(detail) ? { detail } : {}) }, venues: parseNearVenues(d.venues) };
  }
  return { kind: 'failed', code: 'unreadable_answer' };
}

/** A raised error: a sign-out and the one reason that also arrives raised are read here; anything else fails with a safe code. */
export function parseSetupError(message: string | null | undefined, code?: string | null, status?: number): SetupAnswer {
  if (isSignedOutAnswer(status, code)) return { kind: 'refused', refusal: { reason: 'not_authenticated' }, venues: [] };
  if ((message ?? '').includes('signin_doorway_read_only')) return { kind: 'refused', refusal: { reason: 'signin_doorway_read_only' }, venues: [] };
  return { kind: 'failed', code: CODE_RE.test(message ?? '') ? (message as string) : 'raised_error' };
}

// ---- Answers stay on the phone (S4, S8): one versioned key, owned by the signed-in user once known. ----
export const DOOR_STORE_KEY = 'bc.organiser-door.v1';
export interface Stored {
  v: 1; uid: string | null; step: DoorStep; a: Answers;
  /** The set-up key: made once, sent again on every retry. */
  key: string;
  /** The email a code was sent to: that email never gets a second code by itself. */
  sentTo: string;
  /** Funnel steps already counted for this set-up. */
  fired: string[];
  /** The page name the server refused as taken. */
  taken: string;
  /** Where to return after the email is proven again (a save answered not_authenticated or email_not_proven). */
  resume: KeptStep | null;
  /** The page the name step found, and the pages this person said are not theirs (notMeKey). */
  match: Match | null;
  notMe: string[];
  /** Someone signed in must prove the email AGAIN: the sign-in time they had then ('' when unknown). Only a newer sign-in or a typed code ends it. */
  again: string | null;
}
export function newSetupKey(): string {
  const c = typeof crypto !== 'undefined' ? crypto : undefined;
  if (c?.randomUUID) return c.randomUUID();
  const b = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
/** A clean start: the door screen, or for someone already signed in the name step (no email to ask for). */
export const freshStored = (uid: string | null = null): Stored => ({ v: 1, uid, step: uid ? 'name' : 'door', a: EMPTY_ANSWERS, key: newSetupKey(), sentTo: '', fired: [], taken: '', resume: null, match: null, notMe: [], again: null });
/** localStorage, or null where the browser refuses it (the set-up then lasts one sitting). */
export function doorStorage(): Storage | null {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
}
const STEPS: readonly DoorStep[] = ['door', 'wa', 'email', 'code', ...SETUP_STEPS, ...MATCH_STEPS];
/** Stored text is only trusted as far as its shape: anything odd becomes the empty answer. */
function cleanAnswers(r: Record<string, unknown>): Answers {
  const t = r.town as Record<string, unknown> | null;
  const v = r.venue as Record<string, unknown> | null;
  const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  const some = (from: Record<string, unknown>, ...keys: string[]) => Object.fromEntries(keys.filter((k) => str(from[k])).map((k) => [k, str(from[k])]));
  return {
    email: str(r.email), name: str(r.name), townText: str(r.townText), town: t && str(t.id) && str(t.name) ? { id: str(t.id), name: str(t.name), ...some(t, 'code', 'country', 'city', 'cityId') } : null,
    photoUrl: str(r.photoUrl), event: str(r.event), date: str(r.date), starts: str(r.starts), ends: str(r.ends), venueText: str(r.venueText), flyerUrl: str(r.flyerUrl),
    venue: !v || !str(v.name) ? null : str(v.id) ? { id: str(v.id), name: str(v.name), ...some(v, 'country', 'city') } : num(v.lat) && num(v.lng)
      ? { id: null, name: str(v.name), lat: v.lat, lng: v.lng, address: str(v.address), postcode: str(v.postcode), city_name: str(v.city_name), ...some(v, 'town_key', 'country'), ...(v.confirm_new === true ? { confirm_new: true } : {}) } : null,
    pay: PAY_CHIPS.map(([, k]) => k).filter((k) => Array.isArray(r.pay) && r.pay.includes(k)), link: str(r.link), price: str(r.price), ...(isCurrency(r.currency) ? { currency: r.currency } : {}), who: str(r.who),
  };
}
export function readStored(store: Storage | null): Stored | null {
  try {
    const s = JSON.parse(store?.getItem(DOOR_STORE_KEY) ?? 'null') as Partial<Stored> | null;
    if (!s || s.v !== 1 || !s.a || typeof s.a !== 'object' || typeof s.key !== 'string' || !s.key || !STEPS.includes(s.step as DoorStep)) return null;
    const m = s.match as unknown as Record<string, unknown> | null | undefined;
    const match = m && str(m.id) && str(m.name) ? { id: str(m.id), name: str(m.name), city: str(m.city) } : null;
    // A match screen without its page has nothing to show or to ask about ("we are checking" needs none).
    const kept = <T extends string | null | undefined>(x: T): T | 'name' => (isMatchStep(x) && x !== 'waiting' && !match ? 'name' : x);
    return { v: 1, uid: typeof s.uid === 'string' ? s.uid : null, step: kept(s.step as DoorStep), match, notMe: Array.isArray(s.notMe) ? s.notMe.map(String) : [], a: cleanAnswers(s.a as unknown as Record<string, unknown>), key: s.key, sentTo: str(s.sentTo), fired: Array.isArray(s.fired) ? s.fired.map(String) : [], taken: str(s.taken), resume: isKeptStep(s.resume) ? kept(s.resume) : null, again: typeof s.again === 'string' ? s.again : null };
  } catch { return null; }
}
export function writeStored(store: Storage | null, s: Stored): void {
  try { store?.setItem(DOOR_STORE_KEY, JSON.stringify(s)); } catch { /* full or blocked: this sitting still works */ }
}
export function clearStored(store: Storage | null): void {
  try { store?.removeItem(DOOR_STORE_KEY); } catch { /* nothing to clear */ }
}
/** Back to the email step to prove the email again, then on to `resume`. Every answer and both uploaded links stay. */
export const proveAgain = (s: Stored, resume: KeptStep, email?: string | null, signedInAt: string | null = null): Stored =>
  ({ ...s, step: 'email', resume, sentTo: '', again: signedInAt, a: { ...s.a, email: email || s.a.email } });
/** Still waiting for that proof: the same sign-in as when it was asked for (a reload is no proof). */
export const mustProveAgain = (s: Stored | null, signedInAt?: string | null): boolean => !!s && s.again !== null && (!signedInAt || signedInAt === s.again);
/**
 * What the door opens with. Another account on the same phone starts clean; answers typed before the
 * sign-in become that person's. Signed out with a set-up under way: the email step, then back where they were.
 */
export function openStored(s: Stored | null, uid: string | null, email?: string | null, signedInAt?: string | null): Stored {
  if (!s || (uid && s.uid && s.uid !== uid)) return freshStored(uid);
  if (!uid) {
    if (isKeptStep(s.step)) return { ...s, step: 'email', resume: s.step };
    return s.step === 'wa' || (s.step === 'code' && !s.a.email.trim()) ? { ...s, step: 'door' } : s;
  }
  if ((s.step === 'email' || s.step === 'code') && mustProveAgain(s, signedInAt)) return { ...s, uid };
  const step: DoorStep = isKeptStep(s.step) ? s.step : (s.resume ?? 'name');
  const fired = s.fired.includes('org_code') ? s.fired : [...s.fired, 'org_code'];
  return { ...s, uid, step, resume: null, again: null, ...(justProven(s, email) ? { sentTo: '', fired } : {}) };
}
/** This sign-in proved the email a code was sent to (typed code or emailed link): count it and record the consent shown with the code. */
export const justProven = (s: Stored | null, email?: string | null): boolean => !!s?.sentTo && s.sentTo === (email ?? '').trim().toLowerCase();
