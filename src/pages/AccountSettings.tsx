import { Component, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import GlobalLayout from "@/components/layout/GlobalLayout";
import { Skeleton } from "@/components/ui/skeleton";
import { GhostButton, PrimaryButton, SheetView } from "@/modules/organiser/ui";
import { AccountShell } from "@/modules/areas/shared/AccountShell";
import { PAGE_TITLE } from "@/modules/areas/shared/typeScale";
import { EmailText } from "@/components/account/EmailText";
import { DeleteSteps, SettingsDeleteCard, type DeleteStepNo, type DeleteStepsProps, type ReasonId } from "@/components/account/DeleteSteps";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { useAuth } from "@/hooks/useAuth";
import { useNoindexMeta } from "@/hooks/useNoindexMeta";
import { useMyProfileVisibility } from "@/hooks/useMyProfileVisibility";
import { getSupabase } from "@/integrations/supabase/getSupabase";
import { buildBreadcrumbs } from "@/lib/breadcrumbs";
import { isPlausibleEmail } from "@/modules/organiser/shared/emailShape";
import {
  APP_OPTIONS_PATH,
  BACK_TO_OPTIONS_LABEL,
  canConfirmErase,
  isFromApp,
  withFromApp,
  downloadAccountExport,
  eraseAccount,
  eraseCheckFact,
  fetchEraseCheck,
  setProfileDisabled,
  type DeleteRefusalCode,
  type EraseBlocker,
} from "@/lib/accountSettings";
import { ACCOUNT_CONTACT_EMAIL, DELETE_UNCONFIRMED, OTHER_DEVICES_NOT_SIGNED_OUT, deleteRefusalMessage } from "@/lib/accountDeletionCopy";
import { toast } from "@/hooks/use-toast";
import { SIGN_OUT_FAILED, useSignOutToHome } from "@/components/account/profiles/signOutToHome";
import { flags } from "@/lib/featureFlags";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { DANCER_LAYOUT_C_ENABLED } from "@/modules/dancer-app/screens/home/layoutCFlag";
import { ACCOUNT_SETTINGS_LABEL, HIDDEN_STATE_LINE, SHOW_AGAIN_LABEL } from "@/lib/accountRouting";
import { MY_DANCER_SUMMARY_ROOT } from "@/lib/myPersona";
import { trackAuthStep, type AuthFunnelCall } from "@/lib/trackAuthStep";

/**
 * /account/settings, /account/settings/ownership, /account/settings/delete.
 *
 * Deliberately NOT behind the dancer-first gate: a person with an unfinished (or no)
 * dancer profile must still be able to sign out, hide the profile or delete the
 * account. lib/accountRouting isDancerGatedPath leaves these paths open.
 */

const PILL =
  "inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--r-ctl)] bg-[var(--btn)] px-[16px] text-[14px] font-semibold text-[var(--btnfg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] disabled:border-transparent disabled:bg-[var(--card2)] disabled:text-[var(--mut)]";
const OUTLINE =
  "inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--r-ctl)] border border-[var(--line)] px-[16px] text-[14px] font-semibold text-[var(--fg)] disabled:border-transparent disabled:bg-[var(--card2)] disabled:text-[var(--mut)]";
const CARD = "space-y-[8px] rounded-[var(--r-card)] border border-[var(--line)] bg-[var(--card)] p-[16px]";
const NOTE = "text-[13px] text-[var(--mut)]";
const ERR = "text-[13px] text-[var(--danger)]";

const SETTINGS_PATH = "/account/settings";
/** Old address of the delete step (audit M21): it now opens the delete view itself, so old links still work. */
const OWNERSHIP_PATH = "/account/settings/ownership";
const DELETE_PATH = "/account/settings/delete";
const DELETED_PATH = "/account/deleted";

type View = "home" | "ownership" | "delete";

/** Came from the dancer app (`?from=app`, audit M4): keep that context on every in-settings link. */
const useFromApp = () => isFromApp(useLocation().search);

function Section({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) {
  return (
    <section className={CARD} data-testid={testId}>
      <h2 className="text-[15px] font-semibold text-[var(--fg)]">{title}</h2>
      {children}
    </section>
  );
}

/** Instant JSON download of the person's own data (client-side Blob). One reading for the settings button and the delete steps. */
function useAccountExport() {
  const [state, setState] = useState<DeleteStepsProps["exporting"]>("idle");
  const go = async () => {
    setState("busy");
    try {
      await downloadAccountExport();
      setState("done");
    } catch {
      setState("failed");
    }
  };
  return { state, go };
}

function ExportButton({ testId, label = "Download my data" }: { testId: string; label?: string }) {
  const { state, go } = useAccountExport();
  const busy = state === "busy";
  const failed = state === "failed";
  const done = state === "done";
  return (
    <div className="space-y-[8px]">
      <button type="button" className={OUTLINE} onClick={() => void go()} disabled={busy} data-testid={testId}>
        {busy ? <>Preparing your file&hellip;</> : label}
      </button>
      {done && <p role="status" className={NOTE}>Your file was saved to this device.</p>}
      {failed && (
        <p role="alert" className={ERR} data-testid={`${testId}-error`}>
          We couldn&rsquo;t prepare your file. Check your connection and try again.
        </p>
      )}
    </div>
  );
}

// Review #789 B1: both buttons go through the one sign-out path (leave first, then sign out),
// so AuthGuard cannot send the person to "Welcome back" first.
export function SignOutSection({ quiet = flags.dashboardSwitchR4 || DANCER_LAYOUT_C_ENABLED }: { quiet?: boolean } = {}) {
  const { user } = useAuth();
  const { signOutToHome, busy } = useSignOutToHome();
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const go = async () => {
    setFailed(false);
    if ((await signOutToHome()) === "failed") setFailed(true);
  };
  return (
    <Section title="Sign out">
      <p className={NOTE}>{user?.email ? <>Signed in as <EmailText email={user.email} />.</> : <>Signed in.</>}</p>
      {/* Dashboard switch (flag dashboardSwitchR4 or DANCER_LAYOUT_C_ENABLED): the plain Sign out is QuietSignOut at the page foot instead. */}
      {quiet ? null : confirming ? (
        <div className="space-y-[8px]">
          <button type="button" className={PILL} onClick={() => void go()} disabled={busy} data-testid="settings-signout-yes">
            {busy ? <>Signing out&hellip;</> : "Yes, sign out"}
          </button>
          <button type="button" className={OUTLINE} onClick={() => setConfirming(false)} disabled={busy}>
            Stay signed in
          </button>
        </div>
      ) : (
        <button type="button" className={OUTLINE} onClick={() => setConfirming(true)} data-testid="settings-signout">
          Sign out
        </button>
      )}
      {failed && (
        <p role="alert" className={ERR}>{SIGN_OUT_FAILED}</p>
      )}
      <SignOutEverywhere />
    </Section>
  );
}

/**
 * Dashboard switch, Round-4 (flag dashboardSwitchR4): Sign out leaves the Switch profile sheet and
 * is a quiet text link at the very foot of Account settings. Still two steps: it asks first.
 */
export function QuietSignOut() {
  const { signOutToHome, busy } = useSignOutToHome();
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const go = async () => {
    setFailed(false);
    if ((await signOutToHome()) === "failed") setFailed(true);
  };
  return (
    <div className="pt-[8px]" data-testid="settings-signout-foot">
      {confirming ? (
        <div className="space-y-[8px]" data-testid="settings-signout-step">
          <p className="text-[13px] font-semibold text-[var(--fg)]">Sign out?</p>
          <p className={NOTE}>You can sign back in any time with your email.</p>
          <div className="grid grid-cols-2 gap-[8px]">
            <button type="button" className={OUTLINE} onClick={() => setConfirming(false)} disabled={busy}>
              Stay signed in
            </button>
            <button type="button" className={PILL} onClick={() => void go()} disabled={busy} data-testid="settings-signout-yes">
              {busy ? <>Signing out&hellip;</> : "Yes, sign out"}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={flags.dancerBackToMe ? OUTLINE : "flex min-h-[44px] w-full items-center justify-center text-[13px] text-[var(--mut)] underline underline-offset-2"}
          data-testid="settings-signout"
        >
          Sign out
        </button>
      )}
      {failed && <p role="alert" className={ERR}>{SIGN_OUT_FAILED}</p>}
    </div>
  );
}

/** D6: ends every session of this account (other phones and laptops too), then this one. */
function SignOutEverywhere() {
  const { signOutToHome, busy } = useSignOutToHome();
  const [note, setNote] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const go = async () => {
    setNote(null);
    const outcome = await signOutToHome({ everywhere: true });
    if (outcome === "failed") {
      setNote(SIGN_OUT_FAILED);
      return;
    }
    // "signed-out-locally": this device is out, the global revoke did not land. Say so: the page
    // has gone by now, so the words ride a toast that outlives it.
    if (outcome === "signed-out-locally") {
      toast({ title: "Other devices may still be signed in", description: OTHER_DEVICES_NOT_SIGNED_OUT, variant: "destructive", duration: 20000 });
    }
  };
  return (
    <div className="space-y-[8px] border-t border-[var(--line)] pt-[8px]">
      <p className={NOTE}>Lost a phone, or signed in somewhere else? This signs you out everywhere, this device included.</p>
      <button type="button" className={OUTLINE} onClick={() => setAsking(true)} data-testid="settings-signout-all">
        Sign out of all devices
      </button>
      {/* D119 #4: confirm in a sheet, words from the prototype. */}
      <SheetView
        open={asking}
        onOpenChange={(o) => { if (!o && !busy) setAsking(false); }}
        title="Sign out of all devices"
        testId="settings-signout-all-sheet"
        footer={
          <div className="space-y-[8px]">
            <PrimaryButton testId="settings-signout-all-confirm" loading={busy} loadingLabel="Signing out" onClick={() => void go()}>Sign out of all devices</PrimaryButton>
            <GhostButton disabled={busy} onClick={() => setAsking(false)}>Stay signed in</GhostButton>
          </div>
        }
      >
        <p className="text-[15px] text-[var(--mut)]">Lost a phone, or signed in somewhere else? This signs you out everywhere, this device included.</p>
        {note && <p role="alert" className={ERR} data-testid="settings-signout-all-error">{note}</p>}
      </SheetView>
    </div>
  );
}

function EmailSection() {
  const { user } = useAuth();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const current = user?.email ?? null;
  const pending = user?.new_email ?? sentTo;
  const typed = value.trim();
  const same = current !== null && typed.toLowerCase() === current.toLowerCase();
  const reason = !typed
    ? "Type the new email address you want to use."
    : !isPlausibleEmail(typed)
      ? "That doesn't look like an email address yet."
      : same
        ? "That's the email you already use. Type a new one."
        : null;

  const submit = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const supabase = await getSupabase();
      const { error } = await supabase.auth.updateUser({ email: typed });
      if (error) setFailed(true);
      else {
        setSentTo(typed);
        setValue("");
      }
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };

  return (
    <Section title="Email address" testId="settings-email">
      <p className={NOTE}>{current ? <>Your email is <EmailText email={current} />.</> : "Your email isn't shown here."}</p>
      {pending && (
        <p role="status" className="text-[14px] text-[var(--fg)]" data-testid="settings-email-pending">
          Almost there: check both inboxes. We sent a link to {current ? <EmailText email={current} /> : "your current address"} and to{" "}
          <EmailText email={pending} />. Open both links to switch to <EmailText email={pending} />; until then you still sign in with{" "}
          {current ? <EmailText email={current} /> : "your current email"}.
        </p>
      )}
      <label className="block text-[13px] font-semibold text-[var(--fg)]" htmlFor="settings-email-input">
        New email
      </label>
      <input
        id="settings-email-input"
        type="email"
        inputMode="email"
        autoComplete="email"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="min-h-[44px] w-full rounded-[var(--r-ctl)] border border-[var(--line)] bg-[var(--bg)] px-[12px] text-[16px]"
        data-testid="settings-email-input"
      />
      <button
        type="button"
        className={OUTLINE}
        disabled={busy || reason !== null}
        onClick={() => void submit()}
        data-testid="settings-email-submit"
      >
        {busy ? <>Sending&hellip;</> : "Change email"}
      </button>
      {reason && <p className={NOTE} data-testid="settings-email-reason">{reason}</p>}
      {failed && (
        <p role="alert" className={ERR} data-testid="settings-email-error">
          We could not change your email. If that address already has an account, use a different one. Otherwise check your connection and try again.
        </p>
      )}
    </Section>
  );
}

/** The longest the delete waits for a hide or Undo still on its way. */
const HIDE_WAIT_MS = 10_000;

/** Hide or show the person's own profile: the one save behind the settings switch and the "hide instead" step. */
function useHideProfile() {
  const queryClient = useQueryClient();
  /** What this visit last saved: true = hidden, false = shown again, null = nothing saved yet. */
  const [hidden, setHidden] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The save under way. A second tap waits for nothing and sends nothing; the delete waits for it. */
  const pending = useRef<Promise<boolean> | null>(null);

  const save = async (disable: boolean): Promise<boolean> => {
    setBusy(true);
    setError(null);
    const res = await setProfileDisabled(disable).catch(() => ({ ok: false as const, code: "failed" as const }));
    setBusy(false);
    if ("code" in res) {
      setError(
        res.code === "no_profile"
          ? "You have no dancer profile, so there is nothing to hide."
          : res.code === "not_authenticated"
            ? "You've been signed out. Sign in again and retry."
            : "That didn't work. Check your connection and try again.",
      );
      return false;
    }
    setHidden(res.disabled);
    void queryClient.invalidateQueries({ queryKey: ["my-profile-visibility"] });
    // The dancer app reads hidden or visible from its own caches.
    void queryClient.invalidateQueries({ queryKey: ["my-dancer-edit"] });
    void queryClient.invalidateQueries({ queryKey: [MY_DANCER_SUMMARY_ROOT] });
    return true;
  };
  const apply = (disable: boolean): Promise<boolean> => {
    if (pending.current) return Promise.resolve(false);
    const run = save(disable).finally(() => { pending.current = null; });
    pending.current = run;
    return run;
  };
  return { hidden, busy, error, clearError: () => setError(null), apply, pending };
}

function VisibilitySection() {
  const vis = useMyProfileVisibility();
  const { hidden: local, busy, error, apply: save } = useHideProfile();
  const [confirming, setConfirming] = useState(false);

  const status = vis.status;
  const hidden = local ?? (status === "hidden");
  const noProfile = status === "none";

  const apply = async (disable: boolean) => {
    if (await save(disable)) setConfirming(false);
  };

  return (
    <Section title="Hide your dancer profile" testId="settings-disable">
      {status === "loading" ? (
        <Skeleton className="h-[44px] w-full rounded-full" />
      ) : status === "error" ? (
        <div className="space-y-[8px]">
          <p className={NOTE}>We couldn&rsquo;t check your profile just now.</p>
          <button type="button" className={OUTLINE} onClick={() => vis.refetch()}>Try again</button>
        </div>
      ) : noProfile ? (
        <p className={NOTE} data-testid="settings-disable-none">
          You have no dancer profile, so there is nothing to hide. You can still download your data or delete your account below.
        </p>
      ) : (
        <>
          <p className="text-[14px] text-[var(--fg)]" data-testid="settings-disable-state">
            {hidden
              ? `${HIDDEN_STATE_LINE} You can show it again any time.`
              : "Your dancer profile is visible to everyone. Hiding it is not permanent: you can show it again any time."}
          </p>
          <button
            type="button"
            className={OUTLINE}
            disabled={busy}
            onClick={() => (hidden ? void apply(false) : setConfirming(true))}
            data-testid="settings-disable-toggle"
          >
            {busy && hidden ? <>Working&hellip;</> : hidden ? SHOW_AGAIN_LABEL : "Hide my profile"}
          </button>
          {/* D119 #4: the confirm is a sheet (the sheet's own words), not buttons swapped in place. */}
          <SheetView
            open={confirming}
            onOpenChange={(o) => { if (!o && !busy) setConfirming(false); }}
            title="Hide your dancer profile"
            testId="settings-disable-sheet"
            footer={
              <div className="space-y-[8px]">
                <PrimaryButton testId="settings-disable-confirm" loading={busy} loadingLabel="Hiding" onClick={() => void apply(true)}>Yes, hide it</PrimaryButton>
                <GhostButton disabled={busy} onClick={() => setConfirming(false)}>Keep it visible</GhostButton>
              </div>
            }
          >
            <p className="text-[15px] text-[var(--mut)]">Your profile, including any teacher or DJ page, is hidden until you show it again. Organiser pages stay public.</p>
            {error && <p role="alert" className={ERR} data-testid="settings-disable-sheet-error">{error}</p>}
          </SheetView>
        </>
      )}
      {/* S5: while the sheet is open its own line says it; one alert, not two. */}
      {error && !confirming && <p role="alert" className={ERR} data-testid="settings-disable-error">{error}</p>}
    </Section>
  );
}

function Home() {
  const fromApp = useFromApp();
  const navigate = useNavigate();
  return (
    <div className="space-y-[12px]">
      {flags.severalEmails ? <Suspense fallback={null}><SignInEmails fallback={<EmailSection />} /></Suspense> : <EmailSection />}
      <VisibilitySection />
      <Section title="Your data">
        <p className={NOTE}>Saves a file with what we hold about you: your profile, ratings and attendance.</p>
        <ExportButton testId="settings-export" />
      </Section>
      <SettingsDeleteCard onOpen={() => navigate(withFromApp(DELETE_PATH, fromApp))} />
      <SignOutSection />
      {(flags.dashboardSwitchR4 || DANCER_LAYOUT_C_ENABLED) && <QuietSignOut />}
    </div>
  );
}

type DeleteStep = Extract<AuthFunnelCall["step"], `delete_${string}`>;

/** Counts only: each step at most once per visit of the delete view, nothing signed out, never awaited. */
function useDeleteCounter(signedIn: boolean) {
  const sent = useRef(new Set<DeleteStep>());
  return useCallback(
    (step: DeleteStep) => {
      if (!signedIn || sent.current.has(step)) return;
      sent.current.add(step);
      trackAuthStep({ step, outcome: "ok" });
    },
    [signedIn],
  );
}

/** One history entry per step. `depth` = how many step entries lie behind it; `visit` = the visit that made it. */
type StepEntry = { step: DeleteStepNo; depth: number; visit: string };

/**
 * The step on screen, kept in history so the phone's own Back goes one step. An entry left by an earlier visit
 * (a reload, or coming back later) rewinds to that visit's first entry: every visit starts at step 1.
 * `held` is the entry of a delete under way: Back cannot leave it until the answer is in.
 */
function useStepHistory(held: StepEntry | null) {
  const location = useLocation();
  const navigate = useNavigate();
  const [visit] = useState(() => Math.random().toString(36).slice(2));
  const raw = (location.state as { deleteStep?: StepEntry } | null)?.deleteStep;
  const mine = raw?.visit === visit ? raw : null;
  const entry: StepEntry = held ?? mine ?? { step: 1, depth: 0, visit };
  const handled = useRef<string | null>(null);

  // A new entry is on screen: its buttons work again.
  useEffect(() => {
    if (handled.current !== location.key) handled.current = null;
  }, [location.key]);

  const stale = raw && !mine ? raw.depth : 0;
  const pushedBack = held ? held.depth - (mine?.depth ?? 0) : 0;
  useEffect(() => {
    const by = stale > 0 ? -stale : pushedBack;
    if (by === 0 || handled.current === location.key) return;
    handled.current = location.key;
    navigate(by);
  }, [stale, pushedBack, location.key, navigate]);
  useLayoutEffect(() => {
    // Braces matter: newer browsers return a promise here, and React would call it as the clean-up.
    window.scrollTo(0, 0);
  }, [entry.step]);

  /** One move per entry, so a double tap never jumps two steps. */
  const once = (move: () => void) => {
    if (handled.current === location.key) return;
    handled.current = location.key;
    move();
  };
  const goTo = (step: DeleteStepNo) =>
    once(() => navigate({ pathname: location.pathname, search: location.search }, { state: { deleteStep: { step, depth: entry.depth + 1, visit } } }));
  const back = (leave: () => void) => once(() => (entry.depth === 0 ? leave() : navigate(-1)));
  return { entry, goTo, back };
}

/** Another person signing in (another tab) starts afresh: no pick, typed word or answer carries over. */
export function Delete() {
  const { user } = useAuth();
  return <DeleteFlow key={user?.id ?? ""} />;
}

function DeleteFlow() {
  const { user } = useAuth();
  const { signOutToHome } = useSignOutToHome();
  const fromApp = useFromApp();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const check = useQuery({
    queryKey: ["account-erase-check", user?.id ?? null],
    queryFn: fetchEraseCheck,
    enabled: Boolean(user?.id),
    gcTime: 0,
    staleTime: 0,
  });
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState<ReasonId | null>(null);
  /** The step the hide sheet was opened on: the phone's Back leaves the step, and the sheet with it. */
  const [askingOn, setAskingOn] = useState<DeleteStepNo | null>(null);
  const [held, setHeld] = useState<StepEntry | null>(null);
  const running = useRef(false);
  const vis = useMyProfileVisibility();
  const hide = useHideProfile();
  const data = useAccountExport();
  const { entry, goTo, back } = useStepHistory(held);
  const { step } = entry;
  const [refused, setLate] = useState<{ code: DeleteRefusalCode; blockers: EraseBlocker[] } | null>(null);

  // A late refusal (the edge function's code) reads through the same one mapping as the check. It answers the
  // DELETE step, so it shows there; the steps before it stay usable.
  const late = step === 4 ? refused : null;
  const fact = late
    ? { kind: "refused" as const, text: deleteRefusalMessage(late.code), blockerNames: late.blockers.map((b) => b.name) }
    : check.data
      ? eraseCheckFact(check.data)
      : null;
  const blocked = fact !== null && fact.kind !== "can_erase";
  // A refetch that fails while an answer is held changes nothing on screen.
  const failed = !fact && !check.isFetching && (check.isError || check.isPaused);
  const enabled = fact?.kind === "can_erase" && canConfirmErase(typed) && !busy;

  // Offered only once the profile is known to be visible (or was hidden on this visit, so Undo stays reachable).
  const canHide = vis.status === "visible" || hide.hidden !== null;
  // On the last step the count of steps is what was really walked.
  const offerHide = step === 3 || (step === 4 && !blocked ? entry.depth === 3 : canHide);

  const count = useDeleteCounter(Boolean(user?.id));
  useEffect(() => count("delete_view"), [count]);
  useEffect(() => {
    if (blocked) count("delete_blocked");
  }, [blocked, count]);

  // The reason counts once per visit, on the way out of step 1. Nothing picked = nothing sent.
  const reasonSent = useRef(false);
  useEffect(() => {
    if (step === 1 || !reason || reasonSent.current) return;
    reasonSent.current = true;
    count(`delete_why_${reason}`);
  }, [step, reason, count]);

  const erase = async () => {
    if (!enabled || running.current) return;
    running.current = true;
    count("delete_tap");
    setBusy(true);
    setHeld(entry);
    setError(null);
    // A hide or its Undo still on its way must land first, or it could show the profile again after the delete.
    // A hung one must not stop the delete (spec D5), so the wait is capped.
    await Promise.race([hide.pending.current, new Promise((done) => setTimeout(done, HIDE_WAIT_MS))]);
    const out = await eraseAccount();
    if (out.kind === "hidden") {
      // Hidden now; every device is signed out (signing in again within 30 days restores it).
      // Review #789 B1: leave for /account/deleted FIRST, then sign out (the one sign-out path),
      // or AuthGuard sends the person to the sign-in form. The account is hidden either way, so a
      // failed sign-out stays on the deleted page, which says the other devices may be signed in.
      count("delete_done"); // before the sign-out, while the visit is still signed in
      const outcome = await signOutToHome({ everywhere: true, to: DELETED_PATH, onFailed: "stay" });
      queryClient.clear();
      if (outcome !== "signed-out") navigate(DELETED_PATH, { replace: true, state: { otherDevicesSignedIn: true } });
      return;
    }
    running.current = false;
    setBusy(false);
    setHeld(null);
    if (out.kind === "unknown") count("delete_unknown");
    if (out.kind === "refused") setLate({ code: out.code, blockers: out.blockers });
    else setError(out.kind === "unknown" ? DELETE_UNCONFIRMED : deleteRefusalMessage(null));
  };

  const settings = withFromApp(SETTINGS_PATH, fromApp);
  return (
    <DeleteSteps
      check={failed ? "failed" : !fact ? "loading" : blocked ? "blocked" : "ok"}
      blocked={fact && blocked ? { text: fact.text, names: fact.blockerNames, code: late ? late.code : (check.data?.code ?? null) } : undefined}
      onRetryCheck={() => void check.refetch()}
      step={step}
      offerHide={offerHide}
      onBack={() => back(() => navigate(settings, { replace: true }))}
      onContinue={() => {
        setAskingOn(null);
        goTo(step === 1 ? 2 : step === 2 && canHide ? 3 : 4);
      }}
      email={ACCOUNT_CONTACT_EMAIL}
      reason={reason}
      onReason={setReason}
      emailsNote={flags.severalEmails && <NoteBoundary><Suspense fallback={null}><DeleteEmailsNote /></Suspense></NoteBoundary>}
      exporting={data.state}
      onExport={() => void data.go()}
      hide={{ done: hide.hidden === true, asking: askingOn === step, busy: hide.busy, error: hide.error }}
      onAskHide={() => {
        count("delete_hide_instead");
        hide.clearError();
        setAskingOn(step);
      }}
      onCancelHide={() => {
        hide.clearError();
        setAskingOn(null);
      }}
      onHide={() => void hide.apply(true).then((ok) => ok && setAskingOn(null))}
      onUndoHide={() => void hide.apply(false)}
      onSettings={() => navigate(settings)}
      typed={typed}
      onTyped={setTyped}
      canDelete={fact?.kind === "can_erase" && canConfirmErase(typed)}
      deleting={busy}
      deleteError={error}
      onDelete={() => void erase()}
    />
  );
}

// The old ownership step is gone (M21): its address shows the delete view, with the delete crumbs.
const TITLES: Record<View, string> = { home: ACCOUNT_SETTINGS_LABEL, ownership: "Delete account", delete: "Delete account" };
const CRUMBS = { home: "accountSettings", ownership: "accountSettings.delete", delete: "accountSettings.delete" } as const;
// Walk bug 2 (#789): the shared crumb links are 17 px high. Only while this page is mounted (its <style>
// goes with it), every crumb link is >= 44 px (explicit px: the phone root font is ~13.5px). Kept in this
// page, not PageBreadcrumb, so no other page changes (and the dancer-area seam list stays as it is).
const CRUMB_TAP_CSS =
  'nav[aria-label="breadcrumb"] a{min-height:44px}nav[aria-label="breadcrumb"] a:not(.flex){display:inline-block;line-height:44px}';

// Several emails C2: loaded only when flags.severalEmails is ON (OFF = today's EmailSection, no new request).
const SignInEmails = lazyWithRetry(() => import("@/components/account/SignInEmails"));
const DeleteEmailsNote = lazyWithRetry(() => import("@/components/account/DeleteEmailsNote"));

/** A failed chunk shows nothing: the delete page keeps working without the note. */
class NoteBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
const UnlessBackToMe = lazy(() => import("@/components/account/BackToMe").then((m) => ({ default: m.UnlessBackToMe })));

export const AccountSettingsScreen = ({ view = "home" }: { view?: View }) => {
  const fromApp = useFromApp();
  return (
    // L7: a task page; no floating decoration under the form text.
    // S1 (review #789): the "Account settings" crumb keeps ?from=app, or "Back to Options" is lost one tap later.
    <GlobalLayout
      breadcrumbs={buildBreadcrumbs(CRUMBS[view]).map((c) => (c.path === SETTINGS_PATH ? { ...c, path: withFromApp(c.path, fromApp) } : c))}
      showGradientBg={false}
    >
      {/* Walk bug 2 (#789): the crumbs are this page's way out, so each link is a 44 px tap target. */}
      <style>{CRUMB_TAP_CSS}</style>
      <AccountShell testId="settings-shell" homeLink={false}>
          {fromApp && (() => {
            const link = (
              <Link
                to={APP_OPTIONS_PATH}
                className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-[var(--gold-fg)] underline underline-offset-2"
                data-testid="settings-back-to-options"
              >
                {BACK_TO_OPTIONS_LABEL}
              </Link>
            );
            // Flag on: hide "Back to Options" only when GlobalLayout's Back to Me link really renders (same test as BackToMe).
            return flags.dancerBackToMe ? <Suspense fallback={null}><UnlessBackToMe>{link}</UnlessBackToMe></Suspense> : link;
          })()}
          <h1 className={PAGE_TITLE}>{TITLES[view]}</h1>
          {view === "home" ? <Home /> : <Delete />}
      </AccountShell>
    </GlobalLayout>
  );
};

// Signed out -> /auth with returnTo. no dancer-first gate: see the header comment.
const AccountSettings = ({ view = "home" }: { view?: View }) => {
  useNoindexMeta(true);
  return (
    <AuthGuard>
      <AccountSettingsScreen view={view} />
    </AuthGuard>
  );
};

export default AccountSettings;
