import { useEffect, useState, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { rpcLoose } from "@/integrations/supabase/rpcLoose";
import { fetchMyPersonaId } from "@/lib/myPersona";
import { claimOrganisersAtSignIn, stashClaimNotice, type ClaimedOrganiser } from "@/lib/claimMyOrganisers";
import { claimLandingPath, claimToastProps, shouldToastClaim } from "@/lib/claimSignInLanding";
import { toast } from "@/hooks/use-toast";
import { ORG_PATHS } from "@/modules/organiser/shell/paths";
import { claimAtSignIn, shouldArmFinishHop } from "@/lib/claimMyDancerProfile";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { saveMyDancerProfile } from "@/lib/saveMyDancerProfile";
import { resolveCanonicalCity } from "@/lib/city-canonical";
import { AUTH_PENDING_RETURN_TO_KEY, eventReturnBridgeHref, eventSignupQuestionsActive, leaveForEvent, sanitizeEventReturnUrl, sanitizeReturnTo } from "@/lib/authRouting";
import { readAuthLinkError } from "@/lib/authCallbackError";
import { refusedOtherBrowserLink } from "@/lib/askedLink";
import { signInDeletionTarget } from "@/lib/accountDeletion";
import { hasDancerProfileBasics, inferOnboardingStatusFromDancer } from "@/lib/onboardingStatus";
import GlobalLayout from "@/components/layout/GlobalLayout";
import { flags } from "@/lib/featureFlags";
import { TICKETS_CALLBACK_MODE } from "@/hooks/useCheckoutReturn";
import { fetchProfileCompletion } from "@/hooks/useProfileCompletion";
import { appWelcomeHref, resumeOnSignInActive } from "@/lib/accountRouting";
import { PHOTO_ASK_MARK, askAtSignIn, askSkips, isSetupTask, readResume, resumeLanding, resumeSkips, takeQuestions, takeResume, type ResumeKind } from "@/lib/resumeOnSignIn";
import { PHOTO_ASK_PREFIX, photoAskLanding, readPhotoAsk, type PhotoAskRead } from "@/lib/signinPhotoAsk";
import { moreLeft } from "@/modules/setup-profile/useMoreQuestions";
import { journeyDue } from "@/modules/teacher-way-in/journeyDoor";
import { trackAuthStep, type AuthFunnelOutcome } from "@/lib/trackAuthStep";
import { acceptTerms } from "@/lib/termsConsent";
import {
  ALREADY_LISTED_BODY,
  ALREADY_LISTED_LINK_LABEL,
  ALREADY_LISTED_TITLE,
  ALREADY_LISTED_URL,
  PENDING_ROLE_INTENT_KEY,
  ROLE_INTENT_META_KEY,
  SET_MY_ROLE_INTENT_RPC,
  armPostLoginPrompt,
  choseTeacherOrDj,
  clearPostLoginPrompt,
  holdsSeatFromOrganiserHome,
  isDanceRoleValue,
  isFirstSignIn,
  headsForOrganiserDoor,
  isTaskReturnTo,
  landingPathAfterAuth,
  newOrganiserLanding,
  SIGNED_IN_LANDING_PATH,
  normalizeLandingRole,
  parseRoleIntentResult,
  readSignupRoles,
  shouldHonorReturnTo,
  isTeacherClaimReturnTo,
  showsAlreadyListedStep,
  signupIntentLanding,
  type SignupRole,
} from "@/lib/auth-otp-routing";
import { CLAIM_ANYONE_ENABLED } from "@/modules/teacher-claim/claimAnyoneFlag";

const VALID_ROLES: Record<string, string> = {
  organiser: "/",
  videographer: "/",
};

/** B43: once signed in, the person leaves this page within this long, whatever any read below does. */
const ROUTING_DEADLINE_MS = 15_000;
/** The move to the main account has its own limits (lib/accountSwap, about 40 s in all); this is the backstop. */
const SWAP_DEADLINE_MS = 45_000;

/** Neither sign-up read below holds a sign-in longer than this. */
const SIGNUP_READ_TIMEOUT_MS = 4000;

/** The read of the questions after the four basics: slower than this and the person goes where they were going. */
const ASK_READ_TIMEOUT_MS = 6000;

const withTimeout = async <T,>(work: PromiseLike<T>, ms = SIGNUP_READ_TIMEOUT_MS): Promise<T | "timeout"> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<"timeout">((resolve) => {
        timer = setTimeout(() => resolve("timeout"), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

// The sign-up's "What do you do?" answer, recorded ONCE. Never throws and never holds the
// sign-up: while set_my_role_intent_v1 is not on the database (or on any failure) the
// account still lands. Logs no roles and no account detail.
const recordRoleIntent = async (roles: SignupRole[]) => {
  try {
    const result = await withTimeout(rpcLoose(SET_MY_ROLE_INTENT_RPC, { p_roles: roles }));
    if (result === "timeout" || result.error || !parseRoleIntentResult(result.data)) {
      console.debug("[set_my_role_intent] not recorded");
    }
  } catch {
    console.debug("[set_my_role_intent] not recorded");
  }
};

// Does this account hold an owner/manager seat (C12)? null when it cannot be told.
const readHoldsOrganiserSeat = async (): Promise<boolean | null> => {
  try {
    const result = await withTimeout(supabase.rpc("organiser_home_v1"));
    if (result === "timeout" || result.error) return null;
    return holdsSeatFromOrganiserHome(result.data);
  } catch {
    return null;
  }
};

const AuthCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const resolved = useRef(false);
  // Funnel counter: callback and landing each record at most once per page load (a ref survives the
  // StrictMode double effect). Fire-and-forget; carries no e-mail or id.
  const funnelDone = useRef<{ callback: boolean; landing: boolean }>({ callback: false, landing: false });
  const recordCallback = (outcome: AuthFunnelOutcome) => {
    if (funnelDone.current.callback) return;
    funnelDone.current.callback = true;
    trackAuthStep({ step: "callback", outcome });
  };
  const recordLanding = () => {
    if (funnelDone.current.landing) return;
    funnelDone.current.landing = true;
    trackAuthStep({ step: "landing", outcome: "ok" });
  };

  const safeReturnTo = sanitizeReturnTo(searchParams.get("returnTo"));
  // signinHint PR3: a sign-in started on an event subdomain carries that event's full URL.
  // Only sanitizeEventReturnUrl's exact-host check lets it through, and it only ever leaves
  // by window.location.assign (leaveForEvent), never navigate. Flag off: null.
  // A ticket buyer's emailed link (B46) comes back to an event's own address whatever that switch says.
  const callbackMode = searchParams.get("mode");
  const toTickets = callbackMode === TICKETS_CALLBACK_MODE;
  const eventReturn = (flags.signinHint || toTickets) && !safeReturnTo ? sanitizeEventReturnUrl(searchParams.get("returnTo")) : null;
  const { hash, search } = useLocation();
  // B42: the server already refused this link (used or run out).
  const linkError = readAuthLinkError({ hash, search });

  // Signed in, but the profile could not be filled in. This used to go to
  // /onboarding?authFallback=<reason>, and /onboarding was retired on
  // 2026-09-12 -- so a successful sign-in ended on "Page not found". The reason
  // was only ever read by that page. Carry on to where they were heading
  // (returnTo, then a stashed one), else home.
  const claimedRef = useRef<ClaimedOrganiser[]>([]);
  const claimNoticeShown = useRef(false);
  // signinHint N1 / P517: the consent save in flight; a leave for the event page waits for it.
  const termsSaveRef = useRef<Promise<boolean> | null>(null);
  // The first landing wins: a read that answers after the deadline never moves the person again.
  const landed = useRef(false);
  const deadline = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(deadline.current), []);
  // What the sign-up chose and whether it holds an organiser seat, kept for the fallback landing.
  const signupRolesRef = useRef<SignupRole[] | null>(null);
  const holdsSeatRef = useRef<boolean | null>(null);
  // C13: armed by a Teacher/DJ sign-up the dancer claim found no person for. The first landing
  // then shows "Already listed?" instead, and its Continue lands where that landing was going.
  const alreadyListedPending = useRef(false);
  const [alreadyListedTo, setAlreadyListedTo] = useState<string | null>(null);
  // flags.dancerSignupPoster: the account's first sign-in with an unfinished profile. Every landing then
  // goes through the questions (/app/welcome) carrying the destination today's rules chose.
  const posterWelcome = useRef(false);
  // flags.resumeOnSignIn: a later sign-in with an unfinished profile. Every landing then goes to what is left to ask.
  // 'more' (flags.dancerSignupPoster, first sign-in included): the four basics are done, other questions are left.
  const resume = useRef<ResumeKind | null>(null);
  // flags.signinPhotoAsk: a photo to add, or to take again, before the landing today's rules chose.
  const photoAsk = useRef<(PhotoAskRead & { take: () => boolean }) | null>(null);
  // P506: an organiser keeps today's event landing.
  const organiserAccount = useRef(false);

  // Pages claimed at this sign-in: kept for organiser Home, which draws the notice in its own
  // flow with a 44 px Close until it is closed ("Tell us" is the only way to undo a claim that
  // skipped the confirm screen). Returns where to land when there is no return path: /account/o
  // after a claim, else null.
  const claimLanding = (): string | null => claimLandingPath(claimedRef.current, claimNoticeShown.current);

  // Every signed-in landing goes through here. On Home the notice is Home's own line, so no toast
  // covers its rows (review finding 7). Anywhere else (a return path wins, D37) a SHORT toast says
  // it on that page too; never Infinity, because the shared toast sits mid-screen.
  const land = (target: string, continued = false) => {
    if (landed.current && !continued) return;
    landed.current = true;
    // Every completed sign-in ends here: a stored return path left behind (a URL returnTo won) would
    // send a later plain sign-in to the old page.
    localStorage.removeItem(AUTH_PENDING_RETURN_TO_KEY);
    // An event return leaves this origin (leaveForEvent) and cannot ride a same-site query: it keeps today's landing.
    const toEvent = !!eventReturn && target === eventReturn;
    // P506 (switch on): except a new dancer with an unfinished profile. They answer the questions first and
    // the end button goes to the bridge (/event-return). Decided here, so sign-in and sign-up, the normal
    // path and the empty-stub fallback all get it.
    const bridge = toEvent && posterWelcome.current && !organiserAccount.current && eventSignupQuestionsActive()
      ? eventReturnBridgeHref(eventReturn)
      : null;
    // A resumed sign-in keeps the event's address over the same bridge; with the bridge off the event itself wins.
    const resumeTo = !toEvent ? target : eventSignupQuestionsActive() ? eventReturnBridgeHref(eventReturn) : null;
    // An organiser account going nowhere in particular opens its organiser home first.
    const organiserHome = resume.current === "more" && organiserAccount.current && target === SIGNED_IN_LANDING_PATH;
    const todays = resume.current && resumeTo && !organiserHome
      ? resumeLanding(resume.current, resumeTo)
      // A first sign-in heading to the setup keeps that address whole: its own returnTo or reminder token would be dropped.
      : posterWelcome.current && resumeOnSignInActive() && /^\/app\/welcome\/?\?/i.test(target) ? target
      : bridge ? appWelcomeHref(bridge) : posterWelcome.current && !toEvent ? appWelcomeHref(target) : target;
    const photoFirst = photoAsk.current && !posterWelcome.current
      ? photoAskLanding(photoAsk.current, resumeTo, organiserHome ? null : resume.current)
      : null;
    // "Already listed?" then Continue: the first landing already put the photo ask in front, it is not wrapped again.
    const chosen = continued && target.startsWith(PHOTO_ASK_PREFIX) ? target : null;
    const path = chosen ?? (photoFirst && photoAsk.current?.take() ? photoFirst : todays);
    if (alreadyListedPending.current) {
      alreadyListedPending.current = false;
      setAlreadyListedTo(path);
      return;
    }
    const claimed = claimedRef.current;
    if (shouldToastClaim(claimed, claimNoticeShown.current, path)) toast(claimToastProps(claimed));
    if (claimed.length > 0) claimNoticeShown.current = true;
    recordLanding();
    if (eventReturn && path === eventReturn) {
      leaveForEvent(path, navigate);
      return;
    }
    navigate(path, { replace: true });
  };

  // An e-mailed-link sign-up saw the clickwrap but never passed the typed-code screen, so record the
  // consent here (idempotent server-side, so a typed-code sign-up that already did is harmless). Once per page load.
  // Not awaited: it never holds the person back (acceptTerms has its own timeout and never throws);
  // only the leave for an event page waits for it (signinHint N1: a full page load would cancel the save).
  const termsStarted = useRef(false);
  const recordTerms = () => {
    if (termsStarted.current) return;
    termsStarted.current = true;
    let alreadyRecorded = false;
    try {
      alreadyRecorded = sessionStorage.getItem("terms_recorded_this_signup") === "1";
      sessionStorage.removeItem("terms_recorded_this_signup");
    } catch { /* unreadable: record again, harmless */ }
    // The ticket box showed the terms line whatever the switches say, and never sets that mark.
    if (toTickets || ((callbackMode === "signup" || flags.dancerSignupPoster || flags.signinDoors) && !alreadyRecorded)) termsSaveRef.current = acceptTerms();
  };

  const navigateToSignedInFallback = () => {
    if (landed.current) return;
    const claimPath = claimLanding();
    const pendingReturnTo = sanitizeReturnTo(localStorage.getItem(AUTH_PENDING_RETURN_TO_KEY));
    localStorage.removeItem(AUTH_PENDING_RETURN_TO_KEY);
    // signinHint PR3: the event return here only for a sign-in; a sign-up's honour rule needs
    // facts this fallback does not have, so it keeps today's landing.
    // P506 (switch on): a sign-up from an event goes back to the event too, never a dead end on "/".
    const fallbackEvent = callbackMode === "signin" || toTickets || (eventSignupQuestionsActive() && callbackMode === "signup" && !organiserAccount.current) ? eventReturn : null;
    // The front door on: an organiser sign-up from a plain page goes on to the door, as in routeOnwards (no questions were asked).
    const asked = safeReturnTo ?? fallbackEvent ?? pendingReturnTo;
    const toDoor = flags.organiserDoor && callbackMode === "signup" && organiserAccount.current && !!asked && !isTaskReturnTo(asked);
    const explicit = toDoor ? null : asked;
    if (explicit) {
      // P517: a full page load would cancel the consent save, so this leave waits for it too.
      const save = termsSaveRef.current;
      if (save && explicit === eventReturn) {
        void save.then(() => land(explicit));
        return;
      }
      land(explicit);
      return;
    }
    // A sign-up's Teacher/DJ ticks move the landing by the same rule as the normal path. Both refs
    // stay null until the roles are read, and null keeps today's landing. P488: an organiser sign-up (the refs are
    // set only for a sign-up; an Organiser tick or the older user_type) keeps the organiser setup, as the normal path.
    const organiserSignup = signupRolesRef.current !== null && organiserAccount.current;
    const todays = claimPath ?? (organiserSignup
      ? landingPathAfterAuth({ organiserSelfServe: flags.organiserSelfServe, organiserP3: flags.organiserP3, role: "organiser", isSignup: true })
      // The front door on: an organiser account never ends on the site home for want of dancer details. A sign-up
      // opens the door; a sign-in lets /account/continue read the pages first (one: its home; none: the door).
      : flags.organiserDoor && organiserAccount.current
        ? callbackMode === "signup" ? newOrganiserLanding(true) : SIGNED_IN_LANDING_PATH
        : "/");
    land(signupIntentLanding({ roles: signupRolesRef.current, holdsOrganiserSeat: holdsSeatRef.current, todays }));
  };

  const navigateToSignInFallback = (reason: "expired" | "invalid" | "manual" | "timeout", stopped = false) => {
    recordCallback(reason === "timeout" ? "timeout" : "error");
    // signinHint PR3: an event return survives the "try again" bounce (eventReturn is null with the flag off).
    const retryReturnTo = safeReturnTo ?? eventReturn;
    const returnToParam = retryReturnTo ? `&returnTo=${encodeURIComponent(retryReturnTo)}` : "";
    // The person's own choice of sign-up is kept: only their tap on "Sign in" drops it (and the roles stored with it).
    // B47: /auth sends a session that arrives late back here, except after a stop (that would go round for ever).
    navigate(`/auth?mode=${callbackMode === "signup" ? "signup" : "signin"}&callbackError=${reason}${returnToParam}`, { replace: true, ...(stopped ? { state: { stopped } } : {}) });
  };

  const resolveRolePreference = (pendingRole: string | null, metaRoleRaw: unknown) => {
    const normalizedMetaRole = typeof metaRoleRaw === "string" ? metaRoleRaw.trim().toLowerCase() : "";
    const metaRole = normalizedMetaRole === "dancer" || VALID_ROLES[normalizedMetaRole] ? normalizedMetaRole : null;
    const preferredRole = pendingRole || metaRole;

    if (!pendingRole && preferredRole) {
      localStorage.setItem("pending_profile_role", preferredRole);
    }

    return preferredRole;
  };

  useEffect(() => {
    if (resolved.current) return;

    const timeout = setTimeout(() => {
      if (!resolved.current) {
        resolved.current = true;
        navigateToSignInFallback("timeout");
      }
    }, 15000);

    const resolveSession = async (session: any) => {
      if (resolved.current) return;
      // P975: another browser asked for this link. Said even to a person signed in here, who stays signed in.
      if (refusedOtherBrowserLink()) {
        resolved.current = true;
        clearTimeout(timeout);
        recordCallback("error");
        setError("This sign-in link only works in the browser that asked for it. Type the code from the same email on the screen where you asked for it, or ask for a new one there.");
        return;
      }
      if (!session?.user) return;

      resolved.current = true;
      clearTimeout(timeout);
      recordCallback("ok");

      // Several emails C1b: a sign-in with a second email is moved to the main account first, so
      // nothing below acts on the second one. null = stop (screen 16 shows, or signed out elsewhere).
      // The dynamic import also keeps every supabase call out of the onAuthStateChange callback's tick.
      // A failed import or a null result takes the page's failure path, never the skeleton for ever.
      let current = session;
      if (flags.severalEmails) {
        let after = null;
        try {
          const { sessionAfterSwap } = await import("@/lib/accountSwap");
          const swap = await withTimeout(sessionAfterSwap(), SWAP_DEADLINE_MS);
          after = swap === "timeout" ? null : swap;
        } catch {
          after = null;
        }
        if (!after?.user) {
          navigateToSignInFallback("manual", true);
          return;
        }
        current = after;
      }

      const user = current.user;
      // P506: the organiser fact from the metadata alone, before anything can throw into the fallback;
      // refined below once the pending storage is read.
      organiserAccount.current = !!readSignupRoles(null, user.user_metadata?.[ROLE_INTENT_META_KEY])?.includes('organiser')
        || normalizeLandingRole(user.user_metadata?.user_type) === 'organiser';
      // One limit round everything below, not one per call: no read added here later can hold the page.
      deadline.current = setTimeout(() => {
        if (landed.current) return;
        recordTerms();
        navigateToSignedInFallback();
      }, ROUTING_DEADLINE_MS);
      // Self-claim FIRST (every sign-in; never throws, never holds the sign-in
      // past its timeout), so the persona read below is the linked profile.
      const claim = await claimAtSignIn(queryClient);
      // The account's FIRST sign-in only: wherever this lands, ProfileCompletionChrome
      // then hops once to /finish-profile if profile_complete_v1 is false (and Skip
      // was not pressed). Every later sign-in gets the banner alone. Not on the
      // sign-in that just linked an admin-made profile: it may be complete already.
      // Claim anyone: a sign-in heading to a claim link (URL returnTo, else the stored one, read here
      // before anything removes it) lands on the claim page, so no hop to /app/welcome is armed.
      const claimReturn = CLAIM_ANYONE_ENABLED
        && isTeacherClaimReturnTo(safeReturnTo ?? sanitizeReturnTo(localStorage.getItem(AUTH_PENDING_RETURN_TO_KEY)));
      // The organiser front door (and, while it is on, a sent page link or a page to claim) asks no dancer questions: heading there, a new account
      // gets neither the finish-profile hop nor the sign-up questions, and lands on the door as it is.
      // So does an organiser sign-up while the door is on (the choice may be only in this browser's storage).
      let organiserSignupNow = organiserAccount.current;
      try {
        organiserSignupNow ||= !!readSignupRoles(localStorage.getItem(PENDING_ROLE_INTENT_KEY), null)?.includes('organiser')
          || normalizeLandingRole(localStorage.getItem("pending_profile_role")) === 'organiser';
      } catch { /* unreadable: the metadata still carries them */ }
      // A sign-in with a page to go back to keeps that page, and its prompts, as before.
      const headedTo = safeReturnTo ?? sanitizeReturnTo(localStorage.getItem(AUTH_PENDING_RETURN_TO_KEY));
      const doorReturn = headsForOrganiserDoor(headedTo, organiserSignupNow && (!headedTo || callbackMode === "signup"));
      if (!claimReturn && !doorReturn && !toTickets && shouldArmFinishHop({ firstSignIn: isFirstSignIn(user), claim })) armPostLoginPrompt();

      // A deleted (= hidden) account restores BEFORE anything else: before any returnTo is followed
      // and before the profile read (a hidden profile reads as missing). The returnTo rides along
      // so the restore page's Continue still gets there. A failed read carries on (lib/accountDeletion).
      const restoreTo = await signInDeletionTarget(safeReturnTo ?? sanitizeReturnTo(localStorage.getItem(AUTH_PENDING_RETURN_TO_KEY)));
      if (restoreTo) {
        if (landed.current) return;
        landed.current = true;
        localStorage.removeItem(AUTH_PENDING_RETURN_TO_KEY);
        recordLanding();
        navigate(restoreTo, { replace: true });
        return;
      }

      // Then, and only for an account that is not hidden (review finding 15), the organiser pages an
      // admin recorded this email against (automatic, no confirm screen). Never throws and never
      // holds the sign-in; empty on any failure.
      claimedRef.current = await claimOrganisersAtSignIn(user.id);
      // Too late for this landing: organiser Home says it on the next visit.
      if (landed.current && claimedRef.current.length > 0) stashClaimNotice(claimedRef.current);

      let completionRead: ReturnType<typeof fetchProfileCompletion> | null = null;
      // One read and one wait for all of them: a slow one has failed for every ask below.
      const readCompletion = () => (completionRead ??= withTimeout(fetchProfileCompletion()).then((c) => {
        if (c === "timeout") throw new Error("timeout");
        return c;
      }));
      // Sign-up poster: a FIRST sign-in whose dancer profile is unfinished goes to the questions. A failed or
      // slow completeness read (or any non-"incomplete" answer) keeps today's landing; it never blocks the sign-in.
      if (flags.dancerSignupPoster && !landed.current && !doorReturn && !toTickets && isFirstSignIn(user)) {
        try {
          posterWelcome.current = (await readCompletion()).status === "incomplete" && !landed.current;
        } catch {
          posterWelcome.current = false;
        }
        // The questions carry the destination themselves: an armed finish-profile hop would
        // replace to /finish-profile and drop it (onwardReturnTo drops /app/welcome paths).
        if (posterWelcome.current) clearPostLoginPrompt();
      }
      // Any later sign-in: the same kind of read, the same rule (slow, failed or finished = today's landing). An organiser
      // sign-up on its way to the front door, a claim, an invite and a ticket checkout are never asked.
      const mayAsk = !toTickets && !resumeSkips(headedTo) && !(doorReturn && callbackMode === "signup") && !(headedTo && isSetupTask(headedTo));
      // A teacher with a compulsory blank: the teacher journey asks (next visit, or the teacher area), never this one.
      // Slow, failed or switched off (flags.teacherDancer) = asked here.
      const teacherJourneyAsks = async () => {
        const due = flags.teacherDancer && !landed.current ? await withTimeout(journeyDue(user.id, "link")) : null;
        return !!due && due !== "timeout";
      };
      // The photo ask reads beside the asks below, under the same time limit. Slow, failed or nothing = today's landing.
      const buying = eventReturn ? new URL(eventReturn) : null;
      const photoRead = flags.signinPhotoAsk && !landed.current && mayAsk && !doorReturn && !posterWelcome.current
        && !askSkips(headedTo ?? (buying && `${buying.pathname}${buying.search}`))
        ? withTimeout(readPhotoAsk(readCompletion(), isFirstSignIn(user)))
        : null;
      if (resumeOnSignInActive() && !landed.current && mayAsk && !isFirstSignIn(user)) {
        try {
          const left = await withTimeout(readResume(readCompletion()));
          if (left !== "timeout" && left && !(await teacherJourneyAsks()) && !landed.current && takeQuestions(user)) {
            resume.current = left;
            if (left === "photo" && (await withTimeout(moreLeft(), ASK_READ_TIMEOUT_MS)) === true) resume.current = "photo-more";
          }
        } catch { /* today's landing */ }
      }
      // The four basics are done (a first sign-in included): the musts and the optional questions still left, then on.
      if (flags.dancerSignupPoster && !landed.current && mayAsk && !posterWelcome.current && !resume.current && !askSkips(headedTo ?? eventReturn)) {
        try {
          const left = (await withTimeout(askAtSignIn(readCompletion()), ASK_READ_TIMEOUT_MS)) === true;
          if (left && !(await teacherJourneyAsks()) && !landed.current && takeQuestions(user)) resume.current = "more";
        } catch { /* today's landing */ }
      }
      const read = await photoRead;
      const photo = read === "timeout" ? null : read;
      if (flags.signinPhotoAsk && (resume.current === "questions" || (!photo && resume.current?.startsWith("photo")))) {
        takeResume(user, PHOTO_ASK_MARK); // that resume has its own photo screen: no second one if this page is opened again
      } else if (photo && !(await teacherJourneyAsks().catch(() => false)) && !landed.current) {
        photoAsk.current = { ...photo, take: () => takeResume(user, PHOTO_ASK_MARK) };
      }

      try {
        const pendingRole = localStorage.getItem("pending_profile_role");
        const isSignupFlow = callbackMode === "signup" || (callbackMode !== "signin" && !toTickets && Boolean(pendingRole));
        // "What do you do?" (B-WEB4): a sign-up only, after both claims. Recorded once; it changes
        // where the account lands and nothing else (Organiser grants nothing, C12). The seat is
        // read only when a Teacher/DJ landing depends on it; claimed pages are a seat already.
        let pendingRoles: string | null = null;
        try {
          pendingRoles = localStorage.getItem(PENDING_ROLE_INTENT_KEY);
          // The questions' role step reads the pending ticks: leave them there.
          if (!posterWelcome.current) localStorage.removeItem(PENDING_ROLE_INTENT_KEY);
        } catch { /* unreadable: the metadata still carries them */ }
        const signupRoles = isSignupFlow ? readSignupRoles(pendingRoles, user.user_metadata?.[ROLE_INTENT_META_KEY]) : null;
        organiserAccount.current = !!readSignupRoles(pendingRoles, user.user_metadata?.[ROLE_INTENT_META_KEY])?.includes('organiser')
          || (normalizeLandingRole(pendingRole) ?? normalizeLandingRole(user.user_metadata?.user_type)) === 'organiser';
        let holdsOrganiserSeat: boolean | null = claimedRef.current.length > 0 ? true : null;
        if (signupRoles) {
          // Only the account's FIRST sign-in records: set_my_role_intent_v1 replaces the stored roles, and the
          // sign-up form used again on an existing account must not overwrite what it chose then.
          if (isFirstSignIn(user) && !posterWelcome.current) await recordRoleIntent(signupRoles);
          if (holdsOrganiserSeat === null && choseTeacherOrDj(signupRoles)) holdsOrganiserSeat = await readHoldsOrganiserSeat();
          signupRolesRef.current = signupRoles;
          holdsSeatRef.current = holdsOrganiserSeat;
          // A sign-up from a claim link already holds the link that claims the page: no "Already listed?" step.
          alreadyListedPending.current = !posterWelcome.current && showsAlreadyListedStep({ roles: signupRoles, claimStatus: claim.status })
            && !isTeacherClaimReturnTo(safeReturnTo);
        }
        recordTerms();
        const meta = user.user_metadata || {};
        // Called for its side effect (it persists a metadata role); routing reads the role itself.
        resolveRolePreference(pendingRole, meta.user_type);

        // The RESOLVED persona, not the row keyed on auth.uid(): the save below
        // goes through resolve_my_person_id_v1 -> _my_dancer_profile_id_v1, which
        // is a linked admin-made profile when the account has one (claimed_by).
        // Judging the account's own stub instead wrote the sign-up name, city and
        // role over that admin profile on every sign-in while the stub was empty.
        // A read that FAILED is not a row that is missing: fetchMyPersonaId
        // throws on a failed call. Without that, a 5xx or a dropped connection
        // told the user we could not create their profile -- a claim about the
        // write path, made on the evidence of a broken read. Fresh, not cached:
        // the claim above may have just changed the answer.
        const personaId = await fetchMyPersonaId();

        let dancer: {
          id: string;
          first_name: string | null;
          based_city_id: string | null;
          dance_role: string | null;
        } | null = null;
        if (personaId) {
          // No meta_data: authenticated loses SELECT on it (contact lockdown step
          // 3, admin #770), and the routing below never needs it -- a stamp can
          // not make inferOnboardingStatusFromDancer answer "completed".
          const { data, error: dancerError } = await supabase
            .from("dancer_profiles")
            .select("id, first_name, based_city_id, dance_role")

            .eq("id", personaId)
            .maybeSingle();
          if (dancerError) throw dancerError;
          dancer = data;
        }

        // The routing tail, which used to be spelled out twice -- once per
        // branch -- and had to be kept in step by hand.
        const routeOnwards = async () => {
          if (landed.current) return;
          // An explicit returnTo, then the stashed path, still wins over the claim landing (D37).
          const claimPath = claimLanding();
          // A sign-up honours returnTo too once self-serve is on, so "Sign in
          // to claim" -> new account lands back on the claim card (Lever 2 B3).
          // W2 walk fix 7: an Organiser sign-up from a plain public page goes on to the organiser onboarding.
          const organiserSignup = !!signupRoles?.includes('organiser') || (normalizeLandingRole(pendingRole) ?? normalizeLandingRole(meta.user_type)) === 'organiser';
          const honours = (rt: string) => shouldHonorReturnTo({ returnTo: rt, isSignupFlow, organiserSelfServe: flags.organiserSelfServe, organiserSignup });
          if (safeReturnTo && honours(safeReturnTo)) {
            land(safeReturnTo);
            return;
          }
          // signinHint PR3: the event return, by the same rule (a sign-up it does not honour keeps today's landing).
          if (eventReturn && honours(eventReturn)) {
            // Leaving this origin cancels in-flight requests: let the consent save settle first (acceptTerms has
            // its own 2.5 s timeout and never rejects).
            if (termsSaveRef.current) await termsSaveRef.current;
            land(eventReturn);
            return;
          }

          const pendingReturnTo = sanitizeReturnTo(localStorage.getItem(AUTH_PENDING_RETURN_TO_KEY));
          if (pendingReturnTo) {
            localStorage.removeItem(AUTH_PENDING_RETURN_TO_KEY);
            if (!isSignupFlow || !organiserSignup || isTaskReturnTo(pendingReturnTo)) {
              land(pendingReturnTo);
              return;
            }
          }

          // No returnTo: lib/auth-otp-routing decides. A sign-in (and a dancer
          // sign-up) goes to /account/continue, which reads the person's sides
          // and goes straight to the only one or shows "Continue as..."; an
          // organiser-type sign-up goes to the organiser onboarding as before.
          // Pages claimed at this sign-in land where they are managed.
          // A sign-up's roles then move it: an organiser seat keeps this landing, else Teacher,
          // else DJ, else this landing (lib/auth-otp-routing signupIntentLanding).
          // An Organiser ticked in the sign-up's multi-select counts as the organiser role (fix 7), even with Dancer kept as the entry role.
          const landingRole = isSignupFlow && organiserSignup ? 'organiser' : normalizeLandingRole(pendingRole) ?? normalizeLandingRole(meta.user_type);
          const todays = claimPath ?? landingPathAfterAuth({ organiserSelfServe: flags.organiserSelfServe, organiserP3: flags.organiserP3, role: landingRole, isSignup: isSignupFlow });
          land(signupIntentLanding({ roles: signupRoles, holdsOrganiserSeat, todays }));
          localStorage.removeItem("pending_profile_role");
        };

        // `if (dancer?.id)` is no longer a useful question -- the signup trigger
        // means the answer is always yes. Whether the profile is FILLED IN is
        // the question that still discriminates.
        if (inferOnboardingStatusFromDancer(dancer) === "completed") {
          await routeOnwards();
          return;
        }

        // Trimmed: '   ' is truthy, and the function's NULLIF only rejects the
        // EMPTY string -- so whitespace would be stored, hasDancerProfileBasics
        // would trim it back to false, and AuthGuard would bounce the user
        // straight to /onboarding. Exactly what this block exists to avoid.
        const firstName = (meta.first_name as string | undefined)?.trim() || undefined;
        const city = meta.city as string | undefined;
        const cityId = meta.city_id as string | undefined;
        // Asked on both sign-up screens since 2026-10-10. Metadata is
        // attacker-shaped, so only a value dancer_profiles_dance_role_check
        // admits is passed on; anything else is left for /finish-profile.
        const danceRole = isDanceRoleValue(meta.dance_role) ? meta.dance_role : null;

        // Send ONLY what is empty on the persona: the RPC overwrites name and city
        // with any non-empty value sent, and dance_role whenever the key is present.
        const isBlank = (value: string | null | undefined) => !value?.trim();
        const needsName = isBlank(dancer?.first_name);
        const needsCity = isBlank(dancer?.based_city_id);
        const sendRole = isBlank(dancer?.dance_role) ? danceRole : null;

        // The persona exists but is not filled in. `ensureDancerProfile` used to
        // run here and is now deleted: its RPC had 404'd for every user since it
        // was written -- it targeted `public.dancers`, which is not a table in
        // this database -- and its fallback INSERT could never run without an
        // INSERT grant. Creation belongs to the signup trigger; all that is left
        // to do here is fill the stub in from what was collected at sign-up, so
        // the user is not asked for it twice.
        //
        // The block this replaces also re-read the profile WITHOUT
        // `.maybeSingle()` and then UPDATEd `[0]` of the result. Keyed on
        // created_by, that was an unordered pick among ten strangers' rows for
        // the one account that had authored any.
        if (dancer?.id && (!needsName || firstName) && (!needsCity || city || cityId)) {
          try {
            // Both go through the resolver. user_metadata is attacker-shaped
            // input from the sign-up payload, and it is never validated
            // elsewhere: an unresolvable id would 22P02 the save, while a
            // valid-but-stale one (a merged city) would stamp the wrong city AND
            // mark onboarding complete, since completion only tests that
            // based_city_id is non-null. resolveCanonicalCity already accepts a
            // UUID and returns null for one it cannot find.
            // Try the id, then fall back to the NAME. `cityId || city` alone
            // short-circuits: a stale metadata city_id (a merged or deleted city)
            // resolves to nothing and the name we also hold is never tried, so
            // the user is re-asked for a city they already gave us.
            const basedCityId = needsCity
              ? (await resolveCanonicalCity(cityId))?.cityId ?? (await resolveCanonicalCity(city))?.cityId
              : null;
            if (needsCity && !basedCityId) {
              navigateToSignedInFallback();
              return;
            }

            // No meta_data stamp: `inferOnboardingStatusFromDancer` derives
            // completion from exactly the two fields written here, and the RPC
            // has no meta_data arm to stamp with in any case.
            const saved = await saveMyDancerProfile({
              ...(needsName ? { first_name: firstName } : {}),
              ...(basedCityId ? { based_city_id: basedCityId } : {}),
              ...(sendRole ? { dance_role: sendRole } : {}),
            });

            // Do not route as if setup worked without checking that it did. The
            // RPC reports success for a payload it decided to ignore, and the
            // next gate re-reads the row -- so an unverified hop here becomes a
            // bounce a moment later.
            if (!hasDancerProfileBasics(saved as { first_name?: string | null; based_city_id?: string | null })) {
              navigateToSignedInFallback();
              return;
            }

            await routeOnwards();
            return;
          } catch (profileErr) {
            navigateToSignedInFallback();
            return;
          }
        }

        // Either the signup metadata is too thin to fill the stub with, or there
        // is no stub at all -- which is now a genuine failure, since nothing else
        // creates one. Both used to land on the retired /onboarding; see
        // navigateToSignedInFallback.
        navigateToSignedInFallback();
      } catch (err) {
        navigateToSignedInFallback();
      }
    };

    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (session || refusedOtherBrowserLink()) {
        void resolveSession(session);
      } else if (linkError && !resolved.current) {
        // Nothing is on its way: no wait.
        resolved.current = true;
        clearTimeout(timeout);
        navigateToSignInFallback(linkError);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        void resolveSession(session);
      }
    );

    return () => {
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, [callbackMode, navigate, safeReturnTo, eventReturn, queryClient, linkError]);

  useEffect(() => {
    if (resolved.current) return;

    const fallbackTimer = setTimeout(async () => {
      if (resolved.current) return;

      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) return;

      resolved.current = true;
      const hasAuthParams = Boolean(window.location.hash) || Boolean(searchParams.get("code"));
      navigateToSignInFallback(hasAuthParams ? "expired" : "manual");
      // Must stay ABOVE AUTH_RESOLVE_TIMEOUT_MS (src/lib/authResolution.ts,
      // currently 8000). Both clocks start on mount, so the provider settles
      // first and the two cannot reach opposite verdicts about the same
      // sign-in. Lowering this below that constant would let the callback
      // declare a link expired while auth resolution was still in progress --
      // telling a correctly-authenticated user their link failed, which is the
      // exact outcome the supabase-defer arc's P5 exists to prevent.
    }, 9000);

    return () => clearTimeout(fallbackTimer);
  }, [navigate, searchParams]);

  if (error) {
    return (
      <GlobalLayout showSubheader={false} showGradientBg={false}>
        <div className="pt-20 px-4">
          <div className="max-w-sm mx-auto text-center space-y-4">
            <h1 className="text-xl font-semibold text-foreground">Authentication failed</h1>
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button onClick={() => navigate(`/auth?mode=signin${safeReturnTo || eventReturn ? `&returnTo=${encodeURIComponent(safeReturnTo ?? eventReturn ?? "")}` : ""}`, { replace: true })}>
              Try again
            </Button>
          </div>
        </div>
      </GlobalLayout>
    );
  }

  if (alreadyListedTo) {
    return (
      <GlobalLayout showSubheader={false} showGradientBg={false}>
        <div className="pt-20 px-4">
          <section className="max-w-sm mx-auto space-y-3 rounded-xl border bg-card p-3" aria-labelledby="already-listed-title">
            <h1 id="already-listed-title" className="text-lg font-semibold text-foreground">{ALREADY_LISTED_TITLE}</h1>
            <p className="text-sm text-muted-foreground">{ALREADY_LISTED_BODY}</p>
            <a
              href={ALREADY_LISTED_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] w-full items-center justify-center rounded-full border border-primary px-3 text-[15px] font-semibold text-primary"
            >
              {ALREADY_LISTED_LINK_LABEL}
            </a>
            <Button className="w-full min-h-[44px] rounded-full font-semibold" onClick={() => land(alreadyListedTo, true)}>
              Continue
            </Button>
          </section>
        </div>
      </GlobalLayout>
    );
  }

  return (
    <GlobalLayout showSubheader={false} showGradientBg={false}>
      <div className="pt-20 px-4">
        <div className="max-w-md mx-auto space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-64 w-full" />
          <p className="text-center text-sm text-muted-foreground">Signing you in&hellip;</p>
        </div>
      </div>
    </GlobalLayout>
  );
};

export default AuthCallback;

