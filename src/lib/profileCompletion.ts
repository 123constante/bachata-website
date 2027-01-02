import {
  eventReturnBridgeHref,
  eventSignupQuestionsActive,
  photoOnly,
  publicPhotoDoor,
  sanitizeReturnTo,
} from "@/lib/authRouting";
import { NO_PROFILE_MESSAGE, dancerMessageUsUrl } from "@/lib/contactLinks";
import { isAccountPath } from "@/lib/accountRouting";
import { firstNameProblem, firstNameState } from "@/modules/dancer-app/firstNameRule";

/**
 * "Is this person's dancer profile finished?" -- the ONE client mapping of that
 * fact. The Finish-your-profile screen, the site-wide reminder banner and the
 * party-rating gate all read it from here, so they cannot disagree.
 *
 * The definition is the server's: `profile_complete_v1(uuid)` (admin
 * 20261109950000) = first_name, based_city_id, dance_role and avatar_url all
 * non-empty after trimming. The boolean comes from that RPC; the list of WHICH
 * fields are missing is re-derived here only to know what to ask for.
 *
 * The profile id is `_my_dancer_profile_id_v1()` (a linked admin-made profile
 * through claimed_by, else the caller's own row), never assumed to be
 * auth.uid() -- see useProfileCompletion.
 */

export type ProfileField = "first_name" | "based_city_id" | "dance_role" | "avatar_url";

export const PROFILE_FIELDS: readonly ProfileField[] = ["first_name", "based_city_id", "dance_role", "avatar_url"];

export const PROFILE_FIELD_LABEL: Record<ProfileField, string> = {
  first_name: "first name",
  based_city_id: "city",
  dance_role: "dance role",
  avatar_url: "photo",
};

export type ProfileRow = Partial<Record<ProfileField, string | null>>;

/** Mirrors profile_complete_v1: a value counts only when it is non-empty after trimming. No row = all missing.
 *  A first name counts only when the one first-name rule passes, so a short saved name is asked again. */
export const missingProfileFields = (row: ProfileRow | null | undefined): ProfileField[] => {
  if (!row) return [...PROFILE_FIELDS];
  return PROFILE_FIELDS.filter((field) => {
    const value = row[field];
    if (typeof value !== "string" || !value.trim()) return true;
    return field === "first_name" && firstNameProblem(value) !== null;
  });
};

/** A first name is saved but has under 3 letters. */
export const isSavedNameTooShort = (name: string | null | undefined): boolean => firstNameState(name ?? "").kind === "short";

export type ProfileCompletionStatus =
  | "signed_out"
  | "loading"
  | "complete"
  | "incomplete"
  /** Signed in, but `_my_dancer_profile_id_v1` found no dancer profile -- nothing the person can fill in. */
  | "no_profile"
  /** The check itself failed. Every surface fails OPEN: no banner, rating not blocked. */
  | "error";

export type ProfileCompletion = {
  status: ProfileCompletionStatus;
  missing: ProfileField[];
  profileId: string | null;
};

/** The shared fact. Banner shown, rating blocked and screen-has-work are all exactly this. */
export const needsFinishing = (c: Pick<ProfileCompletion, "status">): boolean =>
  c.status === "incomplete" || c.status === "no_profile";

/** "photo", "dance role and photo", "first name, city and photo". */
export const listFieldLabels = (fields: readonly ProfileField[]): string => {
  const labels = fields.map((f) => PROFILE_FIELD_LABEL[f]);
  if (labels.length <= 1) return labels.join("");
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
};

/**
 * What the person's completeness IS, in words -- the ONE function every surface
 * that states it uses: the dancer home (/account), the organiser home's
 * "Finish your dancer profile" row, the Finish screen, the reminder banner and
 * the rating card's gate reason (ratingGate). So they cannot disagree about a
 * profile. `reason` has no full stop (the rating card adds one); `text` is the
 * sentence. `unknown` (loading, failed, signed out) says nothing: no screen
 * claims a fact it does not have.
 */
export type CompletenessFact = {
  kind: "complete" | "incomplete" | "no_profile" | "unknown";
  missing: ProfileField[];
  reason: string;
  text: string;
};

export const RATE_BLOCKED_REASON = "Finish your profile to rate";
const PROFILE_COMPLETE_TEXT = "Your profile is complete. You can rate parties now.";
const NO_PROFILE_REASON = "Your account has no dancer profile yet, so it can\u2019t rate";
const NO_PROFILE_TEXT =
  "Your account does not have a dancer profile yet. Message us and we\u2019ll set one up for you.";

export const completenessFact = (c: Pick<ProfileCompletion, "status" | "missing">): CompletenessFact => {
  if (c.status === "incomplete") {
    // An empty list only happens when the server refused a vote that this cached
    // answer thought complete (profileGateValue.refusedGateFor): no fields to name.
    const reason = c.missing.length > 0 ? `Add your ${listFieldLabels(c.missing)} to rate parties` : RATE_BLOCKED_REASON;
    return { kind: "incomplete", missing: [...c.missing], reason, text: `${reason}.` };
  }
  if (c.status === "no_profile") return { kind: "no_profile", missing: [...PROFILE_FIELDS], reason: NO_PROFILE_REASON, text: NO_PROFILE_TEXT };
  if (c.status === "complete") return { kind: "complete", missing: [], reason: "", text: PROFILE_COMPLETE_TEXT };
  return { kind: "unknown", missing: [], reason: "", text: "" };
};

/** "Still to add: city, dance role, photo." -- every field named, in profile order. "" when nothing is missing. */
export const stillToAddText = (missing: readonly ProfileField[]): string =>
  missing.length > 0 ? `Still to add: ${missing.map((f) => PROFILE_FIELD_LABEL[f]).join(", ")}.` : "";

/**
 * The Finish screen's own line, from the ONE completeness fact. Never says
 * "Saved" for a profile that is not complete: a partial save says what is left.
 */
export const finishScreenNotice = (
  c: Pick<ProfileCompletion, "status" | "missing">,
  justSaved: boolean,
): string => {
  const prefix = justSaved ? "Saved. " : "";
  if (c.status === "incomplete") return `${prefix}${stillToAddText(c.missing) || "Your profile is not complete yet."}`;
  if (c.status === "complete") return justSaved ? "Saved." : PROFILE_COMPLETE_TEXT;
  if (c.status === "no_profile") return NO_PROFILE_TEXT;
  return justSaved ? "Saved. We couldn\u2019t re-check your profile just now \u2014 reload this page to see what is left." : "";
};

export const FINISH_PROFILE_PATH = "/finish-profile";

/** P629: an event's own address forwards /finish-profile to www, so a way back asked for there rides
 *  along as the /event-return bridge (a relative path, so /finish-profile and /app/welcome carry it).
 *  Anywhere else, or with the bridge off, the path comes back unchanged. */
const backFromWww = (path: string): string => {
  if (!eventSignupQuestionsActive() || typeof window === "undefined") return path;
  return eventReturnBridgeHref(`${window.location.origin}${path}`) ?? path;
};

/** Who tapped the button on the Dancers page's "You are not on this page yet" card (this tab only). */
const FIXING_FROM_CARD_KEY = "bc-not-listed-fixing";
export const markFixingFromCard = (userId: string): void => {
  try { window.sessionStorage.setItem(FIXING_FROM_CARD_KEY, userId); } catch { /* blocked storage: no "Saved" line */ }
};
export const isFixingFromCard = (userId: string | null | undefined): boolean => {
  try { return Boolean(userId) && window.sessionStorage.getItem(FIXING_FROM_CARD_KEY) === userId; } catch { return false; }
};
export const clearFixingFromCard = (): void => {
  try { window.sessionStorage.removeItem(FIXING_FROM_CARD_KEY); } catch { /* nothing was kept */ }
};

const NEW_ACCOUNT_MS = 24 * 60 * 60 * 1000;

/** Finishing for the Dancers page: only the missing required answers, then back there. A brand-new account that did not
 *  tap the card is still signing up (AuthCallback carries the page they came from), so it keeps every sign-up question. */
export const asksRequiredOnly = (returnTo: string | null | undefined, user: { id: string; created_at?: string } | null | undefined): boolean => {
  if (!user || !isDancersPath((returnTo ?? "").split(/[?#]/, 1)[0])) return false;
  const madeAt = Date.parse(user.created_at ?? "");
  return isFixingFromCard(user.id) || !(Date.now() - madeAt < NEW_ACCOUNT_MS);
};

export const finishProfileHref = (returnTo?: string | null): string => {
  const safe = sanitizeReturnTo(returnTo ?? null, { exclude: FINISH_PROFILE_PATH });
  return safe ? `${FINISH_PROFILE_PATH}?returnTo=${encodeURIComponent(backFromWww(safe))}` : FINISH_PROFILE_PATH;
};

/** Where an unfinished dancer on a public page finishes: the photo screen when only the photo is missing and the dancer
 *  area is open to them, else the Finish screen. Not known yet = not open. */
export const finishDoorHref = (missing: readonly ProfileField[], returnTo?: string | null, areaAllowed = false): string =>
  (photoOnly(missing) ? publicPhotoDoor(returnTo, areaAllowed) : null) ?? finishProfileHref(returnTo);

export const NO_PROFILE_CONTACT_LABEL = "Message us on WhatsApp";
// The dancer prefill (lib/contactLinks), never the organiser "list my events" one (audit H6).
export const NO_PROFILE_CONTACT_URL = dancerMessageUsUrl(NO_PROFILE_MESSAGE);

// One flat shape, not a union on `allowed`: this repo compiles without
// strictNullChecks, where a boolean discriminant does not narrow.
// `setUp`: no dancer profile at all, so the screen shows the set-up card instead of a link.
export type RatingGate = { allowed: boolean; reason: string; linkLabel: string; href: string; setUp: boolean };

const RATING_ALLOWED: RatingGate = { allowed: true, reason: "", linkLabel: "", href: "", setUp: false };

/** Rating tiles: disabled WITH a reason and a way forward whenever needsFinishing. */
export const ratingGate = (c: ProfileCompletion, returnTo?: string, areaAllowed = false): RatingGate => {
  if (c.status === "incomplete") {
    return { allowed: false, reason: completenessFact(c).reason, linkLabel: "Finish your profile", href: finishDoorHref(c.missing, returnTo, areaAllowed), setUp: false };
  }
  if (c.status === "no_profile") {
    return { allowed: false, reason: completenessFact(c).reason, linkLabel: "", href: "", setUp: true };
  }
  return RATING_ALLOWED;
};

/** What ProfileCompletionChrome publishes to the rating card (ProfileGateContext in hooks/useAuth). */
export const profileGateValue = (
  c: ProfileCompletion,
  areaAllowed = false,
): {
  status: ProfileCompletionStatus;
  missing: readonly ProfileField[];
  areaAllowed: boolean;
  gateFor: (returnTo: string) => RatingGate;
  refusedGateFor: (returnTo: string) => RatingGate;
} => ({
  status: c.status,
  // The fields themselves, so a reader (the Going lock) never parses the reason text.
  missing: c.missing,
  areaAllowed,
  gateFor: (returnTo: string) => ratingGate(c, returnTo, areaAllowed),
  // The server refused the vote for an incomplete profile (it can know before this
  // cached answer does): the SAME gate as "incomplete", whatever this copy says.
  refusedGateFor: (returnTo: string) =>
    ratingGate({ status: "incomplete", missing: c.missing, profileId: c.profileId }, returnTo, areaAllowed),
});

export type BannerModel = {
  title: string;
  body: string;
  cta: { kind: "link"; label: string; href: string } | { kind: "external"; label: string; href: string };
};

// The account pages state the fact themselves (the dancer home's line, the organiser
// home's row) and the organiser frame covers the banner anyway: one copy per screen.
// /app is the dancer area (modules/dancer-app): it has its own onboarding, so the reminder banner never draws over it.
const isDancersPath = (pathname: string): boolean => /^\/dancers\/?$/i.test(pathname);
const BANNER_HIDDEN_ON = (pathname: string) =>
  // The Dancers page says it itself (community-page/ListedSlot). A dancer's own page (/dancers/x) keeps the banner.
  isDancersPath(pathname) ||
  pathname === FINISH_PROFILE_PATH ||
  pathname === "/auth" ||
  pathname.startsWith("/auth/") ||
  isAccountPath(pathname) ||
  pathname.toLowerCase() === "/app" ||
  pathname.toLowerCase().startsWith("/app/") ||
  // Adding a course: signing in half way must not leave it for the profile.
  pathname === "/add-course" ||
  // The teacher way in is a full drawn page with its own one job.
  pathname === "/teach" ||
  pathname.startsWith("/teach/") ||
  pathname.startsWith("/teacher-claim/") ||
  // One link per person: its own screens ask for what is missing, after the claim.
  pathname.startsWith("/claim/person/") ||
  // The ambassador queue is the job on that page; reviewing needs no dancer profile.
  pathname === "/ambassador" ||
  // The join journey asks for the same four details on its About step; one button for one job.
  pathname.startsWith("/invite/") ||
  pathname.startsWith("/ambassador/");

/** The reminder banner. `dismissed` is per page view; it never outlives a navigation. */
export const bannerModel = (
  c: ProfileCompletion,
  opts: { dismissed: boolean; pathname: string; returnTo?: string },
): BannerModel | null => {
  if (!needsFinishing(c) || opts.dismissed || BANNER_HIDDEN_ON(opts.pathname)) return null;
  if (c.status === "no_profile") {
    return {
      title: "Your dancer profile is missing",
      body: completenessFact(c).text,
      cta: { kind: "external", label: NO_PROFILE_CONTACT_LABEL, href: NO_PROFILE_CONTACT_URL },
    };
  }
  return {
    title: "Finish your profile",
    body: completenessFact(c).text,
    cta: { kind: "link", label: "Finish profile", href: finishProfileHref(opts.returnTo ?? opts.pathname) },
  };
};

export type FinishScreenMode =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "done" }
  | { kind: "no_profile" }
  | { kind: "form"; fields: ProfileField[] };

export const finishScreenMode = (c: ProfileCompletion): FinishScreenMode => {
  switch (c.status) {
    case "incomplete":
      return { kind: "form", fields: c.missing };
    case "no_profile":
      return { kind: "no_profile" };
    case "loading":
    case "signed_out":
      return { kind: "loading" };
    case "error":
      return { kind: "error" };
    default:
      return { kind: "done" };
  }
};

// The session flags live in lib/auth-otp-routing (import-free, shared with the
// sign-up path and /auth/callback); re-exported so every surface reads this module.
export {
  POST_LOGIN_PROMPT_KEY,
  SKIP_FINISH_PROFILE_KEY,
  armPostLoginPrompt,
  clearPostLoginPrompt,
  isFinishProfileSkipped,
  isPostLoginPromptArmed,
  skipFinishProfileForSession,
} from "@/lib/auth-otp-routing";

export type PostLoginDecision = "none" | "wait" | "redirect" | "clear";

/** Right after sign-in, once: hop to the Finish screen if there is something to finish. */
export const postLoginDecision = (input: {
  pending: boolean;
  skipped: boolean;
  status: ProfileCompletionStatus;
  pathname: string;
}): PostLoginDecision => {
  if (!input.pending) return "none";
  // A course being added is finished first: the question waits for the next page.
  if (input.pathname === "/auth" || input.pathname.startsWith("/auth/") || input.pathname === "/add-course") return "wait";
  if (input.status === "loading" || input.status === "signed_out") return "wait";
  if (input.skipped || input.pathname === FINISH_PROFILE_PATH) return "clear";
  return needsFinishing(input) ? "redirect" : "clear";
};

/**
 * The /account dashboard completion score: the SAME five steps, in the same
 * order and with the same tests, as main's DancerDashboard (before Going P2).
 *
 * Step 3 ("activity") was main's "has any night in my list". Main read it from
 * the retired attendance list (going OR interested); here it reads
 * the viewer's nights from get_my_going_v1 (upcoming + past), the one going
 * list the Website keeps. While the going switch is off that read never runs,
 * so the step is not met -- exactly what main showed a dancer with no rows.
 * Oracle: tests/client/dancerCompletion.test.ts runs main's code over every shape.
 */
export type CompletionProfile = {
  first_name?: string | null;
  based_city_id?: string | null;
  photo_url?: string | null;
  looking_for_partner?: boolean | null;
  dance_role?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  whatsapp?: string | null;
  website?: string | null;
} | null | undefined;

export type DancerCompletion = {
  hasIdentity: boolean;
  hasMedia: boolean;
  hasActivity: boolean;
  hasEngagement: boolean;
  hasSocial: boolean;
  count: number;
  total: number;
  percent: number;
};

export const dancerCompletion = (profile: CompletionProfile, nightsInMyList: number): DancerCompletion => {
  const hasIdentity = Boolean(profile?.first_name?.trim()) && Boolean(profile?.based_city_id);
  const hasMedia = Boolean(profile?.photo_url?.trim());
  const hasActivity = nightsInMyList > 0;
  const hasEngagement = Boolean(profile?.looking_for_partner) || Boolean(profile?.dance_role);
  const hasSocial = Boolean(profile?.instagram || profile?.facebook || profile?.whatsapp || profile?.website);
  const steps = [hasIdentity, hasMedia, hasActivity, hasEngagement, hasSocial];
  const count = steps.filter(Boolean).length;
  return {
    hasIdentity,
    hasMedia,
    hasActivity,
    hasEngagement,
    hasSocial,
    count,
    total: steps.length,
    percent: Math.round((count / steps.length) * 100),
  };
};
