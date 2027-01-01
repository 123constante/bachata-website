/**
 * Photo ask at sign-in (flags.signinPhotoAsk): at /auth/callback, the one place every sign-in door ends, is this person
 * sent to "Add your photo" or "Take a new photo" first? Its own read: lib/resumeOnSignIn answers nothing for a finished profile.
 */
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { APP_HOME_PATH, sendsUnfinishedBack } from '@/lib/accountRouting';
import { eventReturnFromBridge, photoOnly } from '@/lib/authRouting';
import type { ProfileCompletion } from '@/lib/profileCompletion';
import { areaOpen, askSkips, beyondSetup, isSetupTask, pathOf, type ResumeKind } from '@/lib/resumeOnSignIn';
import { questionsHref } from '@/modules/setup-profile/questionOrder';

type PhotoAsk = 'add' | 'redo';
/** unfinished: a page behind the dancer gate would send them back. othersLeft: more than the photo is missing. */
export type PhotoAskRead = { ask: PhotoAsk; unfinished: boolean; othersLeft: boolean };

const PHOTO_PATH = '/app/me/photo';
/** How every address photoAskLanding gives begins. */
export const PHOTO_ASK_PREFIX = `${PHOTO_PATH}?ask=`;

/** What to ask, or null. A first sign-in with an unfinished profile keeps the sign-up's own questions. Never throws. */
export const readPhotoAsk = async (read: Promise<ProfileCompletion>, firstSignIn: boolean): Promise<PhotoAskRead | null> => {
  try {
    const [answer, completion, open] = await Promise.all([rpcLoose('my_photo_ask_v1'), read, areaOpen()]);
    const ask = (answer.data as { ask?: unknown } | null)?.ask;
    if (answer.error || !open || (ask !== 'add' && ask !== 'redo')) return null;
    const finished = completion.status === 'complete';
    if (!finished && (completion.status !== 'incomplete' || firstSignIn)) return null;
    return { ask, unfinished: !finished || ask === 'add', othersLeft: !finished && !photoOnly(completion.missing) };
  } catch {
    return null;
  }
};

/**
 * The photo screen's address, carrying where to go on to. null = no ask, today's landing.
 * `target`: where the sign-in goes, as a page of this site (null = it cannot carry one). `resume`: what bring-back has for them.
 */
export const photoAskLanding = ({ ask, unfinished, othersLeft }: PhotoAskRead, target: string | null, resume: ResumeKind | null): string | null => {
  // The questions have a photo step of their own, and so does the page they were going to: never two photo screens.
  if (!target || resume === 'questions' || isSetupTask(target) || pathOf(target) === PHOTO_PATH) return null;
  if (othersLeft && sendsUnfinishedBack(target)) return null;
  if (ask === 'redo' && (resume === 'photo' || resume === 'photo-more')) return null;
  const beyond = beyondSetup(target);
  // An event on its own address rides over the bridge: what it is there for is read from the event itself.
  const event = eventReturnFromBridge(beyond);
  if (askSkips(beyond) || (event && askSkips(event.slice(new URL(event).origin.length)))) return null;
  const onward = beyond ?? APP_HOME_PATH;
  const after = resume === 'more' || resume === 'photo-more' ? questionsHref(beyond === '/' ? null : beyond, 'signin') : onward;
  // "Carry on" and "Not now" never open a page that sends them straight back: the calendar instead, as drawn.
  const carryOn = !unfinished ? after : sendsUnfinishedBack(onward) ? '/' : onward;
  return `${PHOTO_ASK_PREFIX}${ask}&return=${encodeURIComponent(after)}&back=${encodeURIComponent(carryOn)}`;
};
