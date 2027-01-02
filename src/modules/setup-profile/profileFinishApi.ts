// The "who still needs what" read and save (admin migration 20270328100034): my_profile_missing_v2 / my_profile_finish_save_v2.
// Photo, first name, city and lead/follow keep their own save paths; the gates still ask for those four only.
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { EXTRAS, MUSTS, type ExtraKey, type MustKey } from './questionOrder';

export type { ExtraKey, MustKey };
export type MoreKey = MustKey | ExtraKey;
export type WinnerKey = 'year' | 'surname' | 'instagram' | 'phone' | 'styles' | 'bio';

export type FinishAnswer = {
  profileId: string | null;
  /** The must-answer questions still unanswered. Only the server decides this. */
  more: MustKey[];
  /** The questions that can be skipped and have no answer yet. */
  extras: ExtraKey[];
  /** What a raffle winner still has to add after the profile steps, in the order they are asked. */
  winner: WinnerKey[];
  /** Keys the server kept as they were ("phone": another account holds that number). */
  notSaved: string[];
  /** A new account: the dancer area stays closed until the questions are answered. Only the server's own `true` counts (no key = an older server). */
  mustFinish: boolean;
};

function parseFinish(data: unknown): FinishAnswer {
  const raw = (data ?? {}) as Record<string, unknown>;
  if (!Array.isArray(raw.missing) || typeof raw.values !== 'object' || raw.values === null) throw new Error('unexpected_answer');
  const missing = raw.missing as unknown[];
  const v = raw.values as Record<string, unknown>;
  const none = (x: unknown) => (Array.isArray(x) ? x.length === 0 : typeof x !== 'string' || x.trim() === '');
  const empty: Record<ExtraKey, boolean> = {
    languages: none(v.languages),
    styles: none(v.dance_styles),
    bio: none(v.bio),
    instagram: none(v.instagram) && v.no_instagram !== true,
    surname: none(v.surname),
    phone: none(v.phone),
    display: none(v.display_name),
    songs: none(v.favorite_songs),
    achievements: none(v.achievements),
    facebook: none(v.facebook),
    website: none(v.website_url),
  };
  const winner: WinnerKey[] = (['surname', 'instagram', 'phone', 'styles', 'bio'] as const).filter((k) => empty[k]);
  if (missing.includes('start_year')) winner.unshift('year');
  const profileId = typeof raw.profile_id === 'string' ? raw.profile_id : null;
  return {
    profileId,
    mustFinish: raw.must_finish === true && profileId !== null,
    more: MUSTS.filter((k) => missing.includes(k)),
    extras: EXTRAS.filter((k) => empty[k]),
    winner,
    notSaved: Array.isArray(raw.not_saved) ? raw.not_saved.filter((x): x is string => typeof x === 'string') : [],
  };
}

async function call(fn: string, args?: Record<string, unknown>): Promise<FinishAnswer> {
  const { data, error } = await rpcLoose(fn, args);
  if (error) throw new Error(error.message);
  return parseFinish(data);
}

// The newest save's answer. A read that was already on its way, or an older save that answers late, never replaces it.
let started = 0;
let newest: { order: number; answer: FinishAnswer } | null = null;
const savedListeners = new Set<(answer: FinishAnswer) => void>();
/** Told each save's answer at once, so what was locked opens without a reload. */
export const onFinishSaved = (listener: (answer: FinishAnswer) => void): (() => void) => {
  savedListeners.add(listener);
  return () => { savedListeners.delete(listener); };
};

export const readProfileFinish = async (): Promise<FinishAnswer> => {
  const before = newest;
  const answer = await call('my_profile_missing_v2');
  return newest && newest !== before && newest.answer.profileId === answer.profileId ? { ...newest.answer, notSaved: [] } : answer;
};
export const saveProfileFinish = async (payload: Record<string, unknown>): Promise<FinishAnswer> => {
  const order = ++started;
  const answer = await sendProfileFinish(payload);
  if (!newest || newest.order < order) {
    newest = { order, answer };
    savedListeners.forEach((tell) => tell(answer));
  }
  return answer;
};
const sendProfileFinish = async ({ partner_details, ...payload }: Record<string, unknown>): Promise<FinishAnswer> => {
  // my_profile_finish_save_v2 refuses the partner line (unknown_key), so it goes through the profile save. First: a failure
  // leaves the question unanswered, so it is asked again with the line still typed. Safe to send twice.
  if (partner_details !== undefined) {
    const { error } = await rpcLoose('save_my_dancer_profile_v2', { p_payload: { partner_details } });
    if (error) throw new Error(error.message);
  }
  const save = () => call('my_profile_finish_save_v2', { p_payload: payload });
  try {
    return await save();
  } catch (e) {
    // "5+" over an older stored range: this save ignores an empty value, so the old "to" year stays and the server refuses.
    if (!(e instanceof Error) || !e.message.includes('invalid_partner_years_range')) throw e;
    const { partner_years_min, partner_years_max } = payload;
    const { error } = await rpcLoose('save_my_dancer_profile_v2', { p_payload: { partner_years_min, partner_years_max } });
    if (error) throw new Error(error.message);
    return save();
  }
};

const REFUSED: ReadonlyArray<[string, string]> = [
  ['invalid_phone', 'That phone number does not look right. Check it and try again.'],
  ['invalid_whatsapp', 'That WhatsApp number does not look right. Check it and try again.'],
  ['invalid_instagram', 'That Instagram name does not look right. Check it and try again.'],
  ['invalid_handle', 'That name or link does not look right. Check it and try again.'],
  ['invalid_url', 'That link does not look right. Check it and try again.'],
  ['invalid_display_name', 'Use up to 40 letters, with no links and no @.'],
  ['partner_details_too_long', 'That is too long. Please shorten it.'],
  ['invalid_text', 'That is too long. Please shorten it.'],
  ['invalid_list', 'Keep each one under 80 letters, and no more than 20.'],
  ['bio_has_link', 'Please take the link or web address out of your bio.'],
  ['bio_too_long', 'Your bio is too long. Please shorten it.'],
];
export const PHONE_TAKEN = 'Another account already has that number, so it was not saved. Try a different number.';

/** The words for a failed save. The typed answer always stays on screen. */
export const finishSaveError = (e: unknown): string => {
  const m = e instanceof Error ? e.message : '';
  return REFUSED.find(([code]) => m.includes(code))?.[1] ?? 'We could not save that. Check your connection and try again.';
};
