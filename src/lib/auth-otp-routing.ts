// Pure auth-routing decisions for the magic-link flow, kept out of the page
// components so they can be unit-tested without a Supabase client.
import { isDoorReturnTo } from "./doorLink";
import { WHATSAPP_GET_LISTED_URL, dancerMessageUsUrl } from "@/lib/contactLinks";
import { AREA_PATHS } from "@/lib/areaPaths";
import { P3_START_PATH } from "@/lib/p3StartPath";
import { flags } from "@/lib/featureFlags";
import { ADD_EVENTS_PATH, appWelcomeHref, hasOrganiserIntent, isOrganiserDoorReturnTo, isOrganiserTakeoverReturnTo, signInLanding, type SidesFacts, type SignInLanding } from "@/lib/accountRouting";

// Shown when sign-in mode discovers the email has no account (Lever 2 walk B3).
/**
 * Digits in the emailed sign-in code. Must equal Supabase auth
 * `mailer_otp_length` (production: 8). Single source: the code box, its
 * labels and the tests all derive from this.
 */
export const OTP_CODE_LENGTH = 8;

/**
 * Seconds before "Resend code" works again. Supabase refuses a second send to
 * the same address inside its per-address interval (default 60 s), so a shorter
 * cooldown only offers a button that fails (audit H7). One value for every code box.
 */
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
// How long an emailed sign-in code works (Supabase Auth "Email OTP expiration"; the hosted default is
// 3600 s). The code screen tells "wrong" from "run out" by the time since the code was sent, not by the
// error code: GoTrue answers a wrong code AND an expired one with the same "Token has expired or is
// invalid" (often code otp_expired), so trusting the code would never count a wrong try (review F5).
// If the project setting is shorter, a truly run-out code reads as wrong and the 3-try limit still
// ends at "Send a new code"; it never reads a wrong code as run out inside this window.
export const OTP_LIFETIME_SECONDS = 3600;

/** Supabase's 429 (`over_email_send_rate_limit`, "For security purposes..."). */
export function isOtpRateLimitedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { status, code, message } = error as { status?: unknown; code?: unknown; message?: unknown };
  const text = typeof message === "string" ? message.toLowerCase() : "";
  return status === 429 || code === "over_email_send_rate_limit" || text.includes("rate limit") || text.includes("for security purposes");
}

/** Said under the code box (or the e-mail form) when a send was refused as too soon. */
export const OTP_RATE_LIMITED_MESSAGE = "We sent you a code a moment ago. Wait a minute, then try again.";

// The one WhatsApp number, with a prefill that fits a person signing up (not the
// organiser "list my events" one): derived from the shared link, never a 2nd copy.
export const whatsAppWith = (text: string) => `${WHATSAPP_GET_LISTED_URL.split("?")[0]}?text=${encodeURIComponent(text)}`;
export const SIGNUP_HELP_WHATSAPP_URL = whatsAppWith("Hi! I'm trying to create an account on Bachata Calendar.");

export const OTP_NO_ACCOUNT_NOTICE = "No account for this email yet. Create one to continue.";

// signInWithOtp({ shouldCreateUser: false }) for an email with no account
// answers 422 { code: "otp_disabled", message: "Signups not allowed for otp" }.
// That is the ONLY reliable "no account" signal on the sign-in path:
// account_exists_by_email is deliberately not anon-callable (no email
// enumeration), so the pre-lookup always answers "unknown". Match the code
// first and the message as a fallback for older auth servers that omit it.
export function isOtpSignupDisabledError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  if (code === "otp_disabled") return true;
  const text = typeof message === "string" ? message.toLowerCase() : "";
  return text.includes("signups not allowed") || text.includes("signup not allowed");
}

// The Before User Created hook refuses an unlisted email on the create-account
// path with HTTP 403 "Sign-up is limited to approved organisers.". Only a
// create attempt can be an allowlist refusal -- a 403 on the login path
// (shouldCreateUser false) is something else and keeps the generic copy.
// Neutral copy (audit M18): the person refused is usually a dancer, not an organiser.
export const SIGNUP_INVITE_ONLY_TITLE = "We can't create an account for this email yet";
export const SIGNUP_INVITE_ONLY_DESCRIPTION =
  "New accounts are open to invited people for now. Message us and we'll add your email, then try again.";

export function isSignupAllowlistRefusal(error: unknown, shouldCreateUser: boolean): boolean {
  if (!shouldCreateUser || !error || typeof error !== "object") return false;
  const { status, message } = error as { status?: unknown; message?: unknown };
  const text = typeof message === "string" ? message.toLowerCase() : "";
  return text.includes("limited to approved organisers") || status === 403;
}

// Should the callback send the user back to the page that sent them to /auth?
// A sign-in always does. A sign-up historically did not (it went on to the
// create-<role>-profile pages), but with organiser self-serve on those pages
// are retired and the destination is /account, so a brand-new organiser who
// came from "Sign in to claim" must land back on the claim card instead.
// W2 walk fix 7: an ORGANISER sign-up whose returnTo is a plain public browse
// page (it tapped Sign in on /parties, an event, a landing page) lands on the
// organiser onboarding instead, or it never reaches /account/o. A returnTo that
// IS the task is kept: a claim (?claim=1, or an organiser page, where the claim
// card lives), an invite, or a signed-in screen (/account, /app, /finish-profile).
export function shouldHonorReturnTo(input: {
  returnTo: string | null;
  isSignupFlow: boolean;
  organiserSelfServe: boolean;
  /** The sign-up chose Organiser (or its legacy role says organiser). */
  organiserSignup?: boolean;
}): boolean {
  if (!input.returnTo) return false;
  if (!input.isSignupFlow) return true;
  // A ticket buyer's sign-up returns to their tickets whatever the organiser flag says. Exact paths only.
  if (isBuyerTicketsReturnTo(input.returnTo)) return true;
  // A door invite link or a seat-only door (organiser R4 slice a) is the whole task: a new account comes back to it whatever the flags.
  if (isDoorReturnTo(input.returnTo)) return true;
  // The organiser front door: its set-up waits on this phone, so the emailed link always comes back to it.
  // So do a sent page link and a page someone signed in to claim, while the front door is on.
  if (isOrganiserTakeoverReturnTo(input.returnTo)) return true;
  if (!input.organiserSelfServe) return false;
  return !input.organiserSignup || isTaskReturnTo(input.returnTo);
}

// The buyer's tickets screens (MY_TICKETS_ACCOUNT_PATH / the dancer app Tickets tab). Exact match only, no query.
const BUYER_TICKETS_RETURN_TOS = ["/account/my-tickets", "/app/tickets"];
const isBuyerTicketsReturnTo = (returnTo: string): boolean => BUYER_TICKETS_RETURN_TOS.includes(returnTo);

// The task path itself and anything under it.
// /door: a door invite link (organiser R4 slice a) and a door-seat holder's door screen.
const TASK_PATHS = ["/invite", "/account", "/app", "/finish-profile", "/door"];
// Only UNDER it: /organisers/<page> holds the claim card; /organisers alone is the browse directory.
// /join/class/<code> (class invite) and /claim/<token> (claim, teacher claim, teacher link) are tasks too.
const TASK_PREFIXES = ["/organisers/", "/join/class/", "/claim/"];

/** A returnTo that carries a task (claim, invite, a signed-in screen), not just a page someone was browsing. */
export function isTaskReturnTo(returnTo: string): boolean {
  const [beforeHash] = returnTo.split("#", 1);
  const [path, query = ""] = beforeHash.split("?");
  if (query.split("&").includes("claim=1")) return true;
  const p = path.toLowerCase();
  if (isOrganiserDoorReturnTo(p)) return true;
  if (p.startsWith("/t/") && isDoorReturnTo(p)) return true; // a ticket link: a new sign-up that times out still lands on it
  return TASK_PATHS.some((t) => p === t || p.startsWith(`${t}/`)) || TASK_PREFIXES.some((t) => p.startsWith(t) && p.length > t.length);
}

// The Get paid start path (organiser Get paid link, agreed with part A). The
// literal lives ONCE here; the sign-in link's returnTo and the invite's
// `next=get-paid` Done landing both build it with getPaidStartPath. It is under
// /account, so isTaskReturnTo already keeps it on every sign-in and sign-up.
export const GET_PAID_START_PATH = "/account/p3/get-paid";

export function getPaidStartPath(organiserId: string): string {
  return `${GET_PAID_START_PATH}?o=${encodeURIComponent(organiserId)}`;
}

// Arc 1 flow 9a: the ONE sub line under "Welcome back" on every sign-in visit
// (plain, with a returnTo, after a bounced link, from the Join tab): a new phone
// or an ended session is the same person, and the account holds their pages.
export const SIGN_IN_SUB = "Sign in with the email you used before.";

// What /auth shows after /auth/callback bounced the visitor back with
// `callbackError` (Lever 2 walk S5: an expired magic link used to land on the
// plain sign-in form with no explanation). Unknown reasons show nothing.
export function callbackErrorCopy(reason: string | null): string | null {
  switch (reason) {
    // Arc 1 flow 9b: shorter words, the same three reasons ("run out" covers an
    // expired and an already-used link alike).
    case "expired":
      return "That sign-in link has run out. Enter your email and we will send a new one.";
    case "invalid":
      return "That sign-in link did not work. Enter your email and we will send a new one.";
    case "timeout":
      return "Signing in took too long. Enter your email and we will send a new one.";
    case "manual":
      return "To sign in, enter your email and we'll send you a link.";
    default:
      return null;
  }
}

// Where the callback lands a user who has no returnTo (honoured or pending).
// Owner workflow 2026-10-15: every sign-in, and a dancer sign-up, goes to
// /account/continue (CONTINUE_AS_PATH in lib/accountRouting, asserted equal in
// accountSidesRouting.test.ts; restated because this module is import-free).
// That page reads the person's sides -- their organisers, then their dancer
// profile -- and goes straight to the only one, or shows "Continue as...".
// A sign-UP for an organiser-type role still goes to the organiser onboarding,
// exactly as before. Judged on the sign-up, not the role alone: an existing
// account whose metadata says "organiser" signs in to the chooser too.
// The create-organiser/videographer pages were retired 2026-09-12 (no route: a 404), so with the
// flag off every role lands on home, as a dancer does.

export const SIGNED_IN_LANDING_PATH = "/account/continue";

// F4 (owner decision 2026-10-29): where a brand-new organiser (no organiser
// membership -- organiser_home_v1 reads entity_members -- so no page) lands:
// P3's Welcome while the P3 area is live (organiserP3 AND organiserSelfServe,
// the pair AnimatedRoutes mounts /account/p3/* on), else R1's organiser home,
// exactly as before. The ONE answer: a sign-up reads it in landingPathAfterAuth
// below, a sign-in on /account/continue (ContinueAsPage -> signInLanding's
// newOrganiserTo). It lives here, not in lib/accountPaths (lib-event-rules, on
// every first load), so the mapping stays off /app. Paths restated (import-free); asserted equal to
// P3_PATHS.start and ORGANISER_HOME_PATH in newOrganiserLanding.test.ts.
export { P3_START_PATH };
const R1_ORGANISER_HOME_PATH = "/account/o";
// The front door on (flags.organiserDoor): the door, whether or not P3 is live.
export const newOrganiserLanding = (p3Live: boolean): string => flags.organiserDoor ? ADD_EVENTS_PATH : (p3Live ? P3_START_PATH : R1_ORGANISER_HOME_PATH);

// Owner decision 2026-10-30 (brief p3-landing-welcome): while P3 is live, R1's organiser home
// (/account/o) hands a person with NO page -- waiting on an open access request or not -- to P3's
// Welcome. Every way into /account/o (/account, the dancer home's and Options' organiser links,
// R1's Done -> Home, the dancer-first gate's returnTo) then ends there. null = R1 Home stays (P3 off,
// any page, or the home read not in yet / failed). Read by modules/organiser/home (R1 Home).
export const organiserHomeHandoff = (p3Live: boolean, organiserCount: number | null | undefined): string | null =>
  p3Live && organiserCount === 0 ? newOrganiserLanding(true) : null;

// Where /account/continue sends a sign-in: lib/accountRouting signInLanding, with F4's new-organiser
// landing, plus ONE rule of its own (owner decision 2026-10-30): while P3 is live, a finished dancer
// with no page who is waiting on an open access request lands on P3's Welcome, not the dancer app.
// With P3 off it is signInLanding exactly as before. The rule lives here, not in signInLanding:
// lib/accountRouting is on /app's first load, this module is not.
// Door on, only user_type "organiser" is organiser intent (review 3574 N2): a teacher, dj or vendor account takes the
// switch-off path, old landing included.
export type ContinueFacts = SidesFacts & { userType?: unknown };
/** A teacher, dj or vendor account: organiser-type for the old routing, not for the door. */
export const isOtherOrganiserRole = (userType: unknown): boolean =>
  hasOrganiserIntent(userType) && (userType as string).trim().toLowerCase() !== "organiser";
export const continueAsLanding = (f: ContinueFacts, p3Live: boolean): SignInLanding => {
  const otherRole = !!f.organiserIntent && isOtherOrganiserRole(f.userType);
  const landing = (live: boolean) => otherRole ? (live ? P3_START_PATH : R1_ORGANISER_HOME_PATH) : newOrganiserLanding(live);
  if (flags.organiserDoor && !otherRole) {
    // Known to have no page: an organiser sign-up, or someone waiting on a request, opens the door with no dancer
    // questions first. Pages not read yet, or a failed read: signInLanding below waits or falls back, never a guess.
    const noPage = !f.deletion && Array.isArray(f.organisers) && f.organisers.length === 0;
    if (noPage && !f.organiserIntent && f.openRequestCount === undefined) return { kind: 'wait' };
    // No dancer row at all: an admin keeps the site home, as today (signInLanding).
    const settled = f.dancer === 'no_profile' ? f.isAdmin === false : f.dancer !== 'loading';
    if (noPage && settled && (f.organiserIntent || (f.openRequestCount ?? 0) > 0)) return { kind: 'go', to: ADD_EVENTS_PATH };
    return signInLanding(f, null);
  }
  // Owner decision 2026-10-30 (review r1 F2): an UNFINISHED dancer with no page who is waiting on an
  // open request finishes the dancer profile first, then lands on P3's Welcome (not the dancer app).
  const waiting = p3Live && !f.deletion && (f.dancer === 'complete' || (f.dancer === 'incomplete' && f.areaAllowed === true)) && f.areaAllowed !== undefined && Array.isArray(f.organisers) && f.organisers.length === 0;
  if (waiting && f.openRequestCount === undefined) return { kind: 'wait' };
  if (waiting && (f.openRequestCount ?? 0) > 0) return { kind: 'go', to: f.dancer === 'incomplete' ? appWelcomeHref(landing(true)) : landing(true) };
  return signInLanding({ ...f, newOrganiserTo: landing(p3Live) }, null);
};

/**
 * Does this sign-in end at the organiser front door? Then the callback asks no dancer questions first. True for the door's
 * own addresses, and (switch on) for an organiser sign-up that carries no other task (an invite, a claim) to go back to.
 */
export const headsForOrganiserDoor = (returnTo: string | null, organiserSignup: boolean): boolean =>
  isOrganiserTakeoverReturnTo(returnTo) || (flags.organiserDoor && organiserSignup && !(returnTo && isTaskReturnTo(returnTo)));

export function normalizeLandingRole(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const role = raw.trim().toLowerCase();
  return role || null;
}

export function landingPathAfterAuth(input: {
  organiserSelfServe: boolean;
  /** flags.organiserP3: with self-serve on too, a new organiser lands on P3's Welcome (F4). */
  organiserP3?: boolean;
  role: string | null;
  isSignup?: boolean;
}): string {
  const { organiserSelfServe, organiserP3 = false, role, isSignup = false } = input;
  if (flags.organiserDoor && isSignup && role === "organiser") return ADD_EVENTS_PATH;
  if (!organiserSelfServe) {
    // /profile was unrouted 2026-09-12 (a 404 straight after sign-in); home, as for a dancer.
    return "/";
  }
  // A non-dancer sign-up meant to set up an organiser: to the organiser
  // onboarding. Dancer first: /account/o's DancerProfileGate sends a new account
  // on to /finish-profile?returnTo=/account/o (DancerFirstGate.matrix.test.tsx).
  if (isSignup && role && role !== "dancer") return newOrganiserLanding(organiserSelfServe && organiserP3);
  return SIGNED_IN_LANDING_PATH;
}

// ---- "What do you do?" at sign-up (people arc B-WEB4) -----------------------
// The sign-up multi-select. What is chosen rides to /auth/callback the way the
// sign-up's other answers do (sign-up metadata, plus this browser's storage for
// the typed-code path), is recorded ONCE there with set_my_role_intent_v1, and
// changes only where the new account lands. Choosing Organiser grants nothing
// (C12: an organiser is a person with an owner/manager seat).

/** The values account_role_intent admits, in screen order. */
export type SignupRole = "dancer" | "organiser" | "teacher" | "dj";

export const SIGNUP_ROLE_OPTIONS: readonly { value: SignupRole; label: string; description: string }[] = [
  { value: "dancer", label: "Dancer", description: "I go to classes, socials and festivals" },
  { value: "organiser", label: "Organiser", description: "I run events, socials or a school" },
  { value: "teacher", label: "Teacher", description: "I teach classes or workshops" },
  { value: "dj", label: "DJ", description: "I play music at events" },
];

/** Dancer is on by default. */
export const DEFAULT_SIGNUP_ROLES: readonly SignupRole[] = ["dancer"];

/** The reason under the disabled Continue when nothing is chosen. */
export const SIGNUP_ROLES_REQUIRED_ERROR = "Choose at least one";

const SIGNUP_ROLE_ORDER = SIGNUP_ROLE_OPTIONS.map((o) => o.value);

/** Known values only, once each, in screen order. Not a list, or nothing known in it: null. */
export const parseSignupRoles = (raw: unknown): SignupRole[] | null => {
  if (!Array.isArray(raw)) return null;
  const roles = SIGNUP_ROLE_ORDER.filter((v) => raw.includes(v));
  return roles.length > 0 ? roles : null;
};

/**
 * A sign-up whose returnTo is a teacher claim link (teacherLinkReturnTo in
 * modules/teacher-claim/teacherAdminClaimApi.ts: /claim/teacher-link/<token>).
 */
export const isTeacherClaimReturnTo = (returnTo: string | null | undefined): boolean =>
  !!returnTo && /^\/claim\/teacher-link\/[^/?#]+$/.test(returnTo.split(/[?#]/, 1)[0]);

/** The same roles with Teacher ticked as well, in the on-screen order. */
export const withTeacherRole = (roles: readonly SignupRole[]): SignupRole[] =>
  SIGNUP_ROLE_ORDER.filter((v) => v === "teacher" || roles.includes(v));

/** The token of a claim-link returnTo (/claim/teacher-link/<token>), else null. */
export const claimLinkToken = (returnTo: string | null | undefined): string | null => {
  if (!isTeacherClaimReturnTo(returnTo)) return null;
  const token = (returnTo as string).split(/[?#]/, 1)[0].split("/")[3];
  try {
    return decodeURIComponent(token);
  } catch {
    return token;
  }
};

const CLAIM_ROLE_TO_SIGNUP: Record<string, SignupRole> = { teaching: "teacher", djing: "dj", dancing: "dancer" };

/** The same roles plus the claimed profile's own (teaching, djing, dancing), in the on-screen order. */
export const withClaimRoles = (roles: readonly SignupRole[], claimRoles: readonly string[]): SignupRole[] => {
  const extra = claimRoles.map((r) => CLAIM_ROLE_TO_SIGNUP[r]).filter(Boolean);
  return SIGNUP_ROLE_ORDER.filter((v) => roles.includes(v) || extra.includes(v));
};

/**
 * The person's own changes to a claim-link sign-up's ticks: roles they ticked, roles they unticked, and
 * whether they pressed Continue on "What do you do?". Kept per link for this tab (sessionStorage), so a
 * reload, Back, or Create account again never re-adds a role they unticked.
 * `roles` is the set shown when they pressed Continue (kept up to date by later taps): once confirmed,
 * it IS the ticks, whatever the peek says or however late it answers. Confirmed always means non-empty.
 */
export type ClaimRoleChoice = { added: SignupRole[]; removed: SignupRole[]; confirmed: boolean; roles?: SignupRole[] };
export const EMPTY_CLAIM_CHOICE: ClaimRoleChoice = { added: [], removed: [], confirmed: false };

/** The confirmed role set, or null while none is confirmed (never an empty set). */
export const confirmedClaimRoles = (choice: ClaimRoleChoice): SignupRole[] | null =>
  choice.confirmed && choice.roles && choice.roles.length > 0 ? [...choice.roles] : null;

/** Continue on "What do you do?": stores the shown set. An empty set is not a confirmation. */
export const confirmClaimRoles = (choice: ClaimRoleChoice, shown: readonly SignupRole[]): ClaimRoleChoice => {
  const roles = SIGNUP_ROLE_ORDER.filter((r) => shown.includes(r));
  return roles.length > 0 ? { ...choice, confirmed: true, roles } : { ...choice, confirmed: false };
};
const CLAIM_CHOICE_KEY = "claim_signup_roles_v1";

const signupRoleList = (value: unknown): SignupRole[] =>
  Array.isArray(value) ? SIGNUP_ROLE_ORDER.filter((r) => value.includes(r)) : [];

/** The stored choice for this link's token; another link's (or none, or unreadable) = empty. */
export const readClaimRoleChoice = (token: string): ClaimRoleChoice => {
  try {
    const raw = JSON.parse(sessionStorage.getItem(CLAIM_CHOICE_KEY) ?? "null") as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object" || raw.token !== token) return EMPTY_CLAIM_CHOICE;
    const base = { added: signupRoleList(raw.added), removed: signupRoleList(raw.removed) };
    const roles = signupRoleList(raw.roles);
    // A confirmation without a stored set (older or empty) is not one: "What do you do?" shows again.
    return raw.confirmed === true && roles.length > 0 ? { ...base, confirmed: true, roles } : { ...base, confirmed: false };
  } catch {
    return EMPTY_CLAIM_CHOICE;
  }
};

export const writeClaimRoleChoice = (token: string, choice: ClaimRoleChoice): void => {
  try {
    sessionStorage.setItem(CLAIM_CHOICE_KEY, JSON.stringify({ token, ...choice }));
  } catch {
    /* storage blocked: the choice lasts this mount only */
  }
};

/** Records one tap on a role: the last tap on a role wins (ticked = added, unticked = removed). */
export const recordClaimRoleTap = (choice: ClaimRoleChoice, role: SignupRole, wasTicked: boolean): ClaimRoleChoice => {
  const without = (list: readonly SignupRole[]) => list.filter((r) => r !== role);
  const plus = (list: readonly SignupRole[]) => SIGNUP_ROLE_ORDER.filter((r) => r === role || list.includes(r));
  const next = wasTicked
    ? { ...choice, added: without(choice.added), removed: plus(choice.removed) }
    : { ...choice, added: plus(choice.added), removed: without(choice.removed) };
  // After Continue the stored set follows the tap; emptied, it is no longer a confirmation.
  const confirmed = confirmedClaimRoles(choice);
  return confirmed ? confirmClaimRoles(next, wasTicked ? without(confirmed) : plus(confirmed)) : next;
};

/**
 * The ticks: what is shown now, plus the profile's own roles (once the peek answers; null = none),
 * plus what the person ticked, minus what they unticked. Safe to apply more than once.
 * Once a set is confirmed, the ticks are exactly that set: the peek (late, failed or answered) never changes it.
 */
export const applyClaimRoleChoice = (
  current: readonly SignupRole[],
  claimRoles: readonly string[] | null,
  choice: ClaimRoleChoice,
): SignupRole[] =>
  confirmedClaimRoles(choice) ??
  withClaimRoles([...current, ...choice.added], claimRoles ?? []).filter((r) => !choice.removed.includes(r));

/**
 * The roles a claim-link sign-up starts with before any peek. Claim-anyone on: the plain default
 * (the profile's own roles are added once the peek answers). Off: exactly the older behaviour.
 */
export const initialClaimSignupRoles = (
  base: readonly SignupRole[],
  returnTo: string | null | undefined,
  switches: { claimAnyone: boolean; teacherClaimSignup: boolean },
): SignupRole[] => {
  if (!isTeacherClaimReturnTo(returnTo) || switches.claimAnyone) return [...base];
  return switches.teacherClaimSignup ? withTeacherRole(base) : [...base];
};

/**
 * The claimed profile's roles for a claim-link sign-up: null when the returnTo is not a claim link
 * (no peek is made), the link is not open, or the peek fails. Never throws.
 */
export const loadClaimSignupRoles = async (
  returnTo: string | null | undefined,
  peek: (token: string) => Promise<{ status: string; roles: readonly string[] }>,
): Promise<string[] | null> => {
  const token = claimLinkToken(returnTo);
  if (!token) return null;
  try {
    const answer = await peek(token);
    return answer.status === "open" ? [...answer.roles] : null;
  } catch {
    return null;
  }
};

export const toggleSignupRole = (roles: readonly SignupRole[], role: SignupRole): SignupRole[] =>
  SIGNUP_ROLE_ORDER.filter((v) => (v === role ? !roles.includes(v) : roles.includes(v)));

/**
 * The single sign-up `user_type` the older routing reads (hasOrganiserIntent, landingPathAfterAuth):
 * organiser when Organiser is ticked, else dancer. Teacher and DJ land by the roles, not by this.
 */
export const signupUserType = (roles: readonly SignupRole[]): "organiser" | "dancer" =>
  roles.includes("organiser") ? "organiser" : "dancer";

/** Where the chosen roles wait for /auth/callback in this browser (the typed-code path never reads metadata first). */
export const PENDING_ROLE_INTENT_KEY = "pending_role_intent";
/** The sign-up metadata key that carries them through the e-mailed link. */
export const ROLE_INTENT_META_KEY = "role_intent";

/** The roles a sign-up chose: this browser's stash first, then the metadata. Both are user-shaped input. */
export const readSignupRoles = (stored: string | null, meta: unknown): SignupRole[] | null => {
  let fromStore: SignupRole[] | null = null;
  if (stored) {
    try {
      fromStore = parseSignupRoles(JSON.parse(stored));
    } catch {
      fromStore = null;
    }
  }
  return fromStore ?? parseSignupRoles(meta);
};

export const SET_MY_ROLE_INTENT_RPC = "set_my_role_intent_v1";

/** set_my_role_intent_v1 answers my_role_intent_v1() plus `changed`; anything without a roles list is a failure. */
export const parseRoleIntentResult = (data: unknown): boolean =>
  !!data && typeof data === "object" && Array.isArray((data as { roles?: unknown }).roles);

/** organiser_home_v1 lists the organisers the person holds an owner/manager seat on. Unreadable: null. */
export const holdsSeatFromOrganiserHome = (data: unknown): boolean | null => {
  if (!data || typeof data !== "object") return null;
  const organisers = (data as { organisers?: unknown }).organisers;
  return Array.isArray(organisers) ? organisers.length > 0 : null;
};

/** Teacher or DJ chosen: the only choices that move the landing or show the "Already listed?" step. */
export const choseTeacherOrDj = (roles: readonly SignupRole[] | null): boolean =>
  !!roles && (roles.includes("teacher") || roles.includes("dj"));

/**
 * Where a sign-up lands once no returnTo was honoured (a returnTo is decided
 * before this and always wins). `todays` is the landing it got before the
 * multi-select: the organiser home after a claim, else landingPathAfterAuth
 * (an Organiser-only sign-up keeps its create/ask-for-a-page path there).
 * Organiser chosen (alone or with Teacher/DJ) keeps today's landing: organiser setup first (P488,
 * owner decision), so callers must pass the organiser setup as `todays` then.
 * An organiser seat keeps today's landing; else Teacher; else DJ; else today's.
 * An unknown seat (the read failed) also keeps today's: never a guess.
 */
export const signupIntentLanding = (input: {
  roles: readonly SignupRole[] | null;
  holdsOrganiserSeat: boolean | null;
  todays: string;
}): string => {
  const { roles, holdsOrganiserSeat, todays } = input;
  if (!roles || holdsOrganiserSeat !== false) return todays;
  const signupIntentOrganiser = roles.includes("organiser");
  if (signupIntentOrganiser) return todays;
  if (roles.includes("teacher")) return AREA_PATHS.teacher;
  if (roles.includes("dj")) return AREA_PATHS.dj;
  return todays;
};

/**
 * C13: before landing, one "Already listed?" screen -- Teacher or DJ chosen and
 * the dancer claim found NO person for this email. Never after a claim that
 * linked a record, and not when the claim could not tell (unavailable, ambiguous).
 */
export const showsAlreadyListedStep = (input: { roles: readonly SignupRole[] | null; claimStatus: string }): boolean =>
  choseTeacherOrDj(input.roles) && input.claimStatus === "no_match";

export const ALREADY_LISTED_TITLE = "Already listed on Bachata Calendar?";
export const ALREADY_LISTED_BODY =
  "If you teach or DJ at events we list, you may already have a profile here. Ask us and we'll link it to your account.";
export const ALREADY_LISTED_LINK_LABEL = "Ask us to link your profile";
export const ALREADY_LISTED_URL = dancerMessageUsUrl(
  "Hi! I've just made a Bachata Calendar account and I think I'm already listed. Please can you link my profile?",
);

/**
 * Sign-up poster (flags.dancerSignupPoster): the callback cannot show "Already listed?" (the roles are
 * picked later, on step 1), so it leaves this per-account sessionStorage mark when the dancer claim
 * found no person for the email. Step 1 offers the link while the mark is set and Teacher or DJ is ticked.
 */
export const alreadyListedMarkKey = (userId: string): string => `poster_already_listed_v1:${userId}`;

/**
 * Sign-up poster: "in the questions, not yet left" for this account (localStorage, so a new tab keeps it).
 * Set while the questions run, cleared on leaving them. A reload or return with nothing left to ask shows the
 * finished screen (and its Teacher/DJ landing) instead of leaving at once.
 */
export const posterInFlowMarkKey = (userId: string): string => `poster_in_flow_v1:${userId}`;

// ---- Sign-up profile data + the post-login Finish-your-profile prompt --------
// Shared by both sign-up screens, /auth/callback and /finish-profile. It lives
// in THIS module (import-free, already its own chunk on /auth/callback) because
// a module of its own was one more first-load request there
// (perf-budgets.json chunk ratchet).

/**
 * Dance role -- the values `dancer_profiles_dance_role_check` admits, read off
 * prod (2026-10-10): NULL, 'Leader', 'Follower', 'Lead and Follow'. The labels
 * are the site's existing badge words (PARTNER_ROLE_OPTIONS in
 * components/profile/dancerConstants: Leader / Follower / Both); what is SENT
 * is always the stored spelling, so nothing depends on the server's
 * normalize_dance_role mapping "Both".
 */
export type DanceRoleValue = "Leader" | "Follower" | "Lead and Follow";

export const DANCE_ROLE_OPTIONS: readonly { value: DanceRoleValue; label: string }[] = [
  { value: "Leader", label: "Leader" },
  { value: "Follower", label: "Follower" },
  { value: "Lead and Follow", label: "Both" },
];

/** What a stored dance_role reads as on screen: the picker's own label. An unknown value shows as stored. */
export const danceRoleLabel = (value: string): string => DANCE_ROLE_OPTIONS.find((o) => o.value === value)?.label ?? value;

export const isDanceRoleValue = (value: unknown): value is DanceRoleValue =>
  typeof value === "string" && DANCE_ROLE_OPTIONS.some((o) => o.value === value);

export const DANCE_ROLE_REQUIRED_ERROR = "Choose your dance role.";

// ---- Session flags ---------------------------------------------------------
// sessionStorage, not localStorage: "Skip for now" lasts the browser session,
// and the post-login prompt belongs to one sign-in.

/** Set by a successful sign-in; consumed by the one hop to the Finish screen. */
export const POST_LOGIN_PROMPT_KEY = "finish_profile_prompt_pending";
/** Set by "Skip for now". Stops the hop for the session; the banner stays. */
export const SKIP_FINISH_PROFILE_KEY = "finish_profile_skipped";

const readFlag = (key: string): boolean => {
  try {
    return sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};
const writeFlag = (key: string, on: boolean) => {
  try {
    if (on) sessionStorage.setItem(key, "1");
    else sessionStorage.removeItem(key);
  } catch {
    /* storage blocked: the banner still offers the screen */
  }
};

/**
 * Is this the account's FIRST sign-in? The hop to /finish-profile is armed only
 * then (owner decision 2026-10-10: "shown ONCE right after first login, then only
 * the banner"); every later sign-in gets the banner alone.
 *
 * Read off the session's own user object, no table: the first sign-in is the one
 * that confirms the email, so email_confirmed_at and last_sign_in_at are the same
 * moment (seconds apart). A later sign-in moves last_sign_in_at on. A user object
 * that has not recorded any sign-in yet is the first one. When it cannot be told
 * (no confirmation stamp, unparseable values) the answer is no: the banner still
 * offers the screen, and re-hopping a returning user is the failure being fixed.
 * Known miss: an account pre-confirmed when it was created gets the banner, not
 * the hop, on its first sign-in.
 */
const FIRST_SIGN_IN_WINDOW_MS = 60_000;

export const isFirstSignIn = (
  user: { email_confirmed_at?: string | null; last_sign_in_at?: string | null } | null | undefined,
): boolean => {
  if (!user?.email_confirmed_at) return false;
  const confirmed = Date.parse(user.email_confirmed_at);
  if (Number.isNaN(confirmed)) return false;
  if (!user.last_sign_in_at) return true;
  const lastSignIn = Date.parse(user.last_sign_in_at);
  if (Number.isNaN(lastSignIn)) return false;
  return Math.abs(lastSignIn - confirmed) <= FIRST_SIGN_IN_WINDOW_MS;
};

export const armPostLoginPrompt = () => writeFlag(POST_LOGIN_PROMPT_KEY, true);
export const clearPostLoginPrompt = () => writeFlag(POST_LOGIN_PROMPT_KEY, false);
export const isPostLoginPromptArmed = () => readFlag(POST_LOGIN_PROMPT_KEY);
export const skipFinishProfileForSession = () => writeFlag(SKIP_FINISH_PROFILE_KEY, true);
export const isFinishProfileSkipped = () => readFlag(SKIP_FINISH_PROFILE_KEY);
