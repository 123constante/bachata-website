import { holdProps } from '@/lib/holdProps';
import { clearInvitePrefill, readInvitePrefill } from "@/lib/invitePrefill";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { CityPicker } from "@/components/ui/city-picker";
import { AvatarUpload } from "@/components/profile/AvatarUpload";
import { DanceRolePicker } from "@/components/profile/DanceRolePicker";
import GlobalLayout from "@/components/layout/GlobalLayout";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { useProfileCompletion } from "@/hooks/useProfileCompletion";
import { sanitizeReturnTo } from "@/lib/authRouting";
import { MY_DANCER_SUMMARY_ROOT } from "@/lib/myPersona";
import { ACCOUNT_SETTINGS_LABEL, ACCOUNT_SETTINGS_PATH, DANCER_GATE_REASON, isDancerGatedTarget } from "@/lib/accountRouting";
import type { DanceRoleValue } from "@/lib/auth-otp-routing";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import {
  FINISH_PROFILE_PATH,
  asksRequiredOnly,
  completenessFact,
  finishScreenNotice,
  stillToAddText,
  finishScreenMode,
  skipFinishProfileForSession,
  type ProfileField,
} from "@/lib/profileCompletion";
import { getSupabase } from "@/integrations/supabase/getSupabase";
import { FirstNameField } from "@/modules/dancer-app/FirstNameField";
import { cleanFirstName, firstNameProblem, firstNameState } from "@/modules/dancer-app/firstNameRule";
import { saveMyDancerProfile, type SaveMyDancerProfileInput } from "@/lib/saveMyDancerProfile";
import { Dancer4Flow } from "@/modules/organiser/home/onboarding/dancer4/Dancer4Flow";
import { useMoreQuestions, useMustFinish } from "@/modules/setup-profile/useMoreQuestions";
import { useAuth } from "@/hooks/useAuth";
import { clearSetupMarker, readSetupMarker } from "@/modules/setup-profile/setupMarker";

type Draft = { first_name: string; based_city_id: string; dance_role: DanceRoleValue | ""; avatar_url: string };

/**
 * Only the fields this screen ASKED for, and only those actually filled in.
 * An untouched form is null: no command is sent (save_my_dancer_profile_v1
 * treats '' as "leave unchanged" anyway, but a no-op save should not exist).
 */
const buildFinishProfileSave = (fields: readonly ProfileField[], draft: Draft): SaveMyDancerProfileInput | null => {
  const input: SaveMyDancerProfileInput = {};
  for (const field of fields) {
    const value = field === "first_name" ? cleanFirstName(draft[field]) : draft[field].trim();
    if (!value) continue;
    if (field === "first_name" && firstNameProblem(value)) continue;
    if (field === "dance_role") input.dance_role = value;
    else input[field] = value;
  }
  return Object.keys(input).length > 0 ? input : null;
};

/** The caller's stored first name, for the box: a name the rule now refuses is shown, not asked from nothing. */
const fetchSavedFirstName = async (profileId: string): Promise<string | null> => {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from("dancer_profiles").select("first_name").eq("id", profileId).maybeSingle();
  if (error) throw error;
  return data?.first_name ?? null;
};

// Lazy: the poster screens (and their CSS) never join this page's first-load chunk.
const SetupProfileScreens = lazyWithRetry(() => import("@/modules/setup-profile/SetupProfileScreens"));
const YoureIn = lazyWithRetry(() => import("@/modules/setup-profile/YoureIn").then((m) => ({ default: m.YoureIn })));
const PosterQuestions = lazyWithRetry(() => import("@/modules/setup-profile/PosterQuestions").then((m) => ({ default: m.PosterQuestions })));

const MoreQuestionsFlow = lazyWithRetry(() => import("@/modules/setup-profile/MoreQuestionsFlow").then((m) => ({ default: m.MoreQuestionsFlow })));

const POSTER_BLANK = <div className="min-h-[100dvh]" style={{ background: "#f2eadb" }} aria-busy="true" />;
const PILL = "w-full min-h-[44px] rounded-full font-semibold";
/** The screen itself; exported for tests. The route renders the guarded default export. */
export const FinishProfileScreen = () => {
  const completion = useProfileCompletion();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  // Never back to this screen itself: Skip and Continue would go nowhere.
  const returnTo = sanitizeReturnTo(searchParams.get("returnTo"), { exclude: FINISH_PROFILE_PATH }) ?? "/";
  // Reached through the dancer-first gate (DancerProfileGate): the page they
  // wanted is an account / organiser page. Then the screen says why, and has no
  // Skip -- skipping would only bounce them straight back here.
  const gated = isDancerGatedTarget(returnTo);
  // An invited person's sender may have pre-filled the name and city (lib/invitePrefill, this person's only).
  const { user } = useAuth();
  // Keyed on the user: auth may resolve after the first render, and the store is only that person's to read.
  const prefill = useMemo(() => readInvitePrefill(user?.id), [user?.id]);

  // What the person typed wins; until they type, the invite's prefill (which may arrive after the first render) shows.
  const [edits, setEdits] = useState<Partial<Draft>>({});
  const mode = finishScreenMode(completion);
  const noProfile = mode.kind === "no_profile";
  const fields = mode.kind === "form" ? mode.fields : [];
  // Read only when the name is asked. A failed read just leaves the box as it is.
  const stored = useQuery({
    queryKey: ["finish-saved-first-name", completion.profileId],
    queryFn: () => fetchSavedFirstName(completion.profileId as string),
    enabled: fields.includes("first_name") && Boolean(completion.profileId),
    retry: false,
  });
  const storedName = cleanFirstName(stored.data ?? "");
  const savedName = storedName && firstNameProblem(storedName) ? storedName : null;
  const savedShort = savedName !== null && firstNameState(savedName).kind === "short";
  // The invite's name wins over a refused saved one only when it passes the rule itself.
  const invited = prefill?.firstName ?? "";
  const draft: Draft = {
    first_name: edits.first_name ?? (savedName && firstNameProblem(invited) ? savedName : invited),
    based_city_id: edits.based_city_id ?? prefill?.cityId ?? "",
    dance_role: edits.dance_role ?? "",
    avatar_url: edits.avatar_url ?? "",
  };
  const [saving, setSaving] = useState(false);
  // While the photo is checked or uploaded nothing saves or leaves (the new photo would be lost).
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // P491 W3b: the person tapped "Set up my profile" (per user). Back on question 1 shows the Welcome again.
  const marker = readSetupMarker(user?.id);
  const [welcomeAgain, setWelcomeAgain] = useState(false);
  // The poster questions are unwinding their history entries: the profile already reads complete, keep them up.
  const [leavingPoster, setLeavingPoster] = useState(false);

  const pending = buildFinishProfileSave(fields, draft);
  const [nameTried, setNameTried] = useState(false);
  // A name in the box that the rule refuses. Typed: nothing saves until it is fixed (it is never dropped quietly).
  // Only the stored short one, untouched: the other answers may still be saved.
  const nameRefused = fields.includes("first_name") && cleanFirstName(draft.first_name) !== "" && firstNameProblem(draft.first_name) !== null;
  const nameBlocks = nameRefused && (edits.first_name !== undefined || !pending);

  const goBack = () => navigate(returnTo, { replace: true });
  const skip = () => {
    skipFinishProfileForSession();
    goBack();
  };

  // The other must-answer questions, then the ones with "Skip" and "Skip the rest", all after the gate's four. They
  // block no page: while they load nothing reads as unfinished, and a failed read counts as nothing to ask.
  // From the Dancers page: every missing required answer (the four and the must-answer ones), then straight back.
  const requiredOnly = asksRequiredOnly(returnTo, user);
  const more = useMoreQuestions(user?.id, Boolean(completion.profileId), returnTo);
  const moreMissing = more.missing;
  // Asked only after a failed question read: a locked new account stays here and tries again.
  const must = useMustFinish(Boolean(completion.profileId));
  const lockedOut = more.failed && (must.waiting || must.left);
  const extras = requiredOnly ? [] : more.extras;
  const [fourDone, setFourDone] = useState(false);
  const [moreOver, setMoreOver] = useState(false);
  // How many of the four were asked in this visit, so the count carries on ("5 of 7").
  const [asked, setAsked] = useState<number | null>(null);
  if (fields.length > 0 && asked === null) setAsked(fields.filter((f) => !(f === "based_city_id" && prefill?.cityId)).length);
  const allSaved = mode.kind === "done" || (fourDone && mode.kind !== "error");
  // The last answer, or Back on the first question: the flow comes off the screen first, then its history entries are taken away.
  const [leavingMore, setLeavingMore] = useState(false);
  // Left with a must unanswered: never "You're in", straight back to where they came from.
  const [unfinished, setUnfinished] = useState(false);
  const endMore = (finished: boolean) => { setUnfinished(!finished); setLeavingMore(true); };
  useEffect(() => {
    if (!leavingMore) return;
    const done = () => {
      void queryClient.invalidateQueries({ queryKey: [MY_DANCER_SUMMARY_ROOT] });
      // The dancer app's own read (api/useMyDancerEdit): a rating kept until the profile is finished waits on it.
      void queryClient.invalidateQueries({ queryKey: ["my-dancer-edit"] });
      if (!marker || unfinished) goBack();
      else setMoreOver(true);
    };
    // MoreQuestionsFlow's `smq` counts the entries it added (MoreBeforeLeaving does the same).
    const smq = (window.history.state as { smq?: unknown } | null)?.smq;
    if (typeof smq !== "number") { done(); return; }
    const stop = () => { clearTimeout(timer); window.removeEventListener("popstate", finish); };
    const finish = () => { stop(); done(); };
    const timer = setTimeout(finish, 500);
    window.addEventListener("popstate", finish);
    window.history.go(-(smq + 1));
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leavingMore]);
  // The four were just saved and there is nothing more to ask: back to where they came from.
  // requiredOnly with nothing asked: arrived already finished. Else wait for the questions' own onDone (they unwind history first).
  const leaveNow = (requiredOnly ? fourDone || (mode.kind === "done" && asked === null) : fourDone && !marker) && !leavingPoster && !moreOver && !more.loading && !lockedOut && moreMissing.length + extras.length === 0;
  useEffect(() => {
    if (!leaveNow) return;
    if (requiredOnly && marker && user?.id) clearSetupMarker(user.id);
    goBack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaveNow]);

  const save = async () => {
    if (saving || photoBusy) return;
    if (nameBlocks) {
      setNameTried(true);
      // The reason is by the box, which may be scrolled off the top: bring it back into view.
      document.getElementById("finish-first-name")?.focus();
      return;
    }
    if (!pending) return;
    setSaving(true);
    setSaveError(false);
    setNotice(null);
    try {
      await saveMyDancerProfile(pending);
      clearInvitePrefill();
      // The dancer home's summary (name, city, role, photo) read the row before this save.
      void queryClient.invalidateQueries({ queryKey: [MY_DANCER_SUMMARY_ROOT] });
      // The dancer app's own read (api/useMyDancerEdit) is fresh for a minute: without this it shows the unsaved profile.
      void queryClient.invalidateQueries({ queryKey: ["my-dancer-edit"] });
      // The SAME cache the rating card's gate is published from (ProfileCompletionChrome):
      // refetching it here is what lets the card open on return, with no reload.
      const fresh = await completion.refetch();
      if (fresh.status === "complete") {
        setFourDone(true);
        return;
      }
      setNotice(finishScreenNotice(fresh, true));
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setEdits((prev) => ({ ...prev, [key]: value }));

  let body;
  if (mode.kind === "loading") {
    body = (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  } else if (mode.kind === "error") {
    body = (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          We couldn&rsquo;t check your profile just now. Check your connection and try again.
        </p>
        <Button className={PILL} onClick={() => void completion.refetch()}>Try again</Button>
        {!gated && (
          <Button variant="ghost" className="w-full min-h-[44px] rounded-full text-muted-foreground" onClick={skip}>
            Skip for now
          </Button>
        )}
      </div>
    );
  } else if (mode.kind === "done") {
    body = (
      <div className="space-y-3">
        <p className="text-sm text-foreground">{completenessFact(completion).text}</p>
        <Button className={PILL} onClick={goBack}>Continue</Button>
      </div>
    );
  } else if (gated && completion.profileId) {
    // Arc 1 dancer 4: behind the dancer-first gate the four questions come one per screen.
    body = <Dancer4Flow key={prefill ? "prefill" : "none"} missing={fields} more={moreMissing.length} profileId={completion.profileId} prefill={{ first_name: prefill?.firstName ?? null, city_id: prefill?.cityId ?? null }} savedName={savedName} refetch={completion.refetch} onDone={() => setFourDone(true)} onPhotoBusyChange={setPhotoBusy} />;
  } else {
    body = (
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {/* One line: after a partial save the notice REPLACES the intro (never both). */}
        {!notice && (
          <p className="text-sm text-muted-foreground">
            {stillToAddText(fields)}
            {!gated && " Everything else on the site works without it."}
          </p>
        )}

        {fields.includes("first_name") && (
          <div className="space-y-2">
            {savedShort ? (
              <>
                <h2 className="nr-title">Type your full first name</h2>
                <p className="text-sm text-muted-foreground">
                  Your name is saved as <b className="break-words text-foreground">&ldquo;{savedName}&rdquo;</b>. Names now need 3 letters or more.
                </p>
              </>
            ) : (
              <Label htmlFor="finish-first-name" className="text-sm font-medium">First name</Label>
            )}
            <FirstNameField
              id="finish-first-name"
              autoFocus={savedShort && Object.keys(edits).length === 0}
              value={draft.first_name}
              tried={nameTried}
              onChange={(v) => { setNameTried(false); setSaveError(false); set("first_name", v); }}
            />
          </div>
        )}

        {fields.includes("based_city_id") && (
          <div className="space-y-2">
            <Label htmlFor="finish-city" className="text-sm font-medium">Your city</Label>
            <CityPicker
              id="finish-city"
              value={draft.based_city_id}
              onChange={(id) => set("based_city_id", id)}
              placeholder="Select your city&hellip;"
              className="min-h-[44px]"
            />
          </div>
        )}

        {fields.includes("dance_role") && (
          <div className="space-y-2">
            <p id="finish-dance-role-label" className="text-sm font-medium">Dance role</p>
            <DanceRolePicker
              labelId="finish-dance-role-label"
              value={draft.dance_role}
              onChange={(v) => set("dance_role", v)}
            />
          </div>
        )}

        {fields.includes("avatar_url") && completion.profileId && (
          <div className="space-y-2">
            <p className="text-sm font-medium">Photo</p>
            <AvatarUpload
              value={draft.avatar_url}
              onChange={(url) => set("avatar_url", url)}
              onBusyChange={setPhotoBusy}
              userId={completion.profileId}
              name={cleanFirstName(draft.first_name) || null}
            />
          </div>
        )}

        {notice && (
          <p role="status" className="text-sm text-foreground">{notice}</p>
        )}
        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            We couldn&rsquo;t save your profile. Check your connection and try again.
          </p>
        )}

        <Button
          type="submit"
          className={`${PILL} nr-pill`}
          disabled={(!pending && !nameBlocks) || saving || photoBusy}
          aria-disabled={nameBlocks || undefined}
          onMouseDown={nameBlocks ? (e) => e.preventDefault() : undefined}
          aria-describedby={!pending && !nameBlocks ? "finish-save-hint" : undefined}
        >
          {saving ? "Saving\u2026" : "Save"}
        </Button>
        {!pending && !nameBlocks && (
          <p id="finish-save-hint" className="text-center text-sm text-muted-foreground">
            Fill in at least one field above to save.
          </p>
        )}
        {!gated && (
          <Button type="button" variant="ghost" className="w-full min-h-[44px] rounded-full text-muted-foreground" disabled={photoBusy} onClick={skip}>
            Skip for now
          </Button>
        )}
      </form>
    );
  }

  const posterQuestions = completion.profileId ? (
    <Suspense fallback={POSTER_BLANK}>
      <PosterQuestions
        key={prefill ? "prefill" : "none"}
        missing={fields}
        profileId={completion.profileId}
        prefill={{ first_name: prefill?.firstName ?? null, city_id: prefill?.cityId ?? null }}
        savedName={savedName}
        refetch={completion.refetch}
        more={moreMissing.length}
        onLeaving={() => setLeavingPoster(true)}
        onDone={() => { setLeavingPoster(false); setFourDone(true); }}
        onBackFromFirst={() => setWelcomeAgain(true)}
        onPhotoBusyChange={setPhotoBusy}
      />
    </Suspense>
  ) : null;
  if (leavingPoster) return posterQuestions;

  if (allSaved && !moreOver && lockedOut) {
    if (must.waiting) return POSTER_BLANK;
    return (
      <div className="min-h-[100dvh] px-6 pt-16 text-center space-y-4" style={{ background: "#f2eadb", color: "#1c1a17" }}>
        <p role="alert">We couldn&rsquo;t load your questions. Check your connection and try again.</p>
        <Button type="button" className={`${PILL} max-w-xs`} onClick={() => window.location.reload()}>Try again</Button>
      </div>
    );
  }

  if (allSaved && !moreOver && (more.loading || leaveNow || leavingMore)) return POSTER_BLANK;
  if (allSaved && !moreOver && moreMissing.length + extras.length > 0) {
    return (
      <Suspense fallback={POSTER_BLANK}>
        <MoreQuestionsFlow missing={moreMissing} extras={extras} before={asked ?? 0} onDone={() => endMore(true)} onLeave={endMore} />
      </Suspense>
    );
  }

  // P491 W3c: tapped and now COMPLETE (last save, or a restore with nothing missing): "You're in" until Carry on.
  if (marker && allSaved) {
    return (
      <Suspense fallback={POSTER_BLANK}>
        <YoureIn
          onCarryOn={() => {
            if (user?.id) clearSetupMarker(user.id);
            goBack();
          }}
        />
      </Suspense>
    );
  }

  // P491 W3b: tapped, profile still incomplete -> the poster questions as a full page (or the Welcome again after Back on Q1).
  if (marker && mode.kind === "form" && completion.profileId) {
    if (welcomeAgain) {
      return (
        <Suspense fallback={POSTER_BLANK}>
          <SetupProfileScreens
            gated={gated}
            returnTo={returnTo}
            onSkip={skip}
            refetchCompletion={completion.refetch}
            resume={{ outcome: marker, missing: fields, more: moreMissing, profileId: completion.profileId, onContinue: () => setWelcomeAgain(false) }}
          />
        </Suspense>
      );
    }
    return posterQuestions;
  }

  // P491 W2: no profile -> the full-height poster screens, no site chrome and no card (AppChrome skips the header too).
  if (noProfile) {
    return (
      <Suspense fallback={POSTER_BLANK}>
        <SetupProfileScreens gated={gated} returnTo={returnTo} onSkip={skip} refetchCompletion={completion.refetch} />
      </Suspense>
    );
  }

  // No breadcrumb: a sign-in step like Auth / AuthCallback / Onboarding
  // (.claude/rules/breadcrumbs.md), so showSubheader={false}.
  return (
    // L7 (review #789 S4): a task page; no floating decoration over "Not now" or the settings link.
    <GlobalLayout showSubheader={false} showGradientBg={false}>
      {/* No background and no min-height here: GlobalLayout paints the page wash
          (fixed, full screen). An opaque bg-background block 70vh tall used to sit
          on top of it, so the page read as a black block with the wash showing
          below it as a purple band. */}
      <div className="px-4 pb-24 pt-6">
        <div className="mx-auto w-full max-w-md space-y-3">
          {/* One question per screen: the question is the headline, so the page title steps back. */}
          <h1 className={mode.kind === "form" && gated && completion.profileId ? "nr-eyebrow" : "text-lg font-bold text-foreground"}>Finish your profile</h1>
          {gated && (
            <p className="text-sm text-foreground" data-testid="finish-profile-gate-reason">{DANCER_GATE_REASON}</p>
          )}
          <div className="rounded-xl border border-border bg-card p-3">{body}</div>
          {/* Never a trap: sign out, hide or delete the account without finishing. */}
          <Link
            to={ACCOUNT_SETTINGS_PATH}
            {...holdProps(photoBusy)}
            className="flex min-h-[44px] items-center justify-center text-[14px] font-semibold text-primary underline underline-offset-2"
            data-testid="finish-profile-settings"
          >
            {ACCOUNT_SETTINGS_LABEL} (sign out or delete account)
          </Link>
        </div>
      </div>
    </GlobalLayout>
  );
};

// Signed out -> /auth (sign-in) with returnTo, the same guard the account pages use.
const FinishProfile = () => (
  <AuthGuard>
    <FinishProfileScreen />
  </AuthGuard>
);

export default FinishProfile;
