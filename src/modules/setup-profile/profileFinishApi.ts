// The 7-thing "finished" read and save (admin migration 20270328100028): my_profile_missing_v2 / my_profile_finish_save_v2.
// Photo, first name, city and lead/follow keep their own save paths; the gates still ask for those four only.
import { rpcLoose } from '@/integrations/supabase/rpcLoose';

export type MoreKey = 'nationality' | 'languages' | 'start_year';
export type WinnerKey = 'year' | 'surname' | 'instagram' | 'phone' | 'styles' | 'bio';

export type FinishAnswer = {
  profileId: string | null;
  /** The new questions still unanswered, in the order they are asked. */
  more: MoreKey[];
  /** What a raffle winner still has to add after the profile steps, in the order they are asked. */
  winner: WinnerKey[];
  /** Keys the server kept as they were ("phone": another account holds that number). */
  notSaved: string[];
};

const MORE_ORDER: readonly MoreKey[] = ['nationality', 'languages', 'start_year'];

function parseFinish(data: unknown): FinishAnswer {
  const raw = (data ?? {}) as Record<string, unknown>;
  if (!Array.isArray(raw.missing) || typeof raw.values !== 'object' || raw.values === null) throw new Error('unexpected_answer');
  const missing = raw.missing as unknown[];
  const v = raw.values as Record<string, unknown>;
  const none = (x: unknown) => typeof x !== 'string' || x.trim() === '';
  const winner: WinnerKey[] = [];
  if (missing.includes('start_year')) winner.push('year');
  if (none(v.surname)) winner.push('surname');
  if (none(v.instagram) && v.no_instagram !== true) winner.push('instagram');
  if (none(v.phone)) winner.push('phone');
  if (!Array.isArray(v.dance_styles) || v.dance_styles.length === 0) winner.push('styles');
  if (none(v.bio)) winner.push('bio');
  return {
    profileId: typeof raw.profile_id === 'string' ? raw.profile_id : null,
    more: MORE_ORDER.filter((k) => missing.includes(k)),
    winner,
    notSaved: Array.isArray(raw.not_saved) ? raw.not_saved.filter((x): x is string => typeof x === 'string') : [],
  };
}

async function call(fn: string, args?: Record<string, unknown>): Promise<FinishAnswer> {
  const { data, error } = await rpcLoose(fn, args);
  if (error) throw new Error(error.message);
  return parseFinish(data);
}

export const readProfileFinish = (): Promise<FinishAnswer> => call('my_profile_missing_v2');
export const saveProfileFinish = (payload: Record<string, unknown>): Promise<FinishAnswer> =>
  call('my_profile_finish_save_v2', { p_payload: payload });

const REFUSED: ReadonlyArray<[string, string]> = [
  ['invalid_phone', 'That phone number does not look right. Check it and try again.'],
  ['invalid_instagram', 'That Instagram name does not look right. Check it and try again.'],
  ['bio_has_link', 'Please take the link or web address out of your bio.'],
  ['bio_too_long', 'Your bio is too long. Please shorten it.'],
];
export const PHONE_TAKEN = 'Another account already has that number, so it was not saved. Try a different number.';

/** The words for a failed save. The typed answer always stays on screen. */
export const finishSaveError = (e: unknown): string => {
  const m = e instanceof Error ? e.message : '';
  return REFUSED.find(([code]) => m.includes(code))?.[1] ?? 'We could not save that. Check your connection and try again.';
};
