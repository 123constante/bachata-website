// Several emails C2: "Your emails" on Account settings (mockup v4 screens 1 to 5).
// Loaded with lazy() from AccountSettings only when flags.severalEmails is ON; OFF
// the page renders today's EmailSection and this file is never fetched.
import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { Skeleton } from "@/components/ui/skeleton";
import * as Dialog from "@radix-ui/react-dialog";
import { useAuth } from "@/hooks/useAuth";
import { maskEmail } from "@/lib/accountSwap";
import { reportClientErrorLazy } from "@/lib/reportClientErrorLazy";
import { addedLabel, claimJoinedNotice, distinctMasks, fetchSigninEmails, hasJoinedNotice, releaseJoinedNotice, removeSigninEmail, signinEmailsKey, type SigninEmail, type SigninEmailsResult } from "@/lib/signinEmails";

// The page's own classes (AccountSettings.tsx CARD / NOTE / ERR / OUTLINE),
// copied because a lazy chunk must not import the page module that loads it.
const CARD = "space-y-[8px] rounded-[var(--r-card)] border border-[var(--line)] bg-[var(--card)] p-[16px]";
const NOTE = "text-[13px] leading-[1.4] text-[var(--mut)]";
const ERR = "text-[13px] leading-[1.4] text-[var(--danger)]";
const OUTLINE =
  "inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--r-ctl)] border border-[var(--line)] px-[16px] text-[14px] font-semibold text-[var(--fg)] disabled:border-transparent disabled:bg-[var(--card2)] disabled:text-[var(--mut)]";
const ROW = "flex min-h-[53px] items-center justify-between gap-[8px] border-t border-[var(--line)] pt-[8px]";
const REMOVE_BTN =
  "inline-flex min-h-[44px] shrink-0 items-center rounded-[12px] border border-[var(--line-strong)] bg-transparent px-[12px] text-[13px] font-semibold text-[var(--fg)] disabled:text-[var(--mut)]";
// The two greens the brief allows (mockup v4): the Main chip and the success line.
const OK_FG = "#8fe0b0";
const OK_BG = "#1f3a2a";

// Only fetched when "Add another email" is tapped.
const loadAddEmail = () => lazyWithRetry(() => import("@/components/account/AddEmail"));
const loadChangeMain = () => lazyWithRetry(() => import("@/components/account/ChangeMain"));
const ADD_LOAD_FAILED = "We couldn\u2019t open that. Check your connection and try again.";

/** Local boundary: a lazy chunk that fails to load must not take the whole settings page down. */
class AddBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    reportClientErrorLazy(error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export const REMOVE_FAILED = "That didn\u2019t work. Check your connection and try again.";

export type SignInEmailsProps = {
  /** Today's EmailSection: shown only when the server switch is off ("Change main email" opens ChangeMain). */
  fallback: ReactNode;
};

function Shell({ children }: { children: ReactNode }) {
  return (
    <section className={CARD} data-testid="settings-signin-emails">
      <h2 className="text-[15px] font-semibold text-[var(--fg)]">Your emails</h2>
      {children}
    </section>
  );
}

/** Keyed by user id: a sheet or "Removed" line never survives an account change. */
export default function SignInEmails(props: SignInEmailsProps) {
  const { user } = useAuth();
  // Not keyed: it outlives an account swap. Leaving the page (or no user) clears the notice.
  useEffect(() => {
    claimJoinedNotice();
    return () => releaseJoinedNotice();
  }, [user?.id]);
  useEffect(() => { if (!user) releaseJoinedNotice(true); }, [user]);
  return <SignInEmailsFor key={user?.id ?? "none"} {...props} />;
}

function SignInEmailsFor({ fallback }: SignInEmailsProps) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: signinEmailsKey(userId),
    queryFn: fetchSigninEmails,
    enabled: !!userId,
    retry: false,
  });
  const [removed, setRemoved] = useState<string | null>(null);
  const [target, setTarget] = useState<SigninEmail | null>(null);
  const [adding, setAdding] = useState(false);
  const [Add, setAdd] = useState(loadAddEmail);
  const [addFailed, setAddFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [changeOpen, setChangeOpen] = useState(false);
  const [Change, setChange] = useState(loadChangeMain);
  const inFlight = useRef(false);

  if (q.data?.kind === "disabled") return <>{fallback}</>;

  // Shared by the list and the error card: a failed first load must not hide "Change main email".
  const changeLink = (
    <button
      type="button"
      className="flex min-h-[44px] w-full items-center justify-center text-[13px] text-[var(--mut)] underline underline-offset-2"
      onClick={() => { setAddFailed(false); setChangeOpen(true); }}
      data-testid="settings-signin-email-change-main"
    >
      Change main email
    </button>
  );
  const changeSheet = changeOpen && (
    <AddBoundary onError={() => { setChangeOpen(false); setAddFailed(true); setChange(loadChangeMain); }}>
      <Suspense fallback={null}>
        <Change onClose={() => setChangeOpen(false)} added={q.data?.kind === "ok" ? q.data.emails.map((e) => e.email) : []} />
      </Suspense>
    </AddBoundary>
  );

  // Error card only with nothing to show: a failed background refetch keeps the list.
  if (q.isError && !q.data) {
    return (
      <>
        <Shell>
          <p role="alert" className={ERR} data-testid="settings-signin-emails-error">
            We couldn&rsquo;t load your emails. Check your connection.
          </p>
          <button type="button" className={OUTLINE} onClick={() => void q.refetch()} disabled={q.isFetching} data-testid="settings-signin-emails-retry">
            Try again
          </button>
          {addFailed && (
            <p role="alert" className={ERR} data-testid="settings-signin-email-add-error">{ADD_LOAD_FAILED}</p>
          )}
          {changeLink}
        </Shell>
        {changeSheet}
      </>
    );
  }

  if (!q.data) {
    return (
      <Shell>
        <div className="space-y-[8px]" data-testid="settings-signin-emails-loading" aria-busy="true">
          <Skeleton className="h-[14px] w-[70%] rounded-[12px]" />
          <Skeleton className="h-[14px] w-[45%] rounded-[12px]" />
          <Skeleton className="h-[44px] w-full rounded-[12px]" />
        </div>
      </Shell>
    );
  }

  const { emails, maxEmails } = q.data;
  const total = 1 + emails.length;
  const showAdd = total < maxEmails;
  const [mainLabel, ...rowLabels] = distinctMasks([user?.email, ...emails.map((e) => e.email)]);
  const labelOf = (e: SigninEmail) => rowLabels[emails.findIndex((x) => x.user_id === e.user_id)] ?? maskEmail(e.email);

  const openRemove = (e: SigninEmail) => {
    setFailed(false);
    setTarget(e);
  };

  const confirmRemove = async () => {
    if (!target || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailed(false);
    const outcome = await removeSigninEmail(target.user_id);
    if (outcome === "failed") {
      setFailed(true);
    } else {
      const gone = target.user_id;
      setRemoved(labelOf(target));
      queryClient.setQueryData<SigninEmailsResult>(signinEmailsKey(userId), (old) =>
        old?.kind === "ok" ? { ...old, emails: old.emails.filter((x) => x.user_id !== gone) } : old,
      );
      setTarget(null);
    }
    // Free the sheet before the refetch: a slow list must not leave the next Remove disabled.
    setBusy(false);
    inFlight.current = false;
    if (outcome !== "failed") await queryClient.invalidateQueries({ queryKey: signinEmailsKey(userId) });
  };

  return (
    <>
      {hasJoinedNotice() && (
        <section className={CARD} data-testid="settings-signin-emails-joined">
          <p role="status" className="text-[15px] leading-[1.4]" style={{ color: OK_FG }}>Done. One profile now.</p>
          <p className={NOTE}>We sent a short notice to both emails.</p>
        </section>
      )}
      <Shell>
        <p className={NOTE}>Sign in with any of these. They all open this account.</p>
        {removed && (
          <p role="status" className="text-[13px] leading-[1.4]" style={{ color: OK_FG }} data-testid="settings-signin-emails-removed">
            Removed. {removed} no longer opens this account.
          </p>
        )}
        <div className={ROW} data-testid="settings-signin-email-main">
          <div className="min-w-0">
            <p className="truncate text-[15px] leading-[1.4] text-[var(--fg)]">{mainLabel}</p>
            <p className={NOTE}>Main email &middot; our emails go here</p>
          </div>
          <span
            className="shrink-0 rounded-[8px] px-[8px] py-[2px] text-[11px] font-semibold"
            style={{ backgroundColor: OK_BG, color: OK_FG }}
          >
            Main
          </span>
        </div>
        {emails.map((e, i) => (
          <div key={e.user_id} className={ROW} data-testid="settings-signin-email-row">
            <div className="min-w-0">
              <p className="truncate text-[15px] leading-[1.4] text-[var(--fg)]">{rowLabels[i]}</p>
              <p className={NOTE}>{addedLabel(e.joined_at)}</p>
            </div>
            <button type="button" className={REMOVE_BTN} onClick={() => openRemove(e)} data-testid="settings-signin-email-remove">
              Remove
            </button>
          </div>
        ))}
        {showAdd && (
          <button type="button" className={OUTLINE} onClick={() => { setRemoved(null); setAddFailed(false); setAdding(true); }} data-testid="settings-signin-email-add">
            Add another email
          </button>
        )}
        {addFailed && (
          <p role="alert" className={ERR} data-testid="settings-signin-email-add-error">{ADD_LOAD_FAILED}</p>
        )}
        {changeLink}
        {total >= 2 ? (
          <p className={NOTE} data-testid="settings-signin-emails-limit">Up to {maxEmails} emails. At {maxEmails} the add button goes away.</p>
        ) : showAdd ? (
          <p className={NOTE} data-testid="settings-signin-emails-hint">Have tickets under another email? Add it here.</p>
        ) : null}
        <Dialog.Root open={target !== null} onOpenChange={(o) => { if (!o && !busy) setTarget(null); }}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50" style={{ background: "rgba(0,0,0,.6)" }} />
            <Dialog.Content
              aria-describedby={undefined}
              data-testid="settings-signin-email-remove-sheet"
              onEscapeKeyDown={(ev) => { if (busy) ev.preventDefault(); }}
              onPointerDownOutside={(ev) => { if (busy) ev.preventDefault(); }}
              onInteractOutside={(ev) => { if (busy) ev.preventDefault(); }}
              className="fixed inset-x-0 bottom-0 z-50 flex w-full flex-col"
              style={{ background: "#1d1a15", color: "#f6f1e7", borderRadius: "20px 20px 0 0", padding: "16px 16px 28px", gap: 12 }}
            >
              <div className="flex items-center justify-between">
                <Dialog.Title className="m-0 text-left" style={{ fontSize: 20, fontWeight: 800 }}>Remove this email?</Dialog.Title>
                <button
                  type="button"
                  aria-label="Close"
                  disabled={busy}
                  onClick={() => setTarget(null)}
                  className="inline-flex h-[44px] w-[44px] items-center justify-center border-0"
                  style={{ borderRadius: 12, background: "#231f19", color: "#f6f1e7", fontSize: 18 }}
                >
                  &#10005;
                </button>
              </div>
              <p className="break-all text-[15px] leading-[1.4]">
                {target ? labelOf(target) : ""} will stop opening this account. Your tickets and profile stay here.
              </p>
              {failed && <p role="alert" className="text-[13px] leading-[1.4]" style={{ color: "#ff8a7a" }} data-testid="settings-signin-email-remove-error">{REMOVE_FAILED}</p>}
              <button
                type="button"
                disabled={busy}
                onClick={() => void confirmRemove()}
                data-testid="settings-signin-email-remove-confirm"
                className="inline-flex min-h-[44px] w-full items-center justify-center border-0 text-[14px] font-semibold disabled:opacity-60"
                style={{ borderRadius: 12, background: "#ff8a7a", color: "#15120e" }}
              >
                Remove email
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setTarget(null)}
                data-testid="settings-signin-email-remove-keep"
                className="inline-flex min-h-[44px] w-full items-center justify-center bg-transparent text-[14px] font-semibold disabled:opacity-60"
                style={{ borderRadius: 12, border: "1px solid #2e2922", color: "#f6f1e7" }}
              >
                Keep it
              </button>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </Shell>
      {changeSheet}
      {adding && (
        <AddBoundary onError={() => { setAdding(false); setAddFailed(true); setAdd(loadAddEmail); }}>
          <Suspense fallback={null}>
            <Add
              onListChanged={() => void queryClient.invalidateQueries({ queryKey: signinEmailsKey(userId) })}
              onClose={(refetch) => {
                setAdding(false);
                if (refetch) void queryClient.invalidateQueries({ queryKey: signinEmailsKey(userId) });
              }}
            />
          </Suspense>
        </AddBoundary>
      )}
    </>
  );
}
