import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { BUYER_ONBOARDING_ENABLED } from '@/lib/buyerOnboardingFlag';
import { GOING_CHECKIN_ENABLED } from '@/lib/goingCheckin';
import type { GoingNextNight } from '@/modules/going/goingRpc';
import { DancerApiError, codeFromMessage, toDancerError } from './errors';
import { DANCER_GATE_RPC, backendOverride, fetchGateRaw, type DancerBackend } from './gateRpc';
import { BUYER_ROLES, DANCE_ROLES, FEEDBACK_KINDS, STRENGTH_STEPS, type BuyerRole, type DanceRole, type DancerDelta, type DancerGate, type DatedAchievement, type FeatureKey, type FeedbackKind, type FeedbackReceipt, type MyDancerEdit, type MyDancerStats, type MyFeatureInterest, type MyProfileViews, type PublicDancerExtras, type StrengthStep } from './types';

export { setFakeBackend, parseGate, type DancerBackend } from './gateRpc';

/**
 * Typed wrappers for the four dancer-area RPCs (INTERFACE section 5). Screens
 * call these and nothing else; every failure arrives as a DancerApiError whose
 * message is already the copy from api/errors.ts.
 *
 * The backend slot and the raw gate read live in api/gateRpc.ts (kept small:
 * see there). Tests swap the backend with setFakeBackend(createFakeBackend(...)) (see
 * api/fakeBackend.ts and shell/renderInShell.tsx) and go through the SAME
 * wrappers, so a screen test exercises the real parsing and error mapping.
 */
export const DANCER_RPC = {
  gate: DANCER_GATE_RPC,
  myEdit: 'my_dancer_edit_v1',
  save: 'save_my_dancer_profile_v2',
  publicExtras: 'get_public_dancer_extras_v1',
  stats: 'my_dancer_stats_v1',
  views: 'my_profile_views_v1',
  feedback: 'submit_feedback_v1',
  registerInterest: 'register_feature_interest_v1',
  myInterest: 'my_feature_interest_v1',
  // Not in types.ts yet (the auto-heal PR regenerates it); rpcLoose takes the name as a string.
  ensureProfile: 'ensure_my_dancer_profile_v1',
  setBuyerRoles: 'set_my_buyer_roles_v1',
} as const;

const call = async (fn: string, args?: Record<string, unknown>): Promise<unknown> => {
  const { data, error } = await rpcLoose(fn, args);
  if (error) {
    // PostgREST passes the DB's DETAIL (the field, for some codes) as `details`.
    const details = (error as { details?: unknown }).details;
    throw new DancerApiError(codeFromMessage(error.message), error.message, typeof details === 'string' ? details : null);
  }
  return data;
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

/**
 * Review S7: a vocabulary value the client does not know (admin renamed or added one)
 * degrades to the safe default and is logged once per value, never cast through.
 */
const warned = new Set<string>();
const unknownValue = (field: string, value: unknown) => {
  const key = `${field}:${String(value)}`;
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(`[dancer-app] unknown ${field} from the server: ${JSON.stringify(value)}; using the safe default`);
};
const isStep = (v: unknown): v is StrengthStep => (STRENGTH_STEPS as readonly unknown[]).includes(v);
const isRole = (v: unknown): v is DanceRole => (DANCE_ROLES as readonly unknown[]).includes(v);

const parseRole = (v: unknown): DanceRole | null => {
  if (v === null || v === undefined || v === '') return null;
  if (isRole(v)) return v;
  unknownValue('dance_role', v);
  return null;
};

const isBuyerRole = (v: unknown): v is BuyerRole => (BUYER_ROLES as readonly unknown[]).includes(v);

/** buyer_roles -> the known roles in the server's order; an unknown value is dropped (logged once). */
export const parseBuyerRoles = (v: unknown): BuyerRole[] => {
  const got = strings(v).filter((r) => {
    if (isBuyerRole(r)) return true;
    unknownValue('buyer_roles', r);
    return false;
  });
  return BUYER_ROLES.filter((r) => got.includes(r));
};

const parseStep = (v: unknown): StrengthStep | null => {
  if (v === null || v === undefined) return null;
  if (isStep(v)) return v;
  unknownValue('strength.next_step', v);
  return null;
};

const parseSteps = (v: unknown): StrengthStep[] =>
  strings(v).filter((s): s is StrengthStep => {
    if (isStep(s)) return true;
    unknownValue('strength.missing', s);
    return false;
  });

/** achievements_dated -> [{text, year}]: never null, blank texts dropped, a year only when a whole number, max 4. */
export const parseDatedAchievements = (v: unknown): DatedAchievement[] => {
  if (!Array.isArray(v)) return [];
  const out: DatedAchievement[] = [];
  for (const item of v) {
    if (!isRecord(item) || typeof item.text !== 'string' || item.text.trim() === '') continue;
    out.push({ text: item.text, year: typeof item.year === 'number' && Number.isInteger(item.year) ? item.year : null });
    if (out.length === 4) break;
  }
  return out;
};

/** my_dancer_edit_v1 / save_my_dancer_profile_v2 -> MyDancerEdit; arrays are never null. */
export const parseMyDancerEdit = (data: unknown): MyDancerEdit => {
  if (!isRecord(data) || typeof data.profile_id !== 'string') {
    throw new DancerApiError('unknown', 'my_dancer_edit_v1 returned an unexpected shape');
  }
  const s = isRecord(data.strength) ? data.strength : {};
  return {
    profile_id: data.profile_id,
    user_id: str(data.user_id) ?? '',
    display_name: str(data.display_name),
    first_name: str(data.first_name),
    surname: str(data.surname),
    hide_surname_publicly: data.hide_surname_publicly === true,
    based_city_id: str(data.based_city_id),
    city_name: str(data.city_name),
    dance_role: parseRole(data.dance_role),
    nationality: str(data.nationality),
    languages: strings(data.languages),
    bio: str(data.bio),
    instagram: str(data.instagram),
    facebook: str(data.facebook),
    website_url: str(data.website_url),
    whatsapp: str(data.whatsapp),
    show_whatsapp_publicly: data.show_whatsapp_publicly !== false,
    // OFF unless the server says true (owner decision: off by default).
    show_going_photo: data.show_going_photo === true,
    avatar_url: str(data.avatar_url),
    dance_started_year: typeof data.dance_started_year === 'number' ? data.dance_started_year : null,
    favorite_styles: strings(data.favorite_styles),
    favorite_songs: strings(data.favorite_songs),
    achievements: strings(data.achievements),
    achievements_dated: parseDatedAchievements(data.achievements_dated),
    other_roles: strings(data.other_roles),
    buyer_roles: parseBuyerRoles(data.buyer_roles),
    looking_for_partner: typeof data.looking_for_partner === 'boolean' ? data.looking_for_partner : null,
    partner_search_role: str(data.partner_search_role),
    partner_years_min: typeof data.partner_years_min === 'number' ? data.partner_years_min : null,
    partner_years_max: typeof data.partner_years_max === 'number' ? data.partner_years_max : null,
    partner_details: str(data.partner_details),
    partner_practice_goals: strings(data.partner_practice_goals),
    is_active: data.is_active !== false,
    erase_requested_at: str(data.erase_requested_at),
    linked_from_admin: data.linked_from_admin === true,
    complete: data.complete === true,
    strength: {
      pct: typeof s.pct === 'number' ? s.pct : 0,
      next_step: parseStep(s.next_step),
      missing: parseSteps(s.missing),
    },
  };
};

/**
 * `goingNext` = the going module's parseGoingNext over the same reply, passed in so this
 * file (in the /app/* first load) has no static going import; [] while the switch is off.
 */
export const parsePublicExtras = (data: unknown, goingNext: GoingNextNight[] = []): PublicDancerExtras => {
  if (data === null || data === undefined) return null;
  if (!isRecord(data)) throw new DancerApiError('unknown', 'get_public_dancer_extras_v1 returned an unexpected shape');
  return { bio: str(data.bio), languages: strings(data.languages), whatsapp: str(data.whatsapp), goingNext };
};

/** A count from the server: a whole number >= 0, anything else (null, NaN, text, negative) is 0 -- never NaN on a screen. */
const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export const parseMyStats = (data: unknown): MyDancerStats => {
  if (!isRecord(data) || typeof data.profile_id !== 'string') throw new DancerApiError('unknown', 'my_dancer_stats_v1 returned an unexpected shape');
  return {
    profile_id: data.profile_id,
    member_since: str(data.member_since),
    nights_going_upcoming: count(data.nights_going_upcoming),
    nights_went: count(data.nights_went),
    level_votes: count(data.level_votes),
    views_30_days: count(data.views_30_days),
    views_total: count(data.views_total),
  };
};

export const parseMyViews = (data: unknown): MyProfileViews => {
  if (!isRecord(data) || typeof data.profile_id !== 'string') throw new DancerApiError('unknown', 'my_profile_views_v1 returned an unexpected shape');
  return {
    profile_id: data.profile_id,
    total: count(data.total),
    last_7_days: count(data.last_7_days),
    last_30_days: count(data.last_30_days),
    previous_30_days: count(data.previous_30_days),
    last_viewed_at: str(data.last_viewed_at),
  };
};

const isKind = (v: unknown): v is FeedbackKind => (FEEDBACK_KINDS as readonly unknown[]).includes(v);

export const parseFeedbackReceipt = (data: unknown): FeedbackReceipt => {
  if (!isRecord(data) || typeof data.id !== 'string') throw new DancerApiError('unknown', 'submit_feedback_v1 returned an unexpected shape');
  return { id: data.id, kind: isKind(data.kind) ? data.kind : 'general', created_at: str(data.created_at) ?? '' };
};

const FEATURES: readonly FeatureKey[] = ['partner_search', 'classes', 'badges', 'year_in_review'];

export const parseMyInterest = (data: unknown): MyFeatureInterest => {
  const rows = isRecord(data) && Array.isArray(data.features) ? data.features : [];
  const registered = rows.flatMap((r) => (isRecord(r) && FEATURES.includes(r.feature as FeatureKey) ? [r.feature as FeatureKey] : []));
  return { registered };
};

const realBackend: DancerBackend = {
  fetchGate: fetchGateRaw,
  fetchMyDancerEdit: async () => parseMyDancerEdit(await call(DANCER_RPC.myEdit)),
  saveMyDancerProfile: async (delta) => parseMyDancerEdit(await call(DANCER_RPC.save, { p_payload: delta })),
  fetchPublicExtras: async (profileId) => {
    const data = await call(DANCER_RPC.publicExtras, { p_profile_id: profileId });
    // The going parser loads only while the going switch is on (nothing going renders off).
    const goingNext = GOING_CHECKIN_ENABLED ? (await import('@/modules/going/goingRpc')).parseGoingNext(data) : [];
    return parsePublicExtras(data, goingNext);
  },
  fetchMyStats: async () => parseMyStats(await call(DANCER_RPC.stats)),
  fetchMyViews: async () => parseMyViews(await call(DANCER_RPC.views)),
  submitFeedback: async (body, kind, page) => parseFeedbackReceipt(await call(DANCER_RPC.feedback, { p_body: body, p_kind: kind, p_page: page })),
  registerFeatureInterest: async (feature) => {
    const data = await call(DANCER_RPC.registerInterest, { p_feature: feature });
    return { alreadyRegistered: isRecord(data) && data.already_registered === true };
  },
  fetchMyFeatureInterest: async () => parseMyInterest(await call(DANCER_RPC.myInterest)),
  setMyBuyerRoles: async (roles) => strings(await call(DANCER_RPC.setBuyerRoles, { p_roles: roles })),
  ensureMyDancerProfile: async () => {
    const data = await call(DANCER_RPC.ensureProfile);
    return { created: isRecord(data) && data.created === true };
  },
};

const backend = (): DancerBackend => backendOverride() ?? realBackend;

const wrap = async <T>(run: () => Promise<T>): Promise<T> => {
  try {
    return await run();
  } catch (err) {
    throw toDancerError(err);
  }
};

/** dancer_area_gate_v1. Callers: gate/useDancerArea only (it owns the signed-out rule). */
export const fetchGate = (): Promise<DancerGate> => wrap(() => backend().fetchGate());

/** my_dancer_edit_v1: the signed-in person's own profile, everything the Edit / Home screens show. */
export const fetchMyDancerEdit = (): Promise<MyDancerEdit> => wrap(async () => {
  try {
    return await backend().fetchMyDancerEdit();
  } catch (err) {
    // Buyer onboarding A: a signed-in person with no profile gets one created silently, then
    // the read runs once more. If the create itself fails (rate_limited, not_signed_in, offline)
    // the ORIGINAL no_profile stands, so the "Message us" fallback shows and the next visit retries.
    if (!BUYER_ONBOARDING_ENABLED || toDancerError(err).code !== 'no_profile') throw err;
    try {
      await backend().ensureMyDancerProfile();
    } catch {
      throw err;
    }
    return backend().fetchMyDancerEdit();
  }
});

/** The keys save_my_dancer_profile_v2 refuses (by mere presence) from a person with no other profile type. */
const WHATSAPP_KEYS = ['whatsapp', 'show_whatsapp_publicly'] as const;

/** R6: a person whose other_roles is empty never sends a WhatsApp key (the DB says `whatsapp_not_allowed`). */
export const dropWhatsappIfNotAllowed = (delta: DancerDelta, person: Pick<MyDancerEdit, 'other_roles'>): DancerDelta => {
  if (person.other_roles.length > 0) return delta;
  const out = { ...delta };
  for (const k of WHATSAPP_KEYS) delete out[k];
  return out;
};

/**
 * save_my_dancer_profile_v2: send ONLY the changed keys (absent = leave as is).
 * An empty delta is not sent at all: "saving an untouched record sends nothing".
 * WhatsApp keys are dropped for a person with no other profile type; when the
 * caller did not pass `current` and the delta carries one, the person is read
 * first (my_dancer_edit_v1) to know.
 */
export const saveMyDancerProfile = (delta: DancerDelta, current?: MyDancerEdit): Promise<MyDancerEdit> =>
  wrap(async () => {
    let person = current;
    // Review N1: an empty delta is never sent, with or without `current` (read the person instead).
    if (!person && (Object.keys(delta).length === 0 || WHATSAPP_KEYS.some((k) => k in delta))) person = await backend().fetchMyDancerEdit();
    const send = person ? dropWhatsappIfNotAllowed(delta, person) : delta;
    if (Object.keys(send).length === 0 && person) return person;
    return backend().saveMyDancerProfile(send);
  });

/**
 * set_my_buyer_roles_v1 (buyer onboarding B): the "What are you?" answer. The same set as the
 * person already has sends NOTHING (an untouched answer is not a save); [] is allowed (clears).
 * Returns the person with the roles the server stored, for writeMyDancerEdit.
 */
export const saveMyBuyerRoles = (roles: readonly BuyerRole[], current: MyDancerEdit): Promise<MyDancerEdit> =>
  wrap(async () => {
    const next = BUYER_ROLES.filter((r) => roles.includes(r));
    if (next.length === current.buyer_roles.length && next.every((r) => current.buyer_roles.includes(r))) return current;
    const stored = await backend().setMyBuyerRoles(next);
    return { ...current, buyer_roles: parseBuyerRoles(stored) };
  });

/** get_public_dancer_extras_v1: bio, languages and (only when allowed) WhatsApp for a public page. */
export const fetchPublicExtras = (profileId: string): Promise<PublicDancerExtras> =>
  wrap(() => backend().fetchPublicExtras(profileId));

/** my_dancer_stats_v1: the numbers strip on Home and My page. */
export const fetchMyStats = (): Promise<MyDancerStats> => wrap(() => backend().fetchMyStats());

/** my_profile_views_v1: how many people looked at the page. */
export const fetchMyViews = (): Promise<MyProfileViews> => wrap(() => backend().fetchMyViews());

/** submit_feedback_v1: one message; `page` is the route the person was on. */
export const submitFeedback = (body: string, kind: FeedbackKind, page: string | null): Promise<FeedbackReceipt> =>
  wrap(() => backend().submitFeedback(body, kind, page));

/** register_feature_interest_v1: idempotent ("tell me when it is ready"). */
export const registerFeatureInterest = (feature: FeatureKey): Promise<{ alreadyRegistered: boolean }> =>
  wrap(() => backend().registerFeatureInterest(feature));

/** my_feature_interest_v1: which features this person already asked about. */
export const fetchMyFeatureInterest = (): Promise<MyFeatureInterest> => wrap(() => backend().fetchMyFeatureInterest());
