/**
 * Bring-back (flags.resumeOnSignIn): at /auth/callback, the one place every sign-in door ends, may this sign-in be
 * sent to the next unanswered question? Read only there. The addresses themselves live in lib/accountRouting.
 */
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { fetchProfileCompletion } from '@/hooks/useProfileCompletion';
import { APP_WELCOME_PATH, REMINDER_PARAM, RETURN_TO_PARAM, isOrganiserDoorReturnTo, isOrganiserTakeoverReturnTo, resumeNotNow, resumeStart } from '@/lib/accountRouting';
import { BUYING_PARAM, eventReturnFromBridge, photoOnly, photoScreenHref } from '@/lib/authRouting';
import { flags } from '@/lib/featureFlags';
import { isDoorReturnTo } from '@/lib/doorLink';
import type { ProfileCompletion } from '@/lib/profileCompletion';
import { COUNTRY, pageComesFirst, questionsHref } from '@/modules/setup-profile/questionOrder';
import { forgetSkipped } from '@/modules/setup-profile/skippedQuestions';
import { moreLeft } from '@/modules/setup-profile/useMoreQuestions';

/** 'more': the four basics are done, a must or an optional question is left. 'photo-more': the photo, then those. */
export type ResumeKind = 'questions' | 'photo' | 'photo-more' | 'more';

export const pathOf = (target: string): string => target.split(/[?#]/, 1)[0].toLowerCase().replace(/\/+$/, '');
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

/** Tickets, raffle pages, organiser, teacher and DJ pages, admin. */
const NEVER_ASKED = /^\/(app\/tickets|account\/(my-tickets|tickets|o|p3|new|series|team|t|dj|areas)|tickets|t|door|raffle|dashboard\/cant-come|start-organiser|teacher-claim|teach|admin)(\/|$)/;

/** A page nobody with the basics done is stopped on the way to, on top of resumeSkips. */
export const askSkips = (target: string | null): boolean =>
  resumeSkips(target) || pageComesFirst(target) || (target !== null && (NEVER_ASKED.test(pathOf(target)) || paramOf(target, BUYING_PARAM) !== null));

/** Heading to the setup itself with something to keep: the reminder's token, or one named step. It lands as it is. */
export const isSetupTask = (target: string): boolean =>
  pathOf(target) === APP_WELCOME_PATH && (paramOf(target, REMINDER_PARAM) !== null || paramOf(target, 'step') !== null);

/** The setup pages carry their own destination: that one is kept, or a nested returnTo would be lost. */
export const beyondSetup = (target: string): string | null =>
  [APP_WELCOME_PATH, '/finish-profile'].includes(pathOf(target)) ? paramOf(target, RETURN_TO_PARAM) : target;

/** Where a resumed sign-in lands instead of `target`. */
export const resumeLanding = (kind: ResumeKind, target: string): string => {
  if (isSetupTask(target)) return target;
  const beyond = beyondSetup(target);
  const skips = askSkips(beyond);
  if (kind === 'more') return skips ? target : questionsHref(beyond, 'signin');
  if (kind === 'questions') return resumeStart(kind, beyond);
  if (pathOf(target) === '/app/me/photo') return target;
  // With the photo ask on, tickets, organiser pages and the rest are never interrupted for the photo alone either.
  // An event on its own address rides over the bridge: what it is there for (buying a ticket) is read from the event itself.
  const event = flags.signinPhotoAsk ? eventReturnFromBridge(beyond) : null;
  if (flags.signinPhotoAsk && (skips || (event && askSkips(event.slice(new URL(event).origin.length))))) return target;
  return kind === 'photo' || skips ? resumeStart('photo', beyond) : photoScreenHref(questionsHref(beyond === '/' ? null : beyond, 'signin'), resumeNotNow(beyond));
};

const MARK = 'resume_asked_v1:';
/** The photo ask keeps its own mark: bring-back may have taken the other one in the same sign-in. */
export const PHOTO_ASK_MARK = 'photo_asked_v1:';
const lastAsked: Record<string, string> = {}; // blocked storage (in-app browsers): still once per page load
type SignedIn = { id: string; last_sign_in_at?: string | null };

/** Once per sign-in: true the first time this sign-in asks, false when the callback is opened again for the same one. */
export const takeResume = (user: SignedIn, mark = MARK): boolean => {
  const stamp = `${user.id}:${user.last_sign_in_at ?? ''}`;
  if (lastAsked[mark] === stamp) return false;
  lastAsked[mark] = stamp;
  // No sign-in time to tell two sign-ins apart: nothing is stored, or the next one would never ask.
  if (!user.last_sign_in_at) return true;
  try {
    if (localStorage.getItem(mark + user.id) === stamp) return false;
    localStorage.setItem(mark + user.id, stamp);
  } catch {
    /* no storage: the page-load mark above */
  }
  return true;
};

/** /app/welcome is open to this person. */
export const areaOpen = async (): Promise<boolean> => {
  const gate = await rpcLoose('dancer_area_gate_v1');
  return !gate.error && (gate.data as { allowed?: unknown } | null)?.allowed === true;
};

/** takeResume for the questions: every sign-in asks all that is left, so what was skipped before is asked again. The country is not. */
export const takeQuestions = (user: SignedIn): boolean => {
  if (!takeResume(user)) return false;
  forgetSkipped(user.id, [COUNTRY]);
  return true;
};

/** The four basics are done and a must or an optional question is left. Throws when a read fails. */
export const askAtSignIn = async (completion: Promise<ProfileCompletion>): Promise<boolean> => {
  const more = moreLeft();
  return (await completion).status === 'complete' && (await more) && (await areaOpen());
};

/** Which basics are left to ask, or null (finished, no profile, the dancer area closed to them). Throws when a read fails. */
export const readResume = async (read: Promise<ProfileCompletion> = fetchProfileCompletion()): Promise<'questions' | 'photo' | null> => {
  const [completion, open] = await Promise.all([read, areaOpen()]);
  if (!open) return null;
  if (completion.status !== 'incomplete') return null;
  return photoOnly(completion.missing) ? 'photo' : 'questions';
};
