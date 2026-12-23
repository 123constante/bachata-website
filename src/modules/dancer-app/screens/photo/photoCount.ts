import { currentHost, isSiteHost } from '@/lib/signedInHint';
import { trackAuthStep } from '@/lib/trackAuthStep';

type PhotoCount =
  | ['photo_reached' | 'photo_picked', 'ok']
  | ['photo_refused', 'refused' | 'wrong'] // refused = the face check, wrong = a wrong file
  | ['photo_saved', 'ok' | 'error'];

/** In memory only: nothing is kept on the phone, so a reload counts again (accepted, decision 16). */
const counted = new Set<string>();
/** Tests: a fresh page load. */
export const resetPhotoCounts = (): void => counted.clear();

/** The four photo counts: each step and outcome once per page load, only on our own site (not previews), never a person.
 *  trackAuthStep swallows every failure, so a count can never hold up a save. */
export const countPhoto = (...[step, outcome]: PhotoCount): void => {
  if (counted.has(`${step}:${outcome}`) || !isSiteHost(currentHost())) return;
  counted.add(`${step}:${outcome}`);
  trackAuthStep({ step, outcome });
};
