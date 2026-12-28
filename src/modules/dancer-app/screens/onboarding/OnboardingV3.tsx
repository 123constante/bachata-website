import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams, type NavigateFunction } from 'react-router-dom';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { APP_HOME_PATH, RESUME_PARAM, RETURN_TO_PARAM, onboardingEnd, resumeHref, resumeNotNow, resumeOnSignInActive } from '@/lib/accountRouting';
import { Card } from '@/modules/organiser/ui';
import { diffDelta } from '../../api/delta';
import { toDancerError } from '../../api/errors';
import { PROFILE_HELP_MESSAGE, dancerMessageUsUrl } from '../../api/messageUs';
import SetupPromptCard from '@/modules/setup-profile/SetupPromptCard';
import { saveMyBuyerRoles } from '../../api/rpc';
import { BUYER_ROLES, type BuyerRole, type DancerDelta, type MyDancerEdit } from '../../api/types';
import { resetDancerGate, useMyDancerEdit, usePutMyDancerEdit } from '../../api/useMyDancerEdit';
import { daConfetti } from '../../shell/confetti';
import { LINK_GHOST, LINK_PRIMARY } from '../blocks';
import { ASK_PARAM, asksWhatIsMissing } from '@/modules/setup-profile/questionOrder';
import { rememberSkipped } from '@/modules/setup-profile/skippedQuestions';
import { BeforeLeaving } from './BeforeLeaving';
import { firstRequiredStage, type RequiredStage } from './model';
import { POSTER_STEPS, bandForYearV3, celebratesOnLeave, partnerDelta, partnerDraftFrom, partnerPosterBase, posterResume, posterReturnTo, resumeStep, stepsFor, yearForBandV3, type PartnerDraftV3, type PosterStep, type StepV3, type YearBandV3 } from './modelV3';
import { PosterFrame, PosterLoading } from './PosterFrame';
import { PosterBio, PosterCity, PosterDone, PosterLead, PosterBackAgain, PosterName, PosterPartner, PosterPhoto, PosterRoles, PosterStyles, PosterYears } from './PosterSteps';
import { countPhoto } from '../photo/photoCount';
import { useFaceSend } from '../photo/useFaceSend';
import { CityCard, NameCard, RoleCard, photoHandoff } from './steps';
import { bioLinkResult, linkPrefill } from './bioModel';
import { BioLinksCardV3, PartnerCardV3, PartnerSheetV3, PhotoCardV3, RolesCardV3, StylesCardV3, YearsCardV3 } from './stepsV3';
import { PrimaryButton, WRAP } from './ui';
import { flags } from '@/lib/featureFlags';
import { asksRequiredOnly, missingProfileFields, type ProfileField } from '@/lib/profileCompletion';
import { useAuth } from '@/hooks/useAuth';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import {
  ALREADY_LISTED_LINK_LABEL,
  ALREADY_LISTED_TITLE,
  ALREADY_LISTED_URL,
  PENDING_ROLE_INTENT_KEY,
  ROLE_INTENT_META_KEY,
  SET_MY_ROLE_INTENT_RPC,
  alreadyListedMarkKey,
  choseTeacherOrDj,
  holdsSeatFromOrganiserHome,
  landingPathAfterAuth,
  parseRoleIntentResult,
  posterInFlowMarkKey,
  readSignupRoles,
  signupIntentLanding,
} from '@/lib/auth-otp-routing';
import { validStartYear } from '@/lib/yearsDancing';
import { LockedHome } from '../home/lockedMode';
import { DANCER_RATE_ENABLED } from '../nights/heldRatings';
import { DANCER_ONBOARDING_V3_ENABLED } from './onboardingV3Flag';
import { NeonFrame } from './neon/NeonFrame';
import { RolesNeon, StylesNeon, YearsNeon } from './neon/NeonSteps';
import { NeonPartner } from './neon/NeonPartner';
import { BioNeon, PhotoNeon } from './neon/NeonPhotoBio';
import { YoureIn } from './neon/YoureIn';
import { CityNeon, NameNeon, RoleNeon } from './neon/NeonAuthSteps';
import { boom } from './neon/neonConfetti';
import { CONFETTI_DELAY_MS } from './neonMotion';
import { clearPosterDraft, readPosterDraft, writePosterDraft } from './posterDraft';
import { dropPhoneBack, usePhoneBack } from './usePhoneBack';
import { journeyOn, markPending, markVisit, openJourney } from '@/modules/teacher-way-in/journeyDoor';

/** Same 3 lines as OnboardingScreen's leaveFor (copied, not exported: the old file stays untouched). */
const leaveFor = (qc: QueryClient, navigate: NavigateFunction, end: string) => {
  if (end !== APP_HOME_PATH) resetDancerGate(qc);
  navigate(end, { replace: true });
};

/** Server refusals that say what to fix in the person's own answer (poster: a plain line, not a save failure). */
const VALIDATION_CODES: ReadonlySet<string> = new Set([
  'first_name_required', 'city_required', 'photo_required', 'invalid_display_name', 'invalid_text', 'invalid_role', 'invalid_year',
  'bio_too_long', 'bio_has_link', 'invalid_handle', 'invalid_url', 'invalid_whatsapp', 'invalid_phone', 'invalid_instagram',
  'instagram_taken', 'invalid_list', 'invalid_achievement_year', 'invalid_roles', 'too_many_roles', 'unknown_role', 'whatsapp_not_allowed',
]);

/** The sign-up questions asked before the code: the existing cards, unchanged. */
const PRE_STAGES: readonly RequiredStage[] = ['name', 'city', 'role'];

/** Switch on: the profile is finished when none of these is missing. */
const FINISHED_ITEMS = ['first_name', 'city', 'role', 'photo', 'started_year', 'styles'] as const;

/**
 * Set when the photo tile hands off, so coming back lands on the photo step (with the photo shown), not Home.
 * 'bio' (poster, P772): the photo was saved inside step 8, so a reload carries on at step 9, not on the finished screen.
 */
const PHOTO_FLAG = 'da-onboarding-v3-photo';
const PHOTO_SAVED = 'bio';
const flag = (op: 'get' | 'set' | 'saved' | 'isSaved' | 'clear'): boolean => {
  try {
    if (op === 'set') window.sessionStorage.setItem(PHOTO_FLAG, '1');
    else if (op === 'saved') window.sessionStorage.setItem(PHOTO_FLAG, PHOTO_SAVED);
    else if (op === 'isSaved') return window.sessionStorage.getItem(PHOTO_FLAG) === PHOTO_SAVED;
    else if (op === 'clear') window.sessionStorage.removeItem(PHOTO_FLAG);
    else return window.sessionStorage.getItem(PHOTO_FLAG) !== null;
  } catch {
    /* storage can be blocked: the resume rule still works from server data */
  }
  return false;
};

/** Finishing for the Dancers page (asksRequiredOnly): the screens of the missing required answers, nothing else. */
const REQUIRED_STEP: Record<ProfileField, PosterStep> = { first_name: 'name', based_city_id: 'city', dance_role: 'lead', avatar_url: 'photo' };
const requiredLeft = (p: MyDancerEdit): PosterStep[] => missingProfileFields(p).map((f) => REQUIRED_STEP[f]);

/** The saved bio-step values a bio draft was typed over (posterDraft drops it once they change). */
const bioBase = (p: MyDancerEdit) => [p.bio, linkPrefill(p)];

/** Neither role-intent call holds the step longer than the sign-up's own read timeout. */
const ROLE_INTENT_TIMEOUT_MS = 4000;

/** Poster step 1: the sign-up's pending roles (this browser's stash, then the account metadata), or none. */
const pendingSignupRoles = (meta: unknown): readonly BuyerRole[] => {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(PENDING_ROLE_INTENT_KEY);
  } catch {
    /* unreadable: the metadata still carries them */
  }
  return readSignupRoles(stored, meta) ?? [];
};

/** Records the ticked roles once with set_my_role_intent_v1; true only when it answered. Never throws, logs no account detail. */
const recordRoleIntent = async (roles: readonly BuyerRole[]): Promise<boolean> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      rpcLoose(SET_MY_ROLE_INTENT_RPC, { p_roles: [...roles] }),
      new Promise<'timeout'>((resolve) => {
        timer = setTimeout(() => resolve('timeout'), ROLE_INTENT_TIMEOUT_MS);
      }),
    ]);
    if (result !== 'timeout' && !result.error && parseRoleIntentResult(result.data)) return true;
  } catch {
    /* falls through */
  } finally {
    if (timer) clearTimeout(timer);
  }
  console.debug('[set_my_role_intent] not recorded');
  return false;
};

/** The roles the account already stored (my_role_intent_v1), or null when the read failed, timed out or came back malformed. */
const readStoredIntent = async (): Promise<readonly BuyerRole[] | null> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      rpcLoose('my_role_intent_v1'),
      new Promise<'timeout'>((resolve) => {
        timer = setTimeout(() => resolve('timeout'), ROLE_INTENT_TIMEOUT_MS);
      }),
    ]);
    if (result === 'timeout' || result.error) return null;
    const roles = (result.data as { roles?: unknown } | null)?.roles;
    if (roles === null || roles === undefined) return [];
    if (!Array.isArray(roles) || !roles.every((r) => typeof r === 'string')) return null;
    return BUYER_ROLES.filter((r) => roles.includes(r));
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/** The callback's "no dancer match" mark for this account (AuthCallback). Blocked storage: no mark. */
const listedMark = (userId: string | undefined): boolean => {
  if (!userId) return false;
  try {
    return window.sessionStorage.getItem(alreadyListedMarkKey(userId)) === '1';
  } catch {
    return false;
  }
};

/** Does the account hold an organiser seat (organiser_home_v1)? null when the read fails, times out or is malformed. */
const readHoldsSeat = async (): Promise<boolean | null> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      rpcLoose('organiser_home_v1'),
      new Promise<'timeout'>((resolve) => {
        timer = setTimeout(() => resolve('timeout'), ROLE_INTENT_TIMEOUT_MS);
      }),
    ]);
    if (result === 'timeout' || result.error) return null;
    return holdsSeatFromOrganiserHome(result.data);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/**
 * P776: has this person answered the partner question? The profile reads a new account's default as "No"; the
 * server's missing list tells the two apart. 'unknown' (failed, slow or malformed read) changes nothing.
 */
type PartnerMark = 'answered' | 'unanswered' | 'unknown';
const readPartnerMark = async (): Promise<PartnerMark> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      rpcLoose('my_profile_missing_v2'),
      new Promise<'timeout'>((resolve) => {
        timer = setTimeout(() => resolve('timeout'), ROLE_INTENT_TIMEOUT_MS);
      }),
    ]);
    if (result === 'timeout' || result.error) return 'unknown';
    const missing = (result.data as { missing?: unknown } | null)?.missing;
    if (!Array.isArray(missing)) return 'unknown';
    return missing.includes('partner') ? 'unanswered' : 'answered';
  } catch {
    return 'unknown';
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/**
 * Poster: this account is in the questions and has not left them (posterInFlowMarkKey, localStorage so a
 * new tab keeps it). Blocked storage: no mark, today's behaviour.
 */
const inFlow = (op: 'get' | 'set' | 'clear', userId: string | undefined): boolean => {
  if (!userId) return false;
  try {
    const key = posterInFlowMarkKey(userId);
    if (op === 'set') window.localStorage.setItem(key, '1');
    else if (op === 'clear') window.localStorage.removeItem(key);
    else return window.localStorage.getItem(key) === '1';
  } catch {
    /* blocked storage: no mark */
  }
  return false;
};

/**
 * Poster flow end: the Teacher/DJ landing (signupIntentLanding) replaces ONLY a default destination -- no
 * returnTo param at all (the dancer Home) or the plain dancer sign-up default the callback carried. Any
 * explicit returnTo wins, an explicit /app/home included.
 */
const isDefaultEnd = (end: string, rawReturnTo: string | null): boolean =>
  (rawReturnTo === null && end === APP_HOME_PATH) ||
  end === landingPathAfterAuth({ organiserSelfServe: flags.organiserSelfServe, organiserP3: flags.organiserP3, role: 'dancer', isSignup: true });

/** Set once the "You're in" moment has shown, so a reload does not repeat it. */
const SEEN_FLAG = 'da-onboarding-v8-youre-in';
const seen = (set?: boolean): boolean => {
  try {
    if (set) window.sessionStorage.setItem(SEEN_FLAG, '1');
    else return window.sessionStorage.getItem(SEEN_FLAG) === '1';
  } catch {
    /* blocked storage: the moment may repeat, nothing breaks */
  }
  return false;
};

/** Poster step 8: "Sign in again" could not sign out here, so the person stays, told why (the photo screen's words). */
const SIGN_OUT_FAILED = 'That did not work. Check your connection and press Sign in again.';
const bringIntoView = (el: HTMLElement | null) => el?.scrollIntoView?.({ block: 'center' });

const Progress = ({ total, position }: { total: number; position: number }) =>
  position >= total ? null : (
    <div data-testid="onboarding-progress" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={position + 1} className="mb-[12px] flex gap-[4px]">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} data-testid="onboarding-seg" data-filled={i <= position} className={`h-[6px] flex-1 rounded-full ${i <= position ? 'da-bar-fill' : 'bg-[var(--card2)]'}`} />
      ))}
    </div>
  );

/** /app/welcome with VITE_ENABLE_DANCER_ONBOARDING_V3: one question per screen (slice 2a: roles, styles, years). */
const OnboardingV3 = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  // Poster only: a bare "/" is the app Home, like no returnTo at all (its finished screen says "Go to my Home").
  const rawParam = params.get(RETURN_TO_PARAM);
  // Asked for (ASK_PARAM): exactly where they were going, the calendar included.
  const askedBy = params.get(ASK_PARAM);
  const rawReturnTo = flags.dancerSignupPoster && askedBy === null ? posterReturnTo(rawParam) : rawParam;
  const end = onboardingEnd(rawReturnTo);
  /** ?step=bio (Home's "Add"): only the bio + links screen, even on a complete profile. */
  const bioOnly = params.get('step') === 'bio';
  /** Sent here at sign-in (or by the reminder email): straight to the question, each with "Not now". */
  const resuming = resumeOnSignInActive() && params.get(RESUME_PARAM) === '1' && !bioOnly;
  const { data: profile, isPending, isError, isFetching, error: loadError, save, refetch } = useMyDancerEdit({ refetchOnMount: 'always', retry: false });
  const put = usePutMyDancerEdit();
  const { user } = useAuth();
  const requiredOnly = !bioOnly && !resuming && asksRequiredOnly(rawParam, user);
  /** Opened from a "Start" or "Finish" button, at sign-in, or by a member past sign-up: the missing basics, then every other question left. */
  const missingOnly = flags.dancerSignupPoster && !bioOnly && !requiredOnly && asksWhatIsMissing(askedBy, user?.created_at, rawParam);
  /** Only the screens of the missing basics, none of today's other sign-up steps. */
  const basicsOnly = requiredOnly || missingOnly;
  /** basicsOnly: the steps missing on arrival, kept so a saved one still counts as "before" the next. */
  const [requiredSteps, setRequiredSteps] = useState<readonly PosterStep[]>([]);
  const [step, setStep] = useState<PosterStep | null>(null);
  // flags.dancerSignupPoster: nine questions in one poster frame (needs this screen: VITE_ENABLE_DANCER_ONBOARDING_V3 picks it in OnboardingScreen). OFF = today's flow.
  const poster = flags.dancerSignupPoster;
  // Poster only: whose unsaved answers are kept per step (posterDraft). Flag OFF = null = storage never touched.
  const draftUser = poster ? user?.id ?? null : null;
  const [roles, setRoles] = useState<BuyerRole[]>([]);
  // Poster step 1: the stored intent is read once; the ticks wait for it. 'failed' = never write the intent back.
  const [intent, setIntent] = useState<'loading' | 'ok' | 'failed'>('loading');
  const [startTicks, setStartTicks] = useState<{ buyer: readonly BuyerRole[]; pending: readonly BuyerRole[] } | null>(null);
  const intentStarted = useRef(false);
  // Poster step 1: a kept roles draft wins; the late stored-intent read must not overwrite it.
  const rolesKept = useRef(false);
  const [styles, setStyles] = useState<string[]>([]);
  const [band, setBand] = useState<YearBandV3 | null>(null);
  // Years ladder (flags.yearsLadder): the state is the START YEAR, never a band.
  const [year, setYear] = useState<number | null>(null);
  const [partner, setPartner] = useState<PartnerDraftV3>({ answer: null, kinds: [], role: null, years: null, details: '' });
  const [bio, setBio] = useState('');
  const [link, setLink] = useState('');
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Poster: the shown error is a validation refusal (plain line, no WhatsApp help, no "Try again"), not a save failure.
  const [plainError, setPlainError] = useState(false);
  // Poster bio step: the link box was refused (client rule or the server's invalid_handle); editing either box clears it.
  const [badLink, setBadLink] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** The questions after onboarding's own are over, or could not be read. A Home bio top-up is not an ending. */
  const [askedMore, setAsked] = useState(bioOnly);
  const asked = askedMore || requiredOnly;
  /** Left with a must unanswered: on to where they were going, never the finished screen. */
  const askedOver = useCallback((finished: boolean) => {
    setAsked(true);
    if (!finished) setLeaving(true);
  }, []);
  /** Opened from "Start" or "Finish" and the questions could not be read: say so, never send them on without a word. */
  const [readFailed, setReadFailed] = useState(false);
  const onReadFailed = useCallback(() => setReadFailed(true), []);
  // Funnel counter: a finished setup (the last save or the bio skip) counts once per visit. An already-complete
  // profile (leaving set on arrival), the back button and a Home bio top-up (?step=bio) do not.
  const finishRecorded = useRef(false);
  const finishSetup = () => {
    if (!finishRecorded.current && !bioOnly) {
      finishRecorded.current = true;
      // Loaded on demand: a static import made it a chunk of its own in /app/*'s first load (bundle-budget).
      void import('@/lib/trackAuthStep').then((m) => m.trackAuthStep({ step: 'onboarding_end', outcome: 'ok' }), () => undefined);
    }
    setLeaving(true);
  };
  // Poster: the bio step ending the flow (saved or skipped) shows the finished screen first; its button runs finishSetup.
  const [done, setDone] = useState(false);
  // Poster: a reload or return mid-flow (in-flow mark set, not back from the photo screen) says "Welcome back" first (spec Back-again).
  const [backAgain, setBackAgain] = useState(false);
  // Poster finished screen: the Teacher/DJ landing once the organiser-seat read answers (null = still reading).
  const [seatLanding, setSeatLanding] = useState<string | null>(null);
  // Question counter (poster only, never the Home bio top-up): each step is shown once and answered once per visit.
  const [counted] = useState(() => new Set<string>());
  const countQuestion = useCallback(
    (question: PosterStep, outcome: 'shown' | 'ok' | 'skipped') => {
      const key = `${question}:${outcome === 'shown' ? 'shown' : 'answered'}`;
      if (!poster || bioOnly || counted.has(key)) return;
      counted.add(key);
      // Loaded on demand like finishSetup's call; never awaited, so it cannot hold up a save.
      void import('@/lib/trackAuthStep').then((m) => m.trackAuthStep({ step: `v3_${question}`, outcome })).catch(() => undefined);
    },
    [poster, bioOnly, counted],
  );
  // Poster step 8: the uploader's save. Not in run(): it swallows the error the uploader needs to keep the photo.
  const face = useFaceSend(profile, (here) => {
    if (basicsOnly) {
      flag('clear');
      if (here) {
        countQuestion('photo', 'ok');
        setLeaving(true);
      }
      return;
    }
    // Also when the person left during Saving: they come back to the bio, the one question left.
    flag('saved');
    if (!here) return;
    countQuestion('photo', 'ok');
    setStep((s) => (s === 'photo' ? 'bio' : s));
  });
  const endFlow = () => {
    if (basicsOnly) {
      flag('clear');
      setLeaving(true);
    } else if (poster && !bioOnly) {
      // A reload on the finished screen must not reopen the photo step.
      flag('clear');
      setDone(true);
    } else finishSetup();
  };
  /** ?step=peek: the locked real Home. B3 owns the trigger; the screen itself only shows while photo, years and styles are all missing. */
  const [peekDone, setPeekDone] = useState(false);
  /** v8 phase flow: 'in' (2s moment) then 'peek'; null = no moment. Decided once with the starting step. */
  const [phase, setPhase] = useState<'in' | 'peek' | null>(null);

  // Poster: read only when the profile says "No", which may be the default of a person never asked.
  const [partnerMark, setPartnerMark] = useState<PartnerMark | null>(null);
  const needsMark = poster && !bioOnly && !basicsOnly && profile?.looking_for_partner === false;
  useEffect(() => {
    if (!needsMark || partnerMark !== null) return;
    let live = true;
    void readPartnerMark().then((m) => {
      if (live) setPartnerMark(m);
    });
    return () => {
      live = false;
    };
  }, [needsMark, partnerMark]);
  const partnerBaseOf = (p: MyDancerEdit) =>
    !poster || (p.looking_for_partner === false && partnerMark === 'answered') ? partnerDraftFrom(p) : partnerPosterBase(p);

  const pre = profile && !poster ? PRE_STAGES.find((s) => s === firstRequiredStage(profile.strength.missing)) ?? null : null;

  // Decide the starting screen ONCE, from the first server shape with the sign-up questions answered.
  if (profile && !pre && step === null && !leaving && !done && !(needsMark && partnerMark === null)) {
    // Switch on: a finished profile (none of the six required items missing) is never asked the partner question.
    const finished = !poster && DANCER_RATE_ENABLED() && FINISHED_ITEMS.every((m) => !profile.strength.missing.includes(m));
    // P776: never answered and no photo yet (still signing up): the default "No" does not skip the question.
    const unasked = partnerMark === 'unanswered' && profile.avatar_url === null;
    const required = basicsOnly ? requiredLeft(profile) : [];
    if (basicsOnly) setRequiredSteps(required);
    const first: PosterStep | 'done' = basicsOnly ? required[0] ?? 'done' : bioOnly ? 'bio' : finished ? 'done' : poster ? posterResume(unasked ? { ...profile, looking_for_partner: null } : profile) : resumeStep(profile);
    // Poster, reload mid-flow: an unsaved bio draft under the in-flow mark resumes on the bio step, not photo or Done.
    const bioResume = poster && !bioOnly && !basicsOnly && (first === 'photo' || first === 'done') && inFlow('get', user?.id) && readPosterDraft(draftUser, 'bio', bioBase(profile)) !== null;
    const resumed: PosterStep | 'done' = bioResume ? 'bio' : first;
    // Back from the photo screen with a photo: stay on the photo step (the person pressed Continue next).
    const start: PosterStep | 'done' = resumed === 'done' && !basicsOnly && flag('get') ? (flag('isSaved') ? 'bio' : 'photo') : resumed;
    if (start !== 'done') {
      setStep(start);
      if (poster && !bioOnly && !basicsOnly && !resuming && !flag('get') && inFlow('get', user?.id)) setBackAgain(true);
      if (!poster && !basicsOnly && DANCER_ONBOARDING_V3_ENABLED && !params.get('step') && !seen() && profile.avatar_url === null && profile.dance_started_year === null && profile.favorite_styles.length === 0) setPhase('in');
      const partnerBase = partnerBaseOf(profile);
      setPartner(readPosterDraft(draftUser, 'partner', partnerBase) ?? partnerBase);
      // Poster: saved buyer roles plus the stored intent (read in an effect); the sign-up's pending roles only when both are empty.
      if (poster) {
        const keptRoles = readPosterDraft(draftUser, 'roles', profile.buyer_roles);
        if (keptRoles) {
          rolesKept.current = true;
          setRoles(keptRoles);
        }
        setStartTicks({ buyer: profile.buyer_roles, pending: pendingSignupRoles((user as { user_metadata?: Record<string, unknown> } | null)?.user_metadata?.[ROLE_INTENT_META_KEY]) });
      } else {
        setRoles(profile.buyer_roles.length > 0 ? profile.buyer_roles : ['dancer']);
      }
      // Poster: a kept draft wins over the saved value (first visit, reload, return from another screen).
      setStyles(readPosterDraft(draftUser, 'styles', profile.favorite_styles) ?? profile.favorite_styles);
      setBand(bandForYearV3(profile.dance_started_year));
      setYear(readPosterDraft(draftUser, 'years', profile.dance_started_year) ?? validStartYear(profile.dance_started_year));
      const keptBio = readPosterDraft(draftUser, 'bio', bioBase(profile));
      setBio(keptBio ? keptBio.bio : profile.bio ?? '');
      setLink(keptBio ? keptBio.link : linkPrefill(profile));
    } else if (poster && !bioOnly && !basicsOnly && inFlow('get', user?.id)) {
      // Reload or return (even a new tab) before leaving the questions, nothing left to ask: the finished
      // screen again, with its Teacher/DJ landing, not an instant leave to the default.
      setDone(true);
    } else {
      setLeaving(true);
    }
  }
  const userId = user?.id;
  useEffect(() => {
    if (poster && !bioOnly && !basicsOnly && step !== null) inFlow('set', userId);
  }, [poster, bioOnly, basicsOnly, step, userId]);
  useEffect(() => {
    if (phase === 'in') seen(true);
  }, [phase]);
  useEffect(() => {
    const start = startTicks;
    if (!poster || !start || intentStarted.current) return;
    intentStarted.current = true;
    void readStoredIntent().then((stored) => {
      const merged = BUYER_ROLES.filter((r) => start.buyer.includes(r) || (stored ?? []).includes(r));
      const ticks = merged.length > 0 ? merged : start.pending;
      if (!rolesKept.current) setRoles(ticks.length > 0 ? [...ticks] : ['dancer']);
      setIntent(stored === null ? 'failed' : 'ok');
    });
  }, [poster, startTicks]);
  const savedRoles = profile?.buyer_roles ?? null;
  // Only a Teacher/DJ heading to a default destination needs the seat read; everyone else keeps `end`.
  // P488: Organiser ticked (alone or with Teacher/DJ) and a default destination: organiser setup first, the
  // same `todays` /auth/callback gives an organiser sign-up, which signupIntentLanding keeps (no seat read).
  const organiserFirst = poster && done && !!savedRoles?.includes('organiser') && isDefaultEnd(end, rawReturnTo);
  const organiserSetup = landingPathAfterAuth({ organiserSelfServe: flags.organiserSelfServe, organiserP3: flags.organiserP3, role: 'organiser', isSignup: true });
  const readsSeat = poster && done && !organiserFirst && !!savedRoles && choseTeacherOrDj(savedRoles) && isDefaultEnd(end, rawReturnTo);
  // Poster finished screen: where its button goes (null = still deciding).
  const landing = !poster || !done ? null : organiserFirst ? organiserSetup : readsSeat ? seatLanding : end;
  useEffect(() => {
    if (!readsSeat || !savedRoles || seatLanding !== null) return;
    let live = true;
    void readHoldsSeat().then((seat) => {
      if (live) setSeatLanding(signupIntentLanding({ roles: savedRoles, holdsOrganiserSeat: seat, todays: end }));
    });
    return () => {
      live = false;
    };
  }, [readsSeat, seatLanding, savedRoles, end]);
  useEffect(() => {
    if (!leaving) return;
    flag('clear');
    if (!asked) return;
    if (poster) inFlow('clear', userId);
    dropPhoneBack(() => leaveFor(qc, navigate, landing ?? end));
  }, [leaving, asked, qc, navigate, end, landing, poster, userId]);
  // Question 8 with no photo yet counts as reached (coming back to it with a photo does not).
  const askingPhoto = step === 'photo' && Boolean(profile) && !profile?.avatar_url;
  useEffect(() => {
    if (askingPhoto) countPhoto('photo_reached', 'ok');
  }, [askingPhoto]);

  // The poster question actually on screen: not loading, "Welcome back" or an ending.
  const onScreen = profile && !done && !leaving && !backAgain && !(step === 'roles' && intent === 'loading') ? step : null;
  useEffect(() => {
    if (onScreen) countQuestion(onScreen, 'shown');
  }, [onScreen, countQuestion]);

  // The unsaved answers stay kept on this phone (posterDraft); nothing is sent.
  const notNow = () => {
    flag('clear');
    inFlow('clear', userId);
    dropPhoneBack(() => leaveFor(qc, navigate, resumeNotNow(rawReturnTo)));
  };

  // P776: the phone's Back button, one question back; on the first question it stays where it is.
  usePhoneBack(poster && !bioOnly && !done && !leaving && step !== null, () => {
    const steps = basicsOnly ? requiredSteps : POSTER_STEPS;
    const before = step ? steps[steps.indexOf(step) - 1] : undefined;
    if (busy || face.working || backAgain) return;
    // Back on the first question goes back to the page that sent them.
    if (!before && requiredOnly) dropPhoneBack(() => leaveFor(qc, navigate, end));
    if (!before && missingOnly) notNow();
    if (!before) return;
    setError(null);
    setBadLink(false);
    if (before === 'photo' && flag('isSaved')) flag('set');
    setStep(before);
  });

  if (readFailed && !asked) {
    return (
      <section data-testid="onboarding-questions-error" className={`${WRAP} mx-auto max-w-[520px]`}>
        <PosterFrame onBack={() => askedOver(false)}>
          <p className="poster-signup-err" role="alert">{toDancerError(null).message}</p>
          <div className="poster-signup-foot">
            <button
              type="button"
              className="poster-signup-go"
              data-testid="onboarding-questions-retry"
              onClick={() => {
                qc.removeQueries({ queryKey: ['profile-finish-more'] });
                setReadFailed(false);
              }}
            >
              Try again
            </button>
          </div>
        </PosterFrame>
      </section>
    );
  }
  // Every ending: before the poster finished screen, or before leaving where there is none.
  if (!asked && (leaving || (poster && done))) return <BeforeLeaving onOver={askedOver} target={organiserFirst ? organiserSetup : end} before={missingOnly ? requiredSteps.length : 0} everyExtra={missingOnly || resuming} onFailed={missingOnly && !resuming && askedBy === '1' ? onReadFailed : undefined} loading={poster ? <PosterLoading /> : undefined} />;
  if (leaving) return null;

  // failedRefreshKeepsForm (P741 B62): only with no data held; a failed refresh keeps the form and its typed text.
  if (isError && !profile) {
    const failure = toDancerError(loadError);
    const noProfile = failure.code === 'no_profile';
    const needsUs = failure.code === 'profile_mismatch';
    return (
      <Card variant="padded" role="alert" testId="onboarding-load-error" className="grid gap-[8px]">
        {noProfile ? <SetupPromptCard /> : <p className={`${WRAP} m-0`}>{failure.message}</p>}
        {noProfile ? null : needsUs ? (
          <a href={dancerMessageUsUrl(PROFILE_HELP_MESSAGE)} target="_blank" rel="noopener noreferrer" className={LINK_PRIMARY}>
            Message us on WhatsApp
          </a>
        ) : (
          <PrimaryButton testId="onboarding-retry" disabled={isFetching} onClick={() => void refetch()}>
            Try again
          </PrimaryButton>
        )}
        <Link to="/" className={LINK_GHOST}>
          Back to the calendar
        </Link>
      </Card>
    );
  }
  // Before the loading check: a reload or return straight to the finished screen has no step.
  if (poster && done && profile) {
    // The seat read is capped at ROLE_INTENT_TIMEOUT_MS; the button never names a place it does not go.
    if (landing === null) return <PosterLoading />;
    return (
      <section data-testid="onboarding-done" className={`${WRAP} mx-auto max-w-[520px]`}>
        <PosterFrame>
          <PosterDone end={landing} city={profile.city_name} onDone={finishSetup} />
        </PosterFrame>
      </section>
    );
  }
  if (isPending || !profile || (!pre && step === null)) {
    if (poster) return <PosterLoading />;
    return (
      <Card variant="padded" aria-busy="true" aria-label="Loading" testId="onboarding-skeleton" className="min-h-[240px]">
        <div className="h-[14px] w-[40%] rounded-[8px] bg-[var(--card2)]" />
        <div className="mt-[16px] h-[30px] w-[70%] rounded-[8px] bg-[var(--card2)]" />
        <div className="mt-[16px] h-[48px] rounded-[12px] bg-[var(--card2)]" />
      </Card>
    );
  }


  // Ticks still loading: no Continue to press (the read is capped at ROLE_INTENT_TIMEOUT_MS).
  if (poster && step === 'roles' && intent === 'loading') return <PosterLoading />;
  if (poster && backAgain && step) {
    return (
      <section data-testid="onboarding-back-again" className={`${WRAP} mx-auto max-w-[520px]`}>
        <PosterFrame>
          <PosterBackAgain n={POSTER_STEPS.indexOf(step) + 1} onGo={() => setBackAgain(false)} />
        </PosterFrame>
      </section>
    );
  }

  if (phase === 'in' && !pre) return <YoureIn firstName={(profile.first_name ?? profile.display_name ?? '').trim() || 'there'} onDone={() => setPhase('peek')} />;

  if (!poster && !peekDone && !pre && (params.get('step') === 'peek' || phase === 'peek') && profile.avatar_url === null && profile.dance_started_year === null && profile.favorite_styles.length === 0) {
    return (
      <LockedHome
        profile={profile}
        onFinish={() => {
          setStep('roles');
          setPeekDone(true);
        }}
      />
    );
  }

  /** kept: the poster step whose draft a successful save clears (a failed save keeps it). */
  const run = async (work: () => Promise<MyDancerEdit>, from: StepV3 | null, to: PosterStep | 'end' | null, filled = { bio: false, link: false }, kept: PosterStep | null = from) => {
    setBusy(true);
    setError(null);
    setPlainError(false);
    setBadLink(false);
    try {
      await work();
      if (kept) countQuestion(kept, 'ok');
      if (kept && kept !== 'photo') clearPosterDraft(draftUser, kept);
      // flags.dancerSignupPoster: no confetti on any step.
      if (from && !poster && celebratesOnLeave(from, filled)) {
        if (DANCER_ONBOARDING_V3_ENABLED) setTimeout(() => boom(false), CONFETTI_DELAY_MS);
        else daConfetti();
      }
      if (to === 'end') endFlow();
      else if (to) setStep(to);
    } catch (err) {
      const failure = toDancerError(err);
      setError(failure.message);
      setPlainError(VALIDATION_CODES.has(failure.code));
      if (poster && from === 'bio' && (failure.code === 'invalid_handle' || failure.code === 'invalid_instagram' || (failure.code === 'invalid_url' && failure.field === 'website_url'))) setBadLink(true);
    } finally {
      setBusy(false);
    }
  };

  const list: readonly PosterStep[] = basicsOnly ? requiredSteps : poster ? POSTER_STEPS : stepsFor(roles);
  const position = step ? Math.max(0, list.indexOf(step)) : 0;
  const prev = step && position > 0 && !bioOnly ? list[position - 1] : null;
  const nextAfter = (s: PosterStep): PosterStep | 'end' => {
    let i = list.indexOf(s) + 1;
    // P776: answered "No" is not asked again.
    if (list[i] === 'partner' && partnerMark === 'answered' && profile.looking_for_partner === false) i += 1;
    return list[i] ?? 'end';
  };
  /**
   * After the ticks are saved. Teacher ticked: the one teacher journey (its questions cover these), teacher questions first.
   * Organiser too, or on the way to a page of their own: that comes first, the teacher questions wait for the next visit.
   * null from the door = the questions here, as today.
   */
  const rolesThen = async (save: () => Promise<MyDancerEdit>) => {
    const teaches = poster && !requiredOnly && journeyOn() && !!userId && roles.includes('teacher');
    if (!teaches) return run(save, 'roles', nextAfter('roles'));
    const now = !roles.includes('organiser') && isDefaultEnd(end, rawReturnTo);
    let teachHref: string | null = null;
    let saved = false;
    await run(async () => {
      const next = await save();
      if (now) teachHref = await openJourney({ uid: userId, way: 'add', back: '/app/welcome' });
      saved = true;
      return next;
    }, 'roles', null);
    if (!saved) return;
    markPending(userId);
    const href = teachHref;
    if (href) return dropPhoneBack(() => leaveFor(qc, navigate, href));
    markVisit(userId);
    const to = nextAfter('roles');
    if (to === 'end') endFlow();
    else setStep(to);
  };
  const toggleRole = (r: BuyerRole) => {
    const next = roles.includes(r) ? roles.filter((x) => x !== r) : [...roles, r];
    setRoles(next);
    writePosterDraft(draftUser, 'roles', next, profile.buyer_roles);
  };
  const toggleStyle = (s: string) => {
    const next = styles.includes(s) ? styles.filter((x) => x !== s) : [...styles, s];
    setStyles(next);
    writePosterDraft(draftUser, 'styles', next, profile.favorite_styles);
  };
  const keepPartner = (d: PartnerDraftV3) => {
    setPartner(d);
    writePosterDraft(draftUser, 'partner', d, partnerBaseOf(profile));
  };
  const card = { busy, error, plain: plainError };
  // Poster step 1 (C13): the callback marked "no dancer match" and Teacher or DJ is ticked now.
  const listedBox = poster && step === 'roles' && choseTeacherOrDj(roles) && listedMark(user?.id);
  // v8 Neon Night look for roles, styles, years only: same state and handlers, different shell and rows.
  const neonStep = !poster && DANCER_ONBOARDING_V3_ENABLED && (step === 'roles' || step === 'styles' || step === 'years' || step === 'partner' || step === 'photo' || step === 'bio');
  const Roles = poster ? PosterRoles : neonStep ? RolesNeon : RolesCardV3;
  const Styles = neonStep ? StylesNeon : StylesCardV3;
  const Years = neonStep ? YearsNeon : YearsCardV3;
  const Photo = neonStep ? PhotoNeon : PhotoCardV3;
  const goBack = () => {
    setError(null);
    setBadLink(false);
    setSheet(false);
    // Back on step 8 after a save there: a reload stays on step 8.
    if (prev === 'photo' && flag('isSaved')) flag('set');
    if (prev) setStep(prev);
  };
  const shell = (kids: ReactNode) =>
    poster ? (
      <PosterFrame n={bioOnly || basicsOnly ? undefined : position + 1} onBack={bioOnly ? () => setLeaving(true) : prev && !face.working ? goBack : missingOnly && !resuming && !face.working ? () => { if (!busy) notNow(); } : undefined} onNotNow={(resuming || requiredOnly) && !face.working ? notNow : undefined}>
        {kids}
      </PosterFrame>
    ) : neonStep ? (
      <NeonFrame
        pos={position}
        total={list.length}
        top={step === 'years' ? 215 : step === 'photo' || step === 'bio' ? 130 : 300}
        bottom={step === 'years' && flags.yearsLadder ? 100 : undefined}
        onBack={
          prev
            ? () => {
                setError(null);
                setStep(prev);
              }
            : undefined
        }
      >
        {kids}
      </NeonFrame>
    ) : (
      <Card variant="padded" className="p-[12px]">
        {kids}
      </Card>
    );
  const clearBadLink = () => {
    if (!badLink) return;
    setBadLink(false);
    setError(null);
    setPlainError(false);
  };
  const pickPhoto = () => {
    flag('set');
    navigate(resuming ? `/app/me/photo?return=${encodeURIComponent(resumeHref(rawReturnTo))}` : photoHandoff(params.get(RETURN_TO_PARAM)));
  };
  const saveDelta = (delta: DancerDelta) => save(diffDelta(profile, delta), profile);
  /** The answer itself always goes: a stored false is also the default of a person never asked, so "No" would look unchanged. */
  const savePartner = async () => {
    // P777: the poster asks yes or no only, so partner details already stored are left alone.
    const delta = poster ? { looking_for_partner: partner.answer === 'yes' } : partnerDelta(partner);
    const next = await save({ ...diffDelta(profile, delta), looking_for_partner: delta.looking_for_partner }, profile);
    setPartnerMark('answered');
    return next;
  };
  const bioProps = {
    ...card,
    bio,
    link,
    onBio: setBio,
    onLink: setLink,
    onSkip: () => {
      // Skipped here is skipped: the questions after this do not ask for the bio again.
      rememberSkipped(user?.id, 'bio');
      countQuestion('bio', 'skipped');
      endFlow();
    },
    onContinue: () => {
      const r = bioLinkResult(profile, bio, link);
      // Poster: an error that goes away with the link box left out is the link's (bio errors win, as today).
      if (r.error && poster && bioLinkResult(profile, bio, '').error === null) setBadLink(true);
      if (r.error) {
        setPlainError(true);
        return setError(r.error);
      }
      // Finish on an empty screen saves nothing: that is a skip, not an answer.
      if (!bio.trim() && !link.trim() && Object.keys(r.delta).length === 0) countQuestion('bio', 'skipped');
      // Finish with no bio typed is a skip: the questions after this do not ask for it again. Only once the save is in.
      const save = () => (Object.keys(r.delta).length === 0 ? Promise.resolve(profile) : saveDelta(r.delta));
      void run(() => save().then((saved) => {
        if (!bio.trim()) rememberSkipped(user?.id, 'bio');
        return saved;
      }), 'bio', 'end', r.filled);
    },
  };
  const preProps = { profile, busy, error, tag: null, onSubmit: (d: DancerDelta) => void run(() => saveDelta(d), null, null) };
  /** Poster flow: the same card and the same save, then the next step in order (no server-shape hop). */
  const posterProps = (s: PosterStep) => ({ ...preProps, plain: plainError, draftUser, onSubmit: (d: DancerDelta) => void run(() => saveDelta(d), null, nextAfter(s), undefined, s) });

  return (
    // Capture: who picked the photo and the picked counts (step 8). Not its ref: the step scrolls a failed save itself.
    <section onChangeCapture={face.section.onChangeCapture} data-testid={pre ? `onboarding-${pre}` : `onboarding-${step}`} className={`${WRAP} mx-auto max-w-[520px]`}>
      {pre && DANCER_ONBOARDING_V3_ENABLED ? (
        <NeonFrame pos={PRE_STAGES.indexOf(pre)} total={PRE_STAGES.length} top={pre === 'city' ? 215 : 300}>
          {pre === 'name' ? <NameNeon {...preProps} /> : null}
          {pre === 'city' ? <CityNeon {...preProps} /> : null}
          {pre === 'role' ? <RoleNeon {...preProps} /> : null}
        </NeonFrame>
      ) : pre ? (
        <Card variant="padded" className="p-[12px]">
          {/* The save refreshes the cache; the next pre-stage (or the first v3 step) follows from the server shape. */}
          {pre === 'name' ? <NameCard {...preProps} /> : null}
          {pre === 'city' ? <CityCard {...preProps} /> : null}
          {pre === 'role' ? <RoleCard {...preProps} /> : null}
        </Card>
      ) : (
        <>
          {bioOnly || neonStep || poster ? null : <Progress total={list.length} position={position} />}
          {bioOnly && !poster ? (
            <button
              type="button"
              data-testid="onboarding-back"
              onClick={() => setLeaving(true)}
              className="mb-[8px] inline-flex min-h-[44px] cursor-pointer items-center gap-[2px] bg-transparent p-0 text-[15px] font-semibold text-[var(--mut)]"
            >
              <ChevronLeft size={18} aria-hidden /> Back
            </button>
          ) : null}
          {prev && !neonStep && !poster ? (
            <button
              type="button"
              data-testid="onboarding-back"
              onClick={() => {
                setError(null);
                setStep(prev);
              }}
              className="mb-[8px] inline-flex min-h-[44px] cursor-pointer items-center gap-[2px] bg-transparent p-0 text-[15px] font-semibold text-[var(--mut)]"
            >
              <ChevronLeft size={18} aria-hidden /> Back
            </button>
          ) : null}
          {shell(<>
            {step === 'name' ? poster ? <PosterName {...posterProps('name')} /> : <NameCard {...posterProps('name')} /> : null}
            {step === 'city' ? poster ? <PosterCity {...posterProps('city')} notes={<>
              {flags.teacherDancer ? null : <p className="poster-signup-q">Town not in the list? Pick the nearest city for now. You can change it later.</p>}
              {profile.avatar_url === null ? <p className="poster-signup-q">Next: a few questions and a photo of your face. Everyone can see your name, city and photo.</p> : null}
            </>} /> : <CityCard {...posterProps('city')} /> : null}
            {step === 'lead' ? poster ? <PosterLead {...posterProps('lead')} /> : <RoleCard {...posterProps('lead')} /> : null}
            {step === 'roles' ? (
              <Roles
                {...card}
                picked={roles}
                onToggle={toggleRole}
                onContinue={() =>
                  void rolesThen(
                    async () => {
                      const next = await saveMyBuyerRoles(roles, profile);
                      if (next !== profile) put(next);
                      if (poster && intent === 'ok' && (await recordRoleIntent(roles))) {
                        try {
                          window.localStorage.removeItem(PENDING_ROLE_INTENT_KEY);
                        } catch {
                          /* blocked storage: harmless */
                        }
                      }
                      return next;
                    },
                  )
                }
              />
            ) : null}
            {listedBox ? (
              <div className="poster-signup-listed" data-testid="poster-already-listed">
                <p>{ALREADY_LISTED_TITLE}</p>
                <a href={ALREADY_LISTED_URL} target="_blank" rel="noopener noreferrer" data-testid="poster-already-listed-link">
                  {ALREADY_LISTED_LINK_LABEL}
                </a>
              </div>
            ) : null}
            {step === 'styles' && poster ? (
              <PosterStyles {...card} picked={styles} onToggle={toggleStyle} onContinue={() => void run(() => saveDelta({ favorite_styles: styles }), 'styles', nextAfter('styles'))} />
            ) : null}
            {step === 'years' && poster ? (
              <PosterYears
                {...card}
                year={year}
                onPick={(y) => {
                  setYear(y);
                  writePosterDraft(draftUser, 'years', y, profile.dance_started_year);
                }}
                // The stored start year (as the ladder): an untouched or unchanged answer sends nothing.
                onContinue={() => void run(() => (year === null || year === profile.dance_started_year ? Promise.resolve(profile) : saveDelta({ dance_started_year: year })), 'years', nextAfter('years'))}
              />
            ) : null}
            {step === 'partner' && poster ? (
              <PosterPartner
                {...card}
                answer={partner.answer}
                onAnswer={(a) => keepPartner({ ...partner, answer: a })}
                onContinue={() => void run(savePartner, 'partner', nextAfter('partner'))}
              />
            ) : null}
            {step === 'styles' && !poster ? (
              <Styles {...card} picked={styles} onToggle={toggleStyle} onContinue={() => void run(() => saveDelta({ favorite_styles: styles }), 'styles', nextAfter('styles'))} />
            ) : null}
            {step === 'years' && !poster ? (
              <Years
                {...card}
                band={band}
                onPick={setBand}
                year={year}
                onPickYear={setYear}
                onContinue={() =>
                  // The saved band re-sent would replace a real year with the band's: an untouched answer sends nothing.
                  void run(() => (flags.yearsLadder
                    ? (year === null || year === profile.dance_started_year ? Promise.resolve(profile) : saveDelta({ dance_started_year: year }))
                    : band === bandForYearV3(profile.dance_started_year) ? Promise.resolve(profile) : saveDelta({ dance_started_year: yearForBandV3(band as YearBandV3) })), 'years', nextAfter('years'))
                }
              />
            ) : null}
            {step === 'partner' && neonStep ? (
              <NeonPartner
                {...card}
                draft={partner}
                sheet={sheet}
                onAnswer={(a) => {
                  setPartner((d) => ({ ...d, answer: a }));
                  setSheet(a === 'yes');
                }}
                onChange={setPartner}
                onOpenSheet={() => setSheet(true)}
                onSave={() => {
                  setSheet(false);
                  void run(savePartner, 'partner', nextAfter('partner'));
                }}
                onContinue={() => void run(savePartner, 'partner', nextAfter('partner'))}
              />
            ) : null}
            {step === 'partner' && !neonStep && !poster ? (
              <PartnerCardV3
                {...card}
                draft={partner}
                onAnswer={(a) => {
                  setPartner((d) => ({ ...d, answer: a }));
                  setSheet(a === 'yes');
                }}
                onContinue={() => void run(savePartner, 'partner', nextAfter('partner'))}
              />
            ) : null}
            {step === 'photo' && poster ? (
              <>
                {face.signOutFailed && face.stage === 'preview' ? <p ref={bringIntoView} className="poster-signup-err" role="alert" data-testid="photo-sign-out-failed">{SIGN_OUT_FAILED}</p> : null}
                <PosterPhoto
                  {...card}
                  photoUrl={profile.avatar_url}
                  send={(photo) => {
                    // Marked before it starts: the save can land with its answer lost (reload, over the time limit).
                    flag('set');
                    return face.send(photo);
                  }}
                  onSignIn={() => void face.signInAgain()}
                  onStage={face.setStage}
                  onContinue={() => {
                    if (flag('get')) flag('saved');
                    void run(() => Promise.resolve(profile), 'photo', nextAfter('photo'));
                  }}
                />
              </>
            ) : null}
            {step === 'photo' && !poster ? (
              <Photo
                {...card}
                photoUrl={profile.avatar_url}
                onPickPhoto={pickPhoto}
                onContinue={() => void run(() => Promise.resolve(profile), 'photo', nextAfter('photo'))}
              />
            ) : null}
            {step === 'bio' && poster ? (
              <PosterBio
                {...bioProps}
                badLink={badLink}
                onBio={(v) => {
                  setBio(v);
                  writePosterDraft(draftUser, 'bio', { bio: v, link }, bioBase(profile));
                  clearBadLink();
                }}
                onLink={(v) => {
                  setLink(v);
                  writePosterDraft(draftUser, 'bio', { bio, link: v }, bioBase(profile));
                  clearBadLink();
                }}
              />
            ) : null}
            {step === 'bio' && !poster ? (
              neonStep ? (
                <BioNeon {...bioProps} bioOnly={bioOnly} />
              ) : (
                <BioLinksCardV3 {...bioProps} />
              )
            ) : null}
          </>)}
          {step === 'partner' && sheet && !neonStep && !poster ? <PartnerSheetV3 draft={partner} onChange={setPartner} onClose={() => setSheet(false)} /> : null}
        </>
      )}
    </section>
  );
};

export default OnboardingV3;
