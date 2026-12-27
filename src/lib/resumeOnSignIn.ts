/**
 * Bring-back (flags.resumeOnSignIn): at /auth/callback, the one place every sign-in door ends, may this sign-in be
 * sent to the next unanswered question? Read only there. The addresses themselves live in lib/accountRouting.
 */
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { fetchProfileCompletion } from '@/hooks/useProfileCompletion';
import { APP_WELCOME_PATH, REMINDER_PARAM, RETURN_TO_PARAM, isOrganiserDoorReturnTo, isOrganiserTakeoverReturnTo, resumeStart } from '@/lib/accountRouting';
import { photoOnly } from '@/lib/authRouting';
import { isDoorReturnTo } from '@/lib/doorLink';

export type ResumeKind = 'questions' | 'photo';

const pathOf = (target: string): string => target.split(/[?#]/, 1)[0].toLowerCase().replace(/\/+$/, '');
const paramOf = (target: string, key: string): string | null => new URLSearchParams(target.split('#', 1)[0].split('?').slice(1).join('?')).get(key);

/** A task that asks no questions, resumed or not: a claim link, an organiser door or its invite, a team, class or ambassador invite. */
export const resumeSkips = (headedTo: string | null): boolean => {
  if (!headedTo) return false;
  const path = pathOf(headedTo);
  return (
    path === '/claim' || path.startsWith('/claim/') || paramOf(headedTo, 'claim') === '1' ||
    path === '/invite' || path.startsWith('/invite/') ||
    path.startsWith('/join/class/') || path.startsWith('/join/a/') ||
    isDoorReturnTo(headedTo) || isOrganiserDoorReturnTo(headedTo) || isOrganiserTakeoverReturnTo(headedTo)
  );
};

/** Heading to the setup itself with something to keep: the reminder's token, or one named step. It lands as it is. */
export const isSetupTask = (target: string): boolean =>
  pathOf(target) === APP_WELCOME_PATH && (paramOf(target, REMINDER_PARAM) !== null || paramOf(target, 'step') !== null);

/** The setup pages carry their own destination: that one is kept, or a nested returnTo would be lost. */
const beyondSetup = (target: string): string | null =>
  [APP_WELCOME_PATH, '/finish-profile'].includes(pathOf(target)) ? paramOf(target, RETURN_TO_PARAM) : target;

/** Where a resumed sign-in lands instead of `target`. */
export const resumeLanding = (kind: ResumeKind, target: string): string =>
  isSetupTask(target) || (kind === 'photo' && pathOf(target) === '/app/me/photo') ? target : resumeStart(kind, beyondSetup(target));

const MARK = 'resume_asked_v1:';
let lastAsked = ''; // blocked storage (in-app browsers): still once per page load
type SignedIn = { id: string; last_sign_in_at?: string | null };

/** Once per sign-in: true the first time this sign-in asks, false when the callback is opened again for the same one. */
export const takeResume = (user: SignedIn): boolean => {
  const stamp = `${user.id}:${user.last_sign_in_at ?? ''}`;
  if (lastAsked === stamp) return false;
  lastAsked = stamp;
  try {
    if (localStorage.getItem(MARK + user.id) === stamp) return false;
    localStorage.setItem(MARK + user.id, stamp);
  } catch {
    /* no storage: the page-load mark above */
  }
  return true;
};

/** What is left to ask, or null (finished, no profile, the dancer area closed to them). Throws when a read fails. */
export const readResume = async (): Promise<ResumeKind | null> => {
  const [completion, gate] = await Promise.all([fetchProfileCompletion(), rpcLoose('dancer_area_gate_v1')]);
  if (gate.error || (gate.data as { allowed?: unknown } | null)?.allowed !== true) return null;
  if (completion.status !== 'incomplete') return null;
  return photoOnly(completion.missing) ? 'photo' : 'questions';
};
