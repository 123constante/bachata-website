import { RequestAccess } from "@/components/auth/RequestAccess";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { AlertCircle, ArrowLeft, Calendar, Check, GraduationCap, Mail, Music, Sparkles, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CityPicker } from "@/components/ui/city-picker";
import { ADD_CITY_MESSAGE, dancerMessageUsUrl } from "@/lib/contactLinks";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { checkAccountExistsByEmail, getEmailLookupTransition } from "@/lib/auth-intent";
import {
  claimLinkToken,
  initialClaimSignupRoles,
  loadClaimSignupRoles,
  applyClaimRoleChoice,
  readClaimRoleChoice,
  writeClaimRoleChoice,
  recordClaimRoleTap,
  confirmClaimRoles,
  confirmedClaimRoles,
  EMPTY_CLAIM_CHOICE,
  type ClaimRoleChoice,
  DANCE_ROLE_REQUIRED_ERROR,
  OTP_NO_ACCOUNT_NOTICE,
  SIGNUP_INVITE_ONLY_DESCRIPTION,
  SIGNUP_INVITE_ONLY_TITLE,
  callbackErrorCopy,
  SIGNED_IN_LANDING_PATH,
  OTP_RATE_LIMITED_MESSAGE,
  SIGNUP_HELP_WHATSAPP_URL,
  SIGN_IN_SUB,
  DEFAULT_SIGNUP_ROLES,
  PENDING_ROLE_INTENT_KEY,
  ROLE_INTENT_META_KEY,
  SIGNUP_ROLES_REQUIRED_ERROR,
  SIGNUP_ROLE_OPTIONS,
  parseSignupRoles,
  readSignupRoles,
  signupUserType,
  toggleSignupRole,
  type SignupRole,
} from "@/lib/auth-otp-routing";
import { eventExit, leaveForEvent, sanitizeEventReturnUrl, sanitizeReturnTo } from "@/lib/authRouting";
import { authModeFromSearch } from "@/lib/focusMode";
import { signInWithDevBypass, DEV_AUTH_BYPASS_HINT, createRandomDevAccount } from "@/lib/devAuthBypass";
import { trackAuthStep } from "@/lib/trackAuthStep";
import { acceptTerms, hasAcceptedTerms, PRIVACY_PATH, TERMS_PATH } from "@/lib/termsConsent";
import { TermsAcceptCard } from "@/components/auth/TermsAcceptCard";
import { forgetCodeStep, readCodeStep } from "@/lib/codeStep";
import { posterSigninIntro } from "@/lib/posterSigninIntro";
import { signInDoorTitle } from "@/lib/signInDoorTitle";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import MagicLinkConfirmation, { PosterFrame, sendingLabel, useStillSending } from "@/components/MagicLinkConfirmation";
import { useEmailCodeSignIn, type ResendOutcome } from "@/hooks/useEmailCodeSignIn";
import { readLastAuthEmail } from "@/lib/lastAuthEmail";
import { ConsentLine } from "@/components/auth/ConsentLine";
import { AUTH_ACTION_LABELS } from "@/lib/auth-labels";
import authLogo from "@/assets/bachata-calendar-logo-auth.png";
import { AuthFormProvider, useAuthForm, type EntryRole } from "@/contexts/AuthFormContext";
import GlobalLayout from "@/components/layout/GlobalLayout";
import { EmberWorld, PrimaryButton } from "@/modules/organiser/ui";
import { flags } from "@/lib/featureFlags";
import { DANCER_ONBOARDING_V3_ENABLED } from "@/modules/dancer-app/screens/onboarding/onboardingV3Flag";
import { NeonPhoto } from "@/modules/dancer-app/screens/onboarding/neon/NeonPhoto";
import "@/modules/dancer-app/screens/onboarding/neon/neon.css";
import "@/modules/dancer-app/screens/onboarding/neon/neonAuth.css";
import { SIGNUP_STEPS, getNextStep, getPreviousStep, getStepIndex, type SignupStep } from "@/lib/auth-signup-resolver";
import { DanceRolePicker } from "@/components/profile/DanceRolePicker";
import { TEACHER_CLAIM_SIGNUP_ENABLED } from "@/modules/teacher-claim/claimSignupFlag";
import { CLAIM_ANYONE_ENABLED } from "@/modules/teacher-claim/claimAnyoneFlag";
import { peekClaimLink } from "@/modules/teacher-claim/claimAnyoneApi";
import { firstNameProblem } from "@/modules/dancer-app/firstNameRule";
import { isTeacherRoleSignupOn } from "@/modules/areas/teacherProfileCheck/flag";

// Sign-in doors (flag): the one cream box. Lazy, so today's /auth never fetches it while the switch is off.
const SignInDoor = lazyWithRetry(() => import("@/components/auth/SignInDoor"));

// The roles a ?userType= link (or a stored older choice) may name. Only the four
// "What do you do?" choices are offered on screen (SIGNUP_ROLE_OPTIONS).
const ROLE_OPTIONS: { value: EntryRole }[] = [
  { value: "dancer" },
  { value: "organiser" },
  { value: "teacher" },
  { value: "dj" },
  { value: "videographer" },
  { value: "vendor" },
];

const SIGNUP_ROLE_ICONS: Record<SignupRole, typeof Sparkles> = {
  dancer: Sparkles,
  organiser: Calendar,
  teacher: GraduationCap,
  dj: Music,
};

/** Dancer on by default, plus the role a link or a stored choice named when it is one of the four. */
const initialSignupRoles = (role: EntryRole | null | undefined): SignupRole[] =>
  parseSignupRoles([...DEFAULT_SIGNUP_ROLES, role]) ?? [...DEFAULT_SIGNUP_ROLES];

const slideVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? 80 : -80, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? -80 : 80, opacity: 0 }),
};

type FieldErrors = {
  email?: string;
  firstName?: string;
  city?: string;
  role?: string;
  send?: string;
  /** The send error is the allowlist refusal: show the WhatsApp contact beside it. */
  sendInviteOnly?: boolean;
};

const SEND_ERROR_ID = "auth-send-error";

const FieldError = ({ id, message }: { id: string; message?: string }) =>
  message ? (
    <p id={id} role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null;

const invalidProps = (id: string, message?: string) =>
  message ? { "aria-invalid": true as const, "aria-describedby": id } : {};

// signinHint: the event-subdomain exit now lives in lib/authRouting (shared with /auth/callback); re-exported for tests.
export { eventExit };

const AuthContent = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { formState, setFirstName, setCityId, setCityName, setRole, setDanceRole, updateEmail } = useAuthForm();

  const explicitReturnTo = sanitizeReturnTo(searchParams.get("returnTo"));
  // signinHint PR2: a sign-in started on an event subdomain carries that event's
  // full URL (GlobalHeader). Only sanitizeEventReturnUrl's exact-host check lets it
  // through, and only to window.location.assign, never to navigate. Flag off: null.
  const eventReturnUrl = flags.signinHint && !explicitReturnTo ? sanitizeEventReturnUrl(searchParams.get("returnTo")) : null;
  // With organiser self-serve on, a sign-in with no destination lands on
  // /account/continue (the person's sides: straight on, or "Continue as...").
  const returnTo = explicitReturnTo || (flags.organiserSelfServe ? SIGNED_IN_LANDING_PATH : "/");
  // H9: "Continue browsing" is for someone who is NOT signed in, so it never goes
  // to the signed-in landing (a guarded page that bounces straight back here).
  const browseTo = explicitReturnTo || "/";
  // signinHint PR2: from an event subdomain, "Continue browsing" goes back to that event.
  const browse = () => (eventReturnUrl ? leaveForEvent(eventReturnUrl, navigate) : navigate(browseTo));
  // The tabs (Sign in / Create account) keep whichever returnTo this page was given.
  const carriedReturnTo = explicitReturnTo ?? eventReturnUrl;
  // Neon sign-in screens are for raffle claimants only (they arrive via
  // winAuthHref, returnTo=/raffle/win/<token>). Everyone else gets the normal
  // logo + Sign in / Create account tabs, even with the v3 flag on.
  const raffleClaim = DANCER_ONBOARDING_V3_ENABLED && !!explicitReturnTo?.startsWith("/raffle/win/");
  // Sign-up poster (flag): email first, then the code, for sign-in and sign-up alike. The raffle neon screens keep their own look.
  const poster = flags.dancerSignupPoster && !raffleClaim;
  const userType = searchParams.get("userType");
  // L1: only an explicit mode=signup opens sign-up; a bare /auth (or any other
  // value) is a returning person following a link, so it opens sign-in.
  const mode = authModeFromSearch(searchParams);
  // Back from a link that did not work. The roles that sign-up stored are still this person's choice.
  const callbackError = searchParams.get("callbackError");
  const [storedRoles] = useState(() => {
    try {
      return callbackError ? readSignupRoles(localStorage.getItem(PENDING_ROLE_INTENT_KEY), null) : null;
    } catch {
      return null;
    }
  });
  const keptRoles = callbackError ? storedRoles : null;
  // Poster: a signed-out visit to Tickets or the sign-up steps gets its own heading (mockups Ticket-signed-out, Signed-out).
  const posterIntro = posterSigninIntro(explicitReturnTo, mode);

  // The send lives in the shared hook; the code box (MagicLinkConfirmation) runs its other half.
  // signinHint PR3: an event return rides along in both the emailed link and the typed-code path.
  const { send: sendCode, callbackHref } = useEmailCodeSignIn({
    surface: "auth_page",
    mode: mode === "signup" ? "signup" : "signin",
    returnTo: carriedReturnTo,
    fullReturnOnEventHost: false,
  });

  const location = useLocation();
  const resumeHref = callbackError && !(location.state as { stopped?: boolean } | null)?.stopped ? callbackHref : null;

  const [isSubmitting, setIsSubmitting] = useState(false);
  // A send pending over 3s says so instead of a silent "Sending...".
  const stillSending = useStillSending(isSubmitting);
  // Poster: a "too many emails" answer turns the button off until the email changes or a minute passes.
  const [rateLimited, setRateLimited] = useState(false);
  useEffect(() => {
    if (!rateLimited) return;
    const id = window.setTimeout(() => setRateLimited(false), 60000);
    return () => window.clearTimeout(id);
  }, [rateLimited]);
  // D7: a reload within 10 minutes of the send reopens the code box for the same
  // e-mail and the same step (this /auth mode), instead of the e-mail form.
  const [restoredStep] = useState(() => readCodeStep(mode));
  const [magicLinkSent, setMagicLinkSent] = useState(() => Boolean(restoredStep));
  const [codeEmail, setCodeEmail] = useState(restoredStep?.email ?? "");
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const callbackNotice = callbackErrorCopy(callbackError);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // Already signed in (e.g. the organiser launch link opened in a browser that
  // has a session): no sign-up form to fill in again -- straight on to the
  // link's returnTo, or the signed-in landing. Never once an e-mail was sent or a
  // send is running: the code step hands over to /auth/callback itself.
  const { user: signedInUser, isLoading: authLoading } = useAuth();
  // Sign-in doors: only the box's own code check holds this back (it leaves through /auth/callback itself).
  const [doorChecking, setDoorChecking] = useState(false);
  const handingOver = flags.signinDoors ? doorChecking : magicLinkSent || isSubmitting;
  useEffect(() => {
    // An anonymous session (dev auth bypass) is not a sign-in: keep the form, like every other signed-in check.
    if (authLoading || !signedInUser || signedInUser.is_anonymous || handingOver) return;
    if (flags.signinDoors) forgetCodeStep();
    // B47: the emailed link's session arrived after /auth/callback gave up on it. Go back there: it runs the claims,
    // the consent and the sign-up steps, then the return.
    if (resumeHref) {
      navigate(resumeHref, { replace: true });
      return;
    }
    if (eventReturnUrl) {
      leaveForEvent(eventReturnUrl, navigate);
      return;
    }
    navigate(returnTo, { replace: true });
  }, [authLoading, signedInUser, handingOver, navigate, returnTo, eventReturnUrl, resumeHref]);

  const [stepDirection, setStepDirection] = useState(1);
  const [step2Touched, setStep2Touched] = useState(false);
  const [manualStep, setManualStep] = useState<SignupStep | null>(null);
  const [lastStep, setLastStep] = useState<SignupStep>(() => getNextStep(formState));

  const { email, firstName, cityId, cityName, role: selectedRole, danceRole } = formState;

  // Start the email field with the last address a code went to. Once, on mount, and only
  // when nothing is typed yet; never on the raffle neon screen. Storage may throw: stay empty.
  // This mount effect runs before AuthFormProvider's restore (child effects first), in the
  // same commit, so nothing typed can be lost; the restore keeps this email only when the
  // saved form has none, so a saved address still wins.
  useEffect(() => {
    if (raffleClaim || email) return;
    const saved = readLastAuthEmail();
    if (saved) updateEmail(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const validRole = ROLE_OPTIONS.find((r) => r.value === userType)?.value;
  const selectedRoleValue = selectedRole && ROLE_OPTIONS.some((r) => r.value === selectedRole) ? selectedRole : null;

  // "What do you do?": a multi-select with Dancer on. The choice is only committed
  // to the form (and the URL) on Continue, so the pre-selection does not skip the
  // step the way a stored role would. The single role committed is the older
  // `user_type` (organiser when Organiser is ticked, else dancer); the full list
  // rides to /auth/callback beside it and only changes where the account lands.
  // Teacher claim link (switch on): a sign-up returning to /claim/teacher-link/<token> starts with Teacher ticked too.
  // Claim anyone (switch on): it starts with the profile's own roles instead, once the peek answers.
  // The person's own ticks and unticks on this link are kept for the tab (reload, Back, Create account
  // again), so the peek's roles never re-add a role they unticked.
  const claimToken = CLAIM_ANYONE_ENABLED ? claimLinkToken(explicitReturnTo) : null;
  const [claimChoice, setClaimChoice] = useState<ClaimRoleChoice>(() =>
    claimToken ? readClaimRoleChoice(claimToken) : EMPTY_CLAIM_CHOICE,
  );
  const claimRolesTouched = useRef(claimChoice);
  const saveClaimChoice = (next: ClaimRoleChoice) => {
    claimRolesTouched.current = next;
    setClaimChoice(next);
    if (claimToken) writeClaimRoleChoice(claimToken, next);
  };
  const [rolesDraft, setRolesDraft] = useState<SignupRole[]>(() => {
    const start = storedRoles ?? initialClaimSignupRoles(initialSignupRoles(selectedRoleValue ?? validRole), explicitReturnTo, {
      claimAnyone: CLAIM_ANYONE_ENABLED,
      teacherClaimSignup: TEACHER_CLAIM_SIGNUP_ENABLED,
    });
    return claimToken ? applyClaimRoleChoice(start, null, claimChoice) : start;
  });
  // While the peek loads, Continue (and Send) wait, so no role set is stored before it answers; a tick
  // made meanwhile is kept and merged. A peek that fails or takes over 6 s leaves the ticks as they are.
  // Pending is worked out from the current returnTo: held only while THIS link's peek has not settled.
  const [settledClaimToken, setSettledClaimToken] = useState<string | null>(null);
  useEffect(() => {
    if (!claimToken) return;
    let settled = false;
    const giveUp = window.setTimeout(() => { settled = true; setSettledClaimToken(claimToken); }, 6000);
    void loadClaimSignupRoles(explicitReturnTo, peekClaimLink).then((claimRoles) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(giveUp);
      setRolesDraft((current) => applyClaimRoleChoice(current, claimRoles, claimRolesTouched.current));
      setSettledClaimToken(claimToken);
    });
    return () => { settled = true; window.clearTimeout(giveUp); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- claimToken is derived from explicitReturnTo
  }, [claimToken]);
  // A confirmed set (stored on Continue) is never held: after a reload the peek cannot change it.
  const rolesHeld = claimToken !== null && !confirmedClaimRoles(claimChoice) && settledClaimToken !== claimToken;
  // A claim link always shows "What do you do?" until Continue there, even when a role is stored on the phone.
  const claimRoleStepDue = claimToken !== null && !claimChoice.confirmed;

  useEffect(() => {
    if (validRole && validRole !== selectedRole) {
      setRole(validRole as EntryRole);
      localStorage.setItem("profile_entry_role", validRole as EntryRole);
    }
  }, [validRole, selectedRole, setRole]);

  useEffect(() => {
    trackAnalyticsEvent("auth_viewed", { mode: mode === "signin" ? "signin" : "signup", source: "auth_page" });
  }, [mode]);

  // M15: the details step is left only by its Continue, never the moment its
  // third field is filled. A form that arrives already filled starts past it.
  const [detailsDone, setDetailsDone] = useState(() => getNextStep(formState) === "email");
  const resolvedStep = getNextStep(formState);
  const autoStep: SignupStep = claimRoleStepDue ? "role" : resolvedStep === "email" && !detailsDone ? "details" : resolvedStep;
  const activeStep = manualStep ?? autoStep;
  const activeStepIndex = getStepIndex(activeStep);
  const progressPercent = mode === "signup" ? Math.round(((activeStepIndex + 1) / SIGNUP_STEPS.length) * 100) : 0;

  useEffect(() => {
    if (manualStep && manualStep === autoStep) {
      setManualStep(null);
    }
  }, [autoStep, manualStep]);

  useEffect(() => {
    if (activeStep === lastStep) return;
    const nextDir = getStepIndex(activeStep) > getStepIndex(lastStep) ? 1 : -1;
    setStepDirection(nextDir);
    setLastStep(activeStep);
  }, [activeStep, lastStep]);

  useEffect(() => {
    trackAuthStep({ step: "auth_view", outcome: "ok" });
  }, []);

  useEffect(() => {
    if (mode === "signin") {
      setAuthNotice(null);
    }
  }, [mode]);

  const signInAuthUrl = `/auth?mode=signin${carriedReturnTo ? `&returnTo=${encodeURIComponent(carriedReturnTo)}` : ""}`;
  const signUpAuthUrl = `/auth?mode=signup${carriedReturnTo ? `&returnTo=${encodeURIComponent(carriedReturnTo)}` : ""}${selectedRoleValue ? `&userType=${encodeURIComponent(selectedRoleValue)}` : ""}`;

  const normalizeEmail = (value: string) =>
    value
      .trim()
      .toLowerCase()
      .replace(/^mailto:/i, "")
      .replace(/^<+|>+$/g, "")
      .replace(/\s+/g, "");

  const isValidEmail = (value: string) =>
    /^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(
      value
    );

  const persistRoleSelection = (role: EntryRole) => {
    localStorage.setItem("profile_entry_role", role);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("userType", role);
    setSearchParams(nextParams, { replace: true });
  };

  const handleRoleContinue = () => {
    if (rolesDraft.length === 0 || rolesHeld) return;
    if (claimToken) saveClaimChoice(confirmClaimRoles(claimRolesTouched.current, rolesDraft));
    const role = signupUserType(rolesDraft);
    setRole(role);
    persistRoleSelection(role);
    setFieldErrors((prev) => ({ ...prev, role: undefined }));
    if (mode === "signup") {
      setManualStep(null);
    }
  };

  // Keeps every other query param (returnTo above all), so the sign-up that
  // follows still ends where the sign-in would have.
  const switchToSignup = (notice: string | null) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("mode", "signup");
    if (selectedRole) {
      nextParams.set("userType", selectedRole);
    }
    setSearchParams(nextParams, { replace: true });
    setStep2Touched(false);
    setManualStep("role");
    setAuthNotice(notice);
  };

  const clearEmailFeedback = () => {
    setFieldErrors((prev) => ({ ...prev, email: undefined, send: undefined, sendInviteOnly: undefined }));
    setRateLimited(false);
  };

  // Resolves with what happened, so the code box can say it (H7) instead of resetting silently.
  // A resend goes to the address the code box shows: after a reload the form is empty, and the
  // account already exists (the first send created it), so the sign-up fields are not re-checked.
  const handleSendMagicLink = async ({ resend = false }: { resend?: boolean } = {}): Promise<ResendOutcome> => {
    const normalizedEmail = normalizeEmail(resend ? codeEmail || email : email);
    if (!isValidEmail(normalizedEmail)) {
      setFieldErrors({ email: "Enter a valid email, like name@example.com." });
      return "failed";
    }
    // Claim anyone: never store a role set the person has not seen, or before the peek has answered.
    if (!poster && !resend && mode === "signup" && (claimRoleStepDue || rolesHeld)) {
      setManualStep("role");
      return "failed";
    }
    if (!poster && !resend && mode === "signup" && !selectedRole) {
      setFieldErrors({ role: "Choose a role to continue." });
      setManualStep("role");
      return "failed";
    }
    if (!poster && !resend && mode === "signup" && (firstNameProblem(firstName, "x") || !cityId || !danceRole)) {
      setStep2Touched(true);
      setFieldErrors({});
      setManualStep("details");
      return "failed";
    }
    // Poster: the claim-link peek holds the send too, so no role set is stored before it answers.
    if (poster && !resend && rolesHeld) return "failed";
    setFieldErrors({});
    const emailUpdate = updateEmail(normalizedEmail);
    if (emailUpdate.changed && !resend) {
      setMagicLinkSent(false);
      setAuthNotice(null);
    }
    // Poster: one send for everyone (an unknown email creates the account), so no account lookup and no switch to Create account.
    if (mode === "signin" && !poster) {
      const lookup = await checkAccountExistsByEmail(normalizedEmail);
      const transition = getEmailLookupTransition({
        lookup,
        currentIntent: "returning",
        fallbackIntent: "returning",
        source: "auth_page",
      });
      transition.analytics.forEach((event) => trackAnalyticsEvent(event.event, event.payload));
      if (transition.nextIntent === "new") {
        switchToSignup(transition.notice || null);
        return "failed";
      }
    }
    const isCreateAccount = mode === "signup";
    const createsUser = poster || isCreateAccount;
    // A resend keeps what the first send stored: after a reload the form is empty and would overwrite the ticks.
    if (resend) {
      /* leave pending_profile_role and PENDING_ROLE_INTENT_KEY as they are */
    } else if (isCreateAccount || (poster && (validRole || keptRoles))) {
      // Poster: a bare /auth sends mode=signin, but a ?userType= link still names the new account's role.
      localStorage.setItem("pending_profile_role", (selectedRole ?? signupUserType(rolesDraft)) as EntryRole);
      localStorage.setItem(PENDING_ROLE_INTENT_KEY, JSON.stringify(rolesDraft));
    } else {
      localStorage.removeItem("pending_profile_role");
      localStorage.removeItem(PENDING_ROLE_INTENT_KEY);
    }
    setIsSubmitting(true);
    try {
      const result = await sendCode({
        email: normalizedEmail,
        createUser: createsUser,
        // No metadata on a resend: the form may be empty after a reload, and GoTrue can rewrite an unconfirmed user's metadata from it.
        data: isCreateAccount && !poster && !resend ? {
          user_type: selectedRole,
          first_name: firstName.trim(),
          city_id: cityId,
          city: cityName, // Retain for debugging/analytics, but city_id is primary
          // The stored value (Leader / Follower / Lead and Follow); /auth/callback
          // writes it to the profile stub with the name and city.
          dance_role: danceRole,
          // "What do you do?" (Dancer / Organiser / Teacher / DJ). Recorded by /auth/callback; grants nothing.
          [ROLE_INTENT_META_KEY]: rolesDraft,
        } : undefined,
      });
      if (result === "sent") {
        setCodeEmail(normalizedEmail);
        setMagicLinkSent(true);
        trackAnalyticsEvent("auth_viewed", { mode: isCreateAccount ? "signup" : "signin", source: "magic_link_sent" });
        return "sent";
      }
      // Sign-in for an email with no account. The pre-lookup above can't catch
      // it (account_exists_by_email is not anon-callable, so it answers
      // "unknown"), and this 422 is the first time we learn it. Move to
      // "Create account" with the email kept instead of a dead-end toast.
      if (result === "no_account") {
        trackAnalyticsEvent("auth_auto_switched_to_signup", { source: "auth_page", reason: "email_not_found" });
        switchToSignup(OTP_NO_ACCOUNT_NOTICE);
        return "failed";
      }
      // Production answers an unlisted sign-up with 403 "Sign-up is limited to
      // approved organisers." -- say so instead of "try again".
      if (result === "invite_only") {
        setFieldErrors({ send: `${SIGNUP_INVITE_ONLY_TITLE}. ${SIGNUP_INVITE_ONLY_DESCRIPTION}`, sendInviteOnly: true });
        return "failed";
      }
      if (result === "rate_limited") {
        setFieldErrors({ send: OTP_RATE_LIMITED_MESSAGE });
        setRateLimited(true);
        return "wait";
      }
      setFieldErrors({
        send: result === "signup_disabled"
          ? poster
            ? "We can't create new accounts right now."
            : "We can't create new accounts right now. If you already have an account, sign in instead."
          : "We couldn't send your email. Please try again in a moment.",
      });
      return "failed";
    } finally {
      setIsSubmitting(false);
    }
  };

  // A verified code leaves a session behind, exactly as the emailed link does.
  // Hand over to /auth/callback so both routes share one post-login resolution
  // (returnTo, pending role, profile stub) instead of a second copy of it here.
  const continueToCallback = () => {
    forgetCodeStep();
    navigate(callbackHref, { replace: true });
  };

  // D8. Sign-UP: the clickwrap under the code box is the consent, recorded once now that a session
  // exists. Sign-IN: an account with no acceptance on file gets the one-tap card first. Neither a
  // failed record nor a failed check holds the person back.
  const [needsAccept, setNeedsAccept] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const handleCodeVerified = async () => {
    // Poster: the line at the send button is the consent for everyone, recorded once now that a session exists.
    // acceptTerms never throws; a failed record is retried by /auth/callback (it sees no marker). No card, no wall.
    if (poster || mode === "signup") {
      // Tell /auth/callback (which records for the e-mailed-link path) that this record already landed.
      if (await acceptTerms()) {
        try { sessionStorage.setItem("terms_recorded_this_signup", "1"); } catch { /* callback records again: harmless */ }
      }
      continueToCallback();
      return;
    }
    if (await hasAcceptedTerms()) {
      continueToCallback();
      return;
    }
    // The code is spent: nothing may reopen its box once the card is up (H8).
    forgetCodeStep();
    setNeedsAccept(true);
  };
  const handleAccept = async () => {
    setAccepting(true);
    await acceptTerms();
    continueToCallback();
  };

  const handleDevQuickLogin = async (destination: string) => {
    setIsSubmitting(true);
    try {
      const { error } = await signInWithDevBypass();
      if (error) throw error;
      navigate(destination);
    } catch (error: any) {
      toast({ title: "Dev quick login unavailable", description: error?.message || DEV_AUTH_BYPASS_HINT, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateRandomDevAccount = async (destination: string, userTypeForAccount?: string) => {
    setIsSubmitting(true);
    try {
      const result = await createRandomDevAccount({
        userType: userTypeForAccount,
        firstName: firstName.trim() || "Dev",
        city: cityName || "London",
      });
      if (result.error) throw new Error(result.error.message);
      toast({ title: "Random test account created", description: `${result.email} / ${result.password}` });
      navigate(destination);
    } catch (error: any) {
      toast({ title: "Could not create random account", description: error?.message || "Please check dev auth settings.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Sign-up's focus bar shows no logo on /auth (FocusHeader), so these two screens draw it.
  const focusLogo = mode === "signup" && !raffleClaim ? (
    <img src={authLogo} alt="Bachata Calendar" loading="eager" className="mx-auto mb-3 w-14 h-14 object-contain" />
  ) : null;

  if (flags.signinDoors) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#f3ecdc]" aria-busy="true" />}>
        <SignInDoor
          place="page"
          title={signInDoorTitle(explicitReturnTo)}
          notice={callbackNotice}
          returnTo={carriedReturnTo}
          surface="auth_page"
          mode={mode}
          // As the poster screen below: only a sign-up address or a ?userType= link names a role.
          signUpRole={mode === "signup" || validRole || keptRoles ? { role: selectedRole ?? signupUserType(rolesDraft), roles: rolesDraft } : null}
          hold={rolesHeld}
          prefill={!raffleClaim}
          inviteHelp={(address) => (
            <>
              <a href={SIGNUP_HELP_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center justify-center text-[13px] font-semibold text-[#161412] underline underline-offset-2">
                Message us on WhatsApp
              </a>
              <RequestAccess initialEmail={address} />
            </>
          )}
          onSent={() => trackAnalyticsEvent("auth_viewed", { mode: mode === "signup" ? "signup" : "signin", source: "magic_link_sent" })}
          onChecking={setDoorChecking}
        />
      </Suspense>
    );
  }

  if (needsAccept) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-background">
        <div className="w-full max-w-md">
          {focusLogo}
          <Card className="shadow-none">
            <CardContent className="pt-6">
              <TermsAcceptCard busy={accepting} onAccept={() => void handleAccept()} />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (magicLinkSent && poster) {
    return (
      <MagicLinkConfirmation
        poster
        email={codeEmail || email}
        onResend={() => handleSendMagicLink({ resend: true })}
        resendError={fieldErrors.send}
        onChangeEmail={() => {
          forgetCodeStep();
          clearEmailFeedback();
          setMagicLinkSent(false);
        }}
        onVerified={handleCodeVerified}
        showConsent
        extraAction={mode === "signin" ? { label: "Continue browsing", onClick: browse } : undefined}
      />
    );
  }

  if (magicLinkSent) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-background">
        <div className="w-full max-w-md">
          {focusLogo}
          <Card className="shadow-none">
            <CardContent className="pt-6">
              <MagicLinkConfirmation
                email={codeEmail || email}
                onResend={() => handleSendMagicLink({ resend: true })}
                resendError={fieldErrors.send}
                onChangeEmail={() => {
                  forgetCodeStep();
                  clearEmailFeedback();
                  setMagicLinkSent(false);
                }}
                onVerified={handleCodeVerified}
                showConsent={mode === "signup"}
                raffleClaim={raffleClaim}
                // Sign-up runs in focus mode: its one exit is "Not now" in the top bar.
                extraAction={mode === "signin" ? { label: "Continue browsing", onClick: browse } : undefined}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const stepLabelIndex = activeStepIndex + 1;

  const primaryButtonClass = "w-full min-h-[48px] rounded-full font-semibold bg-[#ffa600] text-black hover:bg-[#ffa600]/90";
  const sendingText = sendingLabel(stillSending);
  const emailErrorId = "auth-email-error";
  // The invite-only refusal carries the same contact the AuthStepper toast uses.
  const sendError = (
    <>
      <FieldError id={SEND_ERROR_ID} message={fieldErrors.send} />
      {fieldErrors.send && fieldErrors.sendInviteOnly && (
        <a
          href={SIGNUP_HELP_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center text-sm font-medium text-primary underline underline-offset-2"
        >
          Message us on WhatsApp
        </a>
      )}
      {fieldErrors.send && fieldErrors.sendInviteOnly && <RequestAccess initialEmail={email} />}
    </>
  );
  const danceRoleMissing = step2Touched && !danceRole;

  const devTools = (children: ReactNode) =>
    import.meta.env.DEV ? (
      <div className="space-y-2 rounded-lg border border-dashed border-border p-3">
        <p className="text-sm font-medium text-muted-foreground">Dev tools</p>
        {children}
      </div>
    ) : null;

  // Poster (flag on): the email screen of the frozen mockup. Email only; the send creates the account when there is none.
  if (poster) {
    const emailOk = isValidEmail(normalizeEmail(email));
    const inviteOnly = Boolean(fieldErrors.sendInviteOnly);
    const posterError = inviteOnly
      ? "Sign-up is by invite for this email."
      : rateLimited
        ? "Too many emails just now. Wait a few minutes, then try again."
        : fieldErrors.send || fieldErrors.email;
    // The mockup keeps "Send my code" live after the too-many-emails line (it only names the wait); a send inside the wait just gets the same answer.
    const blocked = isSubmitting || !emailOk || rolesHeld;
    const send = () => { if (!blocked) void handleSendMagicLink(); };
    return (
      <PosterFrame
        why={isSubmitting ? "" : !emailOk ? "Enter your email to continue." : ""}
        action={
          <button type="button" className="ap-go" disabled={blocked} onClick={send}>
            {isSubmitting ? sendingText : "Send my code"}
          </button>
        }
      >
        <h1>{posterIntro.title}</h1>
        <p>{posterIntro.sub}</p>
        {callbackNotice && <p role="alert" className="ap-err" data-testid="auth-callback-notice">{callbackNotice}</p>}
        <input
          id={mode === "signin" ? "signin-email" : "signup-email"}
          type="email"
          autoComplete="email"
          enterKeyHint="send"
          placeholder="you@email.com"
          aria-label="Email"
          className="ap-f"
          value={email}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              send();
            }
          }}
          {...invalidProps(emailErrorId, posterError)}
          onChange={(e) => {
            const update = updateEmail(e.target.value);
            clearEmailFeedback();
            if (update.changed) {
              setMagicLinkSent(false);
              setAuthNotice(null);
            }
          }}
        />
        <p className="ap-tc" data-testid="auth-consent">
          By continuing you accept our <a href={TERMS_PATH} target="_blank" rel="noopener noreferrer">Terms</a> and{" "}
          <a href={PRIVACY_PATH} target="_blank" rel="noopener noreferrer">Privacy</a>.
        </p>
        <p id={emailErrorId} role="alert" className="ap-err">{posterError}</p>
        {inviteOnly && (
          <>
            <a href={SIGNUP_HELP_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="ap-o">Message us on WhatsApp</a>
            <RequestAccess initialEmail={email} />
          </>
        )}
      </PosterFrame>
    );
  }

  // v8 (flag on): the neon email screen. Same handlers, validation and consent; look and copy only.
  if (raffleClaim && (mode === "signin" || activeStep === "email")) {
    return (
      <div className="neon" data-testid="neon-auth-email">
        <NeonPhoto />
        <div className="neon-body" style={{ marginTop: 215 }}>
          <h2 className="q">Enter your email</h2>
          <p className="sub">No password. We email you 8 digits code.</p>
          <input
            id={mode === "signin" ? "signin-email" : "signup-email"}
            type="email"
            autoComplete="email"
            enterKeyHint="send"
            placeholder="you@email.com"
            aria-label="Email"
            className="nauth-in"
            value={email}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !isSubmitting) {
                e.preventDefault();
                void handleSendMagicLink();
              }
            }}
            {...invalidProps(emailErrorId, fieldErrors.email)}
            onChange={(e) => {
              const update = updateEmail(e.target.value);
              clearEmailFeedback();
              if (update.changed) {
                setMagicLinkSent(false);
                setAuthNotice(null);
              }
            }}
          />
          <FieldError id={emailErrorId} message={fieldErrors.email} />
          {sendError}
          <p className="nauth-consent" data-testid="auth-consent">
            By continuing you accept our <a href={TERMS_PATH} target="_blank" rel="noopener noreferrer">Terms</a> and{" "}
            <a href={PRIVACY_PATH} target="_blank" rel="noopener noreferrer">Privacy</a>.
          </p>
          <button type="button" className="cta" onClick={() => void handleSendMagicLink()} disabled={isSubmitting}>
            {isSubmitting ? "Sending\u2026" : "Send my code"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <GlobalLayout showSubheader={false} showGradientBg={false}>
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen flex flex-col items-center justify-start pt-[12px] pb-[12px] px-4 bg-background">
      <div className="w-full max-w-md space-y-3">
        {/* Logo + Brand */}
        <div className="flex flex-col items-center gap-1">
          <img
            src={authLogo}
            alt="Bachata Calendar"
            loading="eager"
            fetchPriority="high"
            className="w-[40px] h-[40px] object-contain"
          />
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            {mode === "signin" ? "Welcome back" : "Join the community"}
          </h1>
          {/* Step 1 drops the subtitle so the role list and Continue fit one phone screen (390x640). */}
          {(mode === "signin" || activeStep !== "role") && (
            <p className="text-sm text-muted-foreground text-center">
              {mode === "signin" ? SIGN_IN_SUB : "Three quick steps, then we email you a code."}
            </p>
          )}
        </div>

        {/* Tab toggle */}
        <div className="grid grid-cols-2 gap-1 rounded-full bg-[#212121] p-1">
          <button
            type="button"
            aria-current={mode === "signin" ? "page" : undefined}
            className={`min-h-[44px] rounded-full px-4 py-2 text-[14px] font-medium transition-colors ${
              mode === "signin"
                ? "bg-[#ffa600] text-black"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => navigate(signInAuthUrl)}
          >
            {AUTH_ACTION_LABELS.signin}
          </button>
          <button
            type="button"
            aria-current={mode === "signup" ? "page" : undefined}
            className={`min-h-[44px] rounded-full px-4 py-2 text-[14px] font-medium transition-colors ${
              mode === "signup"
                ? "bg-[#ffa600] text-black"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => navigate(signUpAuthUrl)}
          >
            {AUTH_ACTION_LABELS.signup}
          </button>
        </div>

        {/* Progress bar for signup */}
        {mode === "signup" && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Step {stepLabelIndex} of {SIGNUP_STEPS.length}</span>
              <span>{progressPercent}%</span>
            </div>
            <div
              className="h-1 w-full rounded-full bg-secondary overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPercent}
              aria-label="Sign-up progress"
            >
              <motion.div
                className="h-full rounded-full bg-primary"
                initial={false}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.35, ease: "easeInOut" }}
              />
            </div>
          </div>
        )}

        {callbackNotice && (
          <div
            role="alert"
            data-testid="auth-callback-notice"
            className="flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 text-amber-300" />
            <p>{callbackNotice}</p>
          </div>
        )}

        {authNotice && (
          <div role="status" className="flex items-start gap-3 rounded-xl border bg-secondary px-3 py-3 text-sm">
            <AlertCircle className="mt-0.5 h-4 w-4 text-primary" aria-hidden="true" />
            <div>
              <p className="font-medium">No account found</p>
              <p className="text-sm text-muted-foreground">{authNotice}</p>
            </div>
          </div>
        )}

        {mode === "signin" ? (
          /* --- SIGN IN --- */
          <Card className="shadow-none">
            <CardHeader className="space-y-1 p-3 pb-3">
              <CardTitle className="text-lg">Sign in</CardTitle>
              <p className="text-sm text-muted-foreground">Enter your email and we&rsquo;ll send you a link and a code.</p>
            </CardHeader>
            <CardContent className="space-y-3 p-3 pt-0">
              <div className="space-y-2">
                <Label htmlFor="signin-email" className="text-[14px] font-medium">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                  <Input
                    id="signin-email"
                    type="email"
                    autoComplete="email"
                    enterKeyHint="send"
                    placeholder="you@example.com"
                    className="h-[48px] min-h-[48px] rounded-[10px] pl-10 text-[16px] md:text-[16px] focus-visible:ring-[#ffa600]"
                    value={email}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !isSubmitting) {
                        e.preventDefault();
                        void handleSendMagicLink();
                      }
                    }}
                    {...invalidProps(emailErrorId, fieldErrors.email)}
                    onChange={(e) => {
                      const update = updateEmail(e.target.value);
                      clearEmailFeedback();
                      if (update.changed) {
                        setMagicLinkSent(false);
                        setAuthNotice(null);
                      }
                    }}
                  />
                </div>
                <FieldError id={emailErrorId} message={fieldErrors.email} />
              </div>
              <Button
                className={primaryButtonClass}
                onClick={() => void handleSendMagicLink()}
                disabled={isSubmitting}
              >
                {isSubmitting ? sendingText : callbackNotice && callbackError === "expired" ? "Send a new link" : "Email me a sign-in link"}
              </Button>
              {sendError}
              <Button type="button" variant="ghost" className="w-full min-h-[44px] text-muted-foreground" onClick={() => navigate(signUpAuthUrl)}>
                New here? Create an account
              </Button>
              {devTools(
                <>
                  <Button variant="outline" className="w-full min-h-[44px]" onClick={() => void handleCreateRandomDevAccount(returnTo)} disabled={isSubmitting}>
                    Instant dev login (random account)
                  </Button>
                  <Button variant="ghost" className="w-full min-h-[44px] text-muted-foreground" onClick={() => void handleDevQuickLogin(returnTo)} disabled={isSubmitting}>
                    Dev login (env credentials)
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        ) : (
          /* --- SIGN UP WIZARD --- */
          <Card className="shadow-none overflow-hidden">
            <AnimatePresence mode="wait" custom={stepDirection}>
              {activeStep === "role" && (
                <motion.div
                  key="step1"
                  custom={stepDirection}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                >
                  <EmberWorld className="space-y-[12px] p-[12px]" data-testid="signup-roles-step">
                    <div className="space-y-[4px]">
                      <h2 className="text-[20px] font-bold text-[var(--fg)]">What do you do?</h2>
                      <p className="text-[15px] text-[var(--mut)]">Choose all that fit. You can change this later.</p>
                    </div>
                    <div role="group" aria-label="What do you do?" className="space-y-[8px]">
                      {SIGNUP_ROLE_OPTIONS.map((role) => {
                        const Icon = SIGNUP_ROLE_ICONS[role.value];
                        const isActive = rolesDraft.includes(role.value);
                        return (
                          <button
                            key={role.value}
                            type="button"
                            title={role.description}
                            aria-description={role.description}
                            className={`min-h-[48px] w-full rounded-[var(--r-card)] border px-[12px] py-[6px] text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffa600] ${
                              isActive ? "border-[#ffa600] bg-[#121212]" : "border-[#333] bg-[#121212]"
                            }`}
                            aria-pressed={isActive}
                            onClick={() => {
                              if (claimToken) saveClaimChoice(recordClaimRoleTap(claimRolesTouched.current, role.value, isActive));
                              setRolesDraft((current) => toggleSignupRole(current, role.value));
                              setFieldErrors((prev) => ({ ...prev, role: undefined }));
                            }}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[10px] bg-[#212121] ${isActive ? "text-white" : "text-[#ababab]"}`}>
                                <Icon className="w-4 h-4" aria-hidden="true" />
                              </div>
                              <p className="min-w-0 flex-1 text-[16px] font-semibold text-[var(--fg)]">{role.label}</p>
                              <span
                                className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] border ${isActive ? "border-[#ffa600] bg-[#ffa600] text-black" : "border-[#333]"}`}
                                aria-hidden="true"
                              >
                                {isActive && <Check className="h-4 w-4" />}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <FieldError id="auth-role-error" message={fieldErrors.role} />
                    <div className="space-y-[8px]">
                      <PrimaryButton
                        className="h-[48px] rounded-full bg-[#ffa600] text-black"
                        onClick={handleRoleContinue}
                        disabled={rolesDraft.length === 0 || rolesHeld}
                        aria-busy={rolesHeld || undefined}
                        aria-describedby={rolesDraft.length === 0 ? "auth-roles-required" : rolesHeld ? "auth-roles-loading" : undefined}
                      >
                        Continue
                      </PrimaryButton>
                      {rolesHeld && rolesDraft.length > 0 && (
                        <p id="auth-roles-loading" className="text-center text-[13px] text-[var(--mut)]">Checking your link&hellip;</p>
                      )}
                      {rolesDraft.length === 0 && (
                        <p id="auth-roles-required" className="text-center text-[13px] text-[var(--mut)]">{SIGNUP_ROLES_REQUIRED_ERROR}</p>
                      )}
                    </div>
                  </EmberWorld>
                </motion.div>
              )}

              {activeStep === "details" && (
                <motion.div
                  key="step2"
                  custom={stepDirection}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                >
                  <CardHeader className="space-y-1 p-3 pb-3">
                    <CardTitle className="text-lg">A little about you</CardTitle>
                    <p className="text-sm text-muted-foreground">Three quick things and we&rsquo;re done.</p>
                  </CardHeader>
                  <CardContent className="space-y-3 p-3 pt-0">
                    <div className="space-y-2">
                      <Label htmlFor="signup-firstname" className="text-[14px] font-medium">First name</Label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                        <Input
                          id="signup-firstname"
                          type="text"
                          autoComplete="given-name"
                          placeholder="Your first name"
                          className="h-[48px] min-h-[48px] rounded-[10px] pl-10 text-[16px] md:text-[16px] focus-visible:ring-[#ffa600]"
                          value={firstName}
                          {...invalidProps("signup-firstname-error", step2Touched && firstNameProblem(firstName, "First name is required.") ? "x" : undefined)}
                          onChange={(e) => {
                            setFirstName(e.target.value);
                            if (step2Touched) setStep2Touched(false);
                          }}
                        />
                      </div>
                      <FieldError id="signup-firstname-error" message={step2Touched ? firstNameProblem(firstName, "First name is required.") ?? undefined : undefined} />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="signup-city" className="text-[14px] font-medium">City</Label>
                      <div>
                        <CityPicker
                          id="signup-city"
                          anyCity={isTeacherRoleSignupOn() && rolesDraft.includes("teacher")}
                          value={cityId}
                          onChange={(id, obj) => {
                            setCityId(id);
                            setCityName(obj?.name || "");
                            if (step2Touched) setStep2Touched(false);
                          }}
                          placeholder="Select your city&hellip;"
                          className="min-h-[48px] rounded-[10px] text-[16px]"
                        />
                      </div>
                      <FieldError id="signup-city-error" message={step2Touched && !cityId ? "City is required." : undefined} />
                      {/* Audit M28: the same link and prefill as the dancer setup and Edit city fields. */}
                      <p className="text-sm text-muted-foreground">
                        City not in the list?{" "}
                        <a
                          href={dancerMessageUsUrl(ADD_CITY_MESSAGE)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center underline underline-offset-2"
                        >
                          Message us to add your city
                        </a>
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p id="signup-dance-role-label" className="text-[14px] font-medium">Dance role</p>
                      <DanceRolePicker
                        labelId="signup-dance-role-label"
                        errorId="signup-dance-role-error"
                        invalid={danceRoleMissing}
                        value={danceRole}
                        onChange={(value) => setDanceRole(value)}
                      />
                      <FieldError id="signup-dance-role-error" message={danceRoleMissing ? DANCE_ROLE_REQUIRED_ERROR : undefined} />
                    </div>

                    <div className="flex gap-2 pt-1">
                      <Button variant="ghost" className="flex-1 min-h-[44px] rounded-full text-muted-foreground" onClick={() => setManualStep(getPreviousStep(activeStep))}>
                        <ArrowLeft className="w-4 h-4 mr-1" aria-hidden="true" /> Back
                      </Button>
                      <Button
                        className="flex-1 min-h-[48px] rounded-full font-semibold bg-[#ffa600] text-black hover:bg-[#ffa600]/90"
                        onClick={() => {
                          setStep2Touched(true);
                          if (!firstNameProblem(firstName, "x") && cityId && danceRole) {
                            setDetailsDone(true);
                            setManualStep(null);
                          }
                        }}
                      >
                        Continue
                      </Button>
                    </div>
                  </CardContent>
                </motion.div>
              )}

              {activeStep === "email" && (
                <motion.div
                  key="step3"
                  custom={stepDirection}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                >
                  <CardHeader className="space-y-1 p-3 pb-3">
                    <CardTitle className="text-lg">Last step &mdash; your email</CardTitle>
                    <p className="text-sm text-muted-foreground">We&rsquo;ll email you a link and a code to sign in.</p>
                  </CardHeader>
                  <CardContent className="space-y-3 p-3 pt-0">
                    <div className="space-y-2">
                      <Label htmlFor="signup-email" className="text-[14px] font-medium">Email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                        <Input
                          id="signup-email"
                          type="email"
                          autoComplete="email"
                          enterKeyHint="send"
                          placeholder="you@example.com"
                          className="h-[48px] min-h-[48px] rounded-[10px] pl-10 text-[16px] md:text-[16px] focus-visible:ring-[#ffa600]"
                          value={email}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !isSubmitting) {
                              e.preventDefault();
                              void handleSendMagicLink();
                            }
                          }}
                          {...invalidProps(emailErrorId, fieldErrors.email)}
                          onChange={(e) => {
                            const update = updateEmail(e.target.value);
                            clearEmailFeedback();
                            if (update.changed) {
                              setMagicLinkSent(false);
                              setAuthNotice(null);
                            }
                          }}
                        />
                      </div>
                      <FieldError id={emailErrorId} message={fieldErrors.email} />
                    </div>

                    {/* M7: the clickwrap sits where the account is created, worded for the button that does it. */}
                    <ConsentLine lead="By tapping Email me a link you agree to our" />

                    <div className="flex gap-2 pt-1">
                      <Button variant="ghost" className="flex-1 min-h-[44px] rounded-full text-muted-foreground" onClick={() => setManualStep(getPreviousStep(activeStep))}>
                        <ArrowLeft className="w-4 h-4 mr-1" aria-hidden="true" /> Back
                      </Button>
                      <Button
                        className="flex-1 min-h-[48px] rounded-full font-semibold bg-[#ffa600] text-black hover:bg-[#ffa600]/90"
                        onClick={() => void handleSendMagicLink()}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? sendingText : "Email me a link"}
                      </Button>
                    </div>
                    {sendError}

                    {devTools(
                      <Button variant="outline" className="w-full min-h-[44px]" onClick={() => void handleCreateRandomDevAccount("/profile", selectedRoleValue || undefined)} disabled={isSubmitting}>
                        Instant dev login
                      </Button>
                    )}
                  </CardContent>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        )}

        {/* Sign-up runs in focus mode: its one exit is "Not now" in the top bar. */}
        {mode === "signin" && (
          <Button variant="ghost" className="w-full min-h-[44px] rounded-full text-muted-foreground" onClick={browse}>
            Continue browsing
          </Button>
        )}
      </div>
    </div>
    </MotionConfig>
    </GlobalLayout>
  );
};

const Auth = () => (
  <AuthFormProvider>
    <AuthContent />
  </AuthFormProvider>
);

export default Auth;
