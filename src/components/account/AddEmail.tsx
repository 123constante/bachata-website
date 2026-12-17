// Several emails C3a: "Add another email" (type, code, added). Full-screen Radix Dialog.
// Loaded with lazy() from SignInEmails only when the add button is tapped (flags.severalEmails ON),
// so switch OFF fetches nothing. Server calls live in src/lib/signinEmails.ts.
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useAuth } from "@/hooks/useAuth";
import { forgetSettledSwaps, maskEmail, setSwapPhase, settleAccountSwap } from "@/lib/accountSwap";
import { getSupabase } from "@/integrations/supabase/getSupabase";
import JoinScreen, { type JoinScreenKind } from "@/components/account/JoinViews";
import {
  confirmSigninEmail,
  createSigninLogin,
  distinctMasks,
  fetchSigninEmails,
  joinSigninEmail,
  previewSigninJoin,
  requestSigninEmail,
  releaseJoinedNotice,
  setJoinedNotice,
  type JoinAccount,
  type JoinPreview,
} from "@/lib/signinEmails";

const NOTE = "text-[13px] leading-[1.4] text-[var(--mut)]";
const ERR = "text-[13px] leading-[1.4] text-[var(--danger)]";
const SOLID =
  "inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--r-ctl)] border-0 bg-[var(--btn)] px-[16px] text-[14px] font-semibold text-[var(--btnfg)] disabled:bg-[var(--card2)] disabled:text-[var(--mut)]";
const LINK = "inline-flex min-h-[44px] w-full items-center justify-center border-0 bg-transparent text-[13px] text-[var(--mut)] underline underline-offset-2";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY = ["", "", "", "", "", ""];

type View = "type" | "code" | "added" | "fallback" | JoinScreenKind;
type Problem = "send_failed" | "taken" | "max" | "rate" | "invalid" | "wrong" | "runout" | "net" | null;

const TEXT: Record<Exclude<Problem, null>, string> = {
  send_failed: "We couldn\u2019t send the code. Your email is still here. Try again.",
  taken: "That email is already on this account.",
  max: "You already have 3 emails.",
  rate: "Too many codes. Try again in an hour.",
  invalid: "Type the email you want to add.",
  wrong: "That code isn\u2019t right. Change a digit and try again.",
  runout: "That code has run out. Nothing changed.",
  net: "We couldn\u2019t check the code. Your digits are still here. Try again.",
};

const SEND_PROBLEM: Record<string, Problem> = { own_email: "taken", already_added: "taken", max_emails: "max", rate_limited: "rate", invalid_email: "invalid" };
const CODE_PROBLEM: Record<string, Problem> = { wrong_code: "wrong", expired: "runout", too_many_attempts: "runout", no_pending_request: "runout", code_required: "runout", failed: "net" };

const REFUSED = ["message_us", "both_sell_or_organise", "join_move_both_organise"];

/** Every case that is not "auto-joined" (the email already had a login, kept is not me, can_join is false). */
function routeOtherCases(preview: JoinPreview): { view: View; problem?: Problem } {
  const r = preview.refusals;
  if (preview.canJoin) return { view: "keep" };
  if (r.some((x) => REFUSED.includes(x))) return { view: "refused" };
  if (r.includes("already_joined")) return { view: "type", problem: "taken" };
  if (r.includes("max_emails")) return { view: "type", problem: "max" };
  if (r.includes("code_required")) return { view: "code", problem: "runout" };
  return { view: "fallback" };
}

type Resume = { needsLogin: boolean; otherUserId: string | null };

export default function AddEmail({ onClose, onListChanged }: { onClose: (refetch: boolean) => void; onListChanged?: () => void }) {
  const { user, signOut } = useAuth();
  const myId = user?.id ?? "";
  const [view, setView] = useState<View>("type");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(EMPTY);
  const [problem, setProblem] = useState<Problem>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [freshCode, setFreshCode] = useState(true);
  const [runOut, setRunOut] = useState(false);
  const inFlight = useRef(false);
  // Closed (unmounted) = no later step may start. passed = step 2 worked; joinSent = a join left and may have landed.
  const alive = useRef(true);
  const passed = useRef(false);
  const joinSent = useRef(false);
  const joinFlight = useRef(false);
  const joinTarget = useRef<{ other: string; kept: string; keptMe: boolean } | null>(null);
  const [accounts, setAccounts] = useState<JoinAccount[]>([]);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const resume = useRef<Resume | null>(null);
  const cells = useRef<Array<HTMLInputElement | null>>([]);

  const clean = email.trim();
  const valid = EMAIL_RE.test(clean);
  const code = digits.join("");

  const guard = async (fn: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await fn();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const send = (fromCode: boolean) =>
    guard(async () => {
      setProblem(null);
      const r = await requestSigninEmail(clean);
      if (r.ok) {
        resume.current = null;
        setDigits(EMPTY);
        setFreshCode(true);
        setRunOut(false);
        setView("code");
        return;
      }
      if (r.error === "disabled") return onClose(true);
      const p = SEND_PROBLEM[r.error] ?? "send_failed";
      if (p === "taken") setBlocked(clean);
      // On the code screen only rate_limited has its own line; anything else stays a send failure.
      setProblem(fromCode && p !== "rate" ? "send_failed" : p);
    });

  const show = (other: string, preview: JoinPreview) => {
    const route = routeOtherCases(preview);
    if (route.view === "keep") {
      joinTarget.current = { other, kept: preview.keptUserId, keptMe: preview.keptUserId === myId };
      setAccounts(preview.accounts);
    }
    if (route.problem) {
      setProblem(route.problem);
      if (route.problem === "taken") setBlocked(clean);
      if (route.view === "code") { setFreshCode(false); setRunOut(true); resume.current = null; }
    }
    setView(route.view);
  };

  // The signed-in session became the closed account: settle the swap (same helper the sign-in code uses).
  const swapAway = async (signOutIfNone = true): Promise<boolean> => {
    forgetSettledSwaps();
    try {
      const supabase = await getSupabase();
      const { data } = await supabase.auth.getSession();
      const res = await settleAccountSwap(data.session, signOut);
      if (res === "none" && signOutIfNone) {
        await signOut();
        setSwapPhase("failed");
      }
      return res === "swapped";
    } catch {
      // The swap step itself broke: never stay on the closed account behind "Joining".
      try { await signOut(); } catch { /* signed out or not, show the failed screen */ }
      setSwapPhase("failed");
      return false;
    }
  };

  // Lost reply: the notice goes up BEFORE the swap (the swap remounts the page, which must
  // find it), and comes down again when no swap happened.
  const swapAwayWithNotice = async (): Promise<boolean> => {
    setJoinedNotice(true);
    const swapped = await swapAway(false);
    if (!swapped) releaseJoinedNotice(true);
    return swapped;
  };

  const join = async () => {
    const t = joinTarget.current;
    if (!t || joinFlight.current) return;
    joinFlight.current = true;
    try {
      setView("joining");
      joinSent.current = true;
      const j = await joinSigninEmail(t.other, t.kept);
      if (!alive.current) {
        // Closed while the join ran: refresh the list when the reply lands; a swap still has to happen.
        if (j.ok) {
          if (t.keptMe) { setJoinedNotice(false); onListChanged?.(); } else { setJoinedNotice(true); await swapAway(); }
        } else if (!t.keptMe && (j.error === "failed" || j.error === "code_required")) {
          // Reply lost: the swap shows whether the join landed (it never signs out when it did not).
          await swapAwayWithNotice();
        }
        return;
      }
      if (j.ok) {
        if (t.keptMe) {
          setJoinedNotice(false);
          return onClose(true);
        }
        setJoinedNotice(true);
        await swapAway();
        return onClose(true);
      }
      if (j.error === "kept_changed") {
        const p = await previewSigninJoin(t.other);
        if (!alive.current) return;
        return p.ok ? show(t.other, p.preview) : setView("failed");
      }
      if (j.error === "disabled") return onClose(true);
      if (j.error === "code_required") {
        if (t.keptMe) {
          try {
            const l = await fetchSigninEmails();
            if (l.kind === "ok" && l.emails.some((e) => e.email.trim().toLowerCase() === clean.toLowerCase())) {
              setJoinedNotice(false);
              return onClose(true);
            }
          } catch { /* fall through */ }
        } else if (await swapAwayWithNotice()) {
          return onClose(true);
        }
        if (!alive.current) return;
        setProblem("runout");
        setRunOut(true);
        resume.current = null;
        return setView("code");
      }
      if (j.error !== "failed") {
        // A refusal from the join itself: ask again and route like the first preview.
        const p = await previewSigninJoin(t.other);
        if (!alive.current) return;
        return p.ok && !p.preview.canJoin ? show(t.other, p.preview) : setView("failed");
      }
      if (!t.keptMe && (await swapAwayWithNotice())) {
        // The reply was lost but the swap shows the join landed.
        return onClose(true);
      }
      if (t.keptMe && j.error === "failed") {
        try {
          const l = await fetchSigninEmails();
          if (l.kind === "ok" && l.emails.some((e) => e.email.trim().toLowerCase() === clean.toLowerCase())) {
            setJoinedNotice(false);
            return onClose(true);
          }
        } catch { /* keep the failed view */ }
      }
      if (alive.current) setView("failed");
    } finally {
      joinFlight.current = false;
    }
  };

  // Steps 3 to 5, resumable: the code (step 2) is never asked again once it worked.
  const advance = async () => {
    const r = resume.current;
    if (!r) return;
    const stop = async (error: string) => {
      if (!alive.current) return;
      if (error === "disabled") return onClose(true);
      const p = CODE_PROBLEM[error];
      // A join was sent and its reply was lost: the code is used up, but the email may be on the list.
      if (error === "code_required" && joinSent.current) {
        try {
          const l = await fetchSigninEmails();
          if (l.kind === "ok" && l.emails.some((e) => e.email.trim().toLowerCase() === clean.toLowerCase())) {
            onListChanged?.();
            if (alive.current) setView("added");
            return;
          }
        } catch {
          /* keep the run out view */
        }
        if (!alive.current) return;
      }
      if (p) {
        setProblem(p);
        setFreshCode(p === "wrong" || p === "net");
        setRunOut(p === "runout");
        if (p === "runout") resume.current = null;
      } else setView("fallback");
    };
    if (r.needsLogin && !r.otherUserId) {
      const l = await createSigninLogin(clean);
      if (!alive.current) return;
      if (!l.ok) return stop(l.error);
      r.otherUserId = l.otherUserId;
    }
    const other = r.otherUserId;
    if (!other) return stop("failed");
    for (let i = 0; i < 3; i += 1) {
      if (!alive.current) return;
      const p = await previewSigninJoin(other);
      if (!alive.current) return;
      if (!p.ok) return stop(p.error);
      if (!(r.needsLogin && p.preview.canJoin && p.preview.keptUserId === myId)) {
        show(other, p.preview);
        return;
      }
      joinSent.current = true;
      const j = await joinSigninEmail(other, p.preview.keptUserId);
      if (!alive.current) {
        // Closed while the join ran: it cannot be cancelled, so the list is refreshed when the reply lands.
        if (j.ok) onListChanged?.();
        return;
      }
      if (j.ok) {
        setView("added");
        return;
      }
      if (j.error !== "kept_changed") return stop(j.error);
    }
    setView("fallback");
  };

  const check = () =>
    guard(async () => {
      setProblem(null);
      if (!resume.current) {
        const c = await confirmSigninEmail(code);
        if (!c.ok) {
          if (c.error === "disabled") return onClose(true);
          const p = CODE_PROBLEM[c.error] ?? "net";
          setFreshCode(p === "wrong" || p === "net");
          setRunOut(p === "runout");
          setProblem(p);
          return;
        }
        passed.current = true;
        resume.current = { needsLogin: c.needsLogin, otherUserId: c.otherUserId };
      }
      if (!alive.current) return;
      await advance();
    });

  const setDigit = (i: number, v: string) => {
    const all = v.replace(/\D/g, "");
    if (all.length >= 6) {
      // Phone autofill: the whole code arrives in one box. Spread it exactly like paste.
      const t = all.slice(0, 6);
      setDigits(Array.from({ length: 6 }, (_, k) => t[k] ?? ""));
      cells.current[5]?.focus();
      return;
    }
    const d = all.slice(-1);
    setDigits((cur) => cur.map((x, k) => (k === i ? d : x)));
    if (d && i < 5) cells.current[i + 1]?.focus();
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      setDigits((cur) => cur.map((x, k) => (k === i - 1 ? "" : x)));
      cells.current[i - 1]?.focus();
    }
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const t = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!t) return;
    e.preventDefault();
    setDigits(Array.from({ length: 6 }, (_, k) => t[k] ?? ""));
    cells.current[Math.min(t.length, 5)]?.focus();
  };

  const masked = maskEmail(clean);
  const joinMasks = distinctMasks([user?.email, clean]);
  const [newLabel, mainLabel] = distinctMasks([clean, user?.email]);
  const closeNow = () => onClose(view === "added" || passed.current); // read the ref at click time

  const bad = view === "type" ? problem !== null : problem === "wrong" || problem === "runout";
  const joinKind = view === "keep" || view === "joining" || view === "failed" || view === "refused" ? view : null;
  const title = { type: "Add another email", code: "Enter the code", added: "Email added", fallback: "Add another email" }[view as "type"] ?? "";
  const inputCls = "min-h-[44px] w-full rounded-[var(--r-ctl)] border bg-[var(--bg)] px-[12px] text-[16px] text-[var(--fg)]";

  return (
    <Dialog.Root open onOpenChange={(o) => { if (!o) closeNow(); }}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          data-testid="add-email"
          className={`org-theme fixed inset-0 z-[80] flex flex-col gap-[12px] overflow-y-auto bg-[var(--bg)] leading-[1.4] text-[var(--fg)] outline-none ${joinKind ? "px-[16px] pb-[96px] pt-[16px]" : "px-[16px] py-[12px]"}`}
        >
          {joinKind && (
            <JoinScreen kind={joinKind} accounts={accounts} masks={[joinMasks[0], joinMasks[1]]} onJoin={() => void join()} onClose={closeNow} />
          )}
          {!joinKind && <div className="flex items-center justify-between gap-[8px]">
            <Dialog.Title asChild>
              <h1 className="text-[22px] font-extrabold">{title}</h1>
            </Dialog.Title>
            <button
              type="button"
              aria-label="Close"
              onClick={closeNow}
              className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[12px] border-0 bg-[var(--card2)] text-[18px] text-[var(--fg)]"
            >
              &#10005;
            </button>
          </div>}

          {view === "type" && (
            <>
              {!problem && <p className="text-[15px] leading-[1.4]">We&rsquo;ll send a 6-digit code to that email.</p>}
              <input
                type="email"
                autoFocus
                aria-label="Your other email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => { setEmail(e.target.value); if (problem && problem !== "send_failed") setProblem(null); }}
                style={{ borderColor: bad ? "var(--danger)" : "var(--line-strong)" }}
                className={inputCls}
              />
              {problem && (
                <p role="alert" className={ERR}>{TEXT[problem]}</p>
              )}
              <button type="button" className={SOLID} disabled={busy || !valid || blocked === clean} onClick={() => void send(false)}>
                {busy ? "Sending\u2026" : "Send code"}
              </button>
              {!valid && !problem && <p className={NOTE}>Type the email you want to add.</p>}
            </>
          )}

          {view === "code" && (
            <>
              <p className={NOTE}>We sent a code to {masked}.{freshCode ? " It works for 15 minutes." : ""}</p>
              <div className="grid grid-cols-6 gap-[8px]">
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => { cells.current[i] = el; }}
                    aria-label={`Digit ${i + 1}`}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={d}
                    autoFocus={i === 0}
                    onChange={(e) => setDigit(i, e.target.value)}
                    onKeyDown={(e) => onKey(i, e)}
                    onPaste={onPaste}
                    style={{ borderColor: bad ? "var(--danger)" : "var(--line-strong)" }}
                    className="h-[52px] w-full min-w-0 rounded-[var(--r-ctl)] border bg-[var(--bg)] text-center text-[22px] font-bold text-[var(--fg)]"
                  />
                ))}
              </div>
              {problem && <p role="alert" className={ERR}>{TEXT[problem]}</p>}
              {runOut ? (
                <button type="button" className={SOLID} disabled={busy} onClick={() => void send(true)}>
                  {busy ? "Sending\u2026" : "Send a new code"}
                </button>
              ) : (
                <button type="button" className={SOLID} disabled={busy || code.length < 6} onClick={() => void check()}>
                  {problem === "net" ? "Try again" : "Check code"}
                </button>
              )}
              <button
                type="button"
                className={LINK}
                disabled={busy}
                onClick={() => { resume.current = null; setProblem(null); setView("type"); }}
              >
                Change email
              </button>
            </>
          )}

          {view === "added" && (
            <>
              <p className="text-[15px] leading-[1.4]">You can now sign in with {mainLabel} or {newLabel}.</p>
              <p className={NOTE}>We sent a short notice to both.</p>
              <button type="button" className={SOLID} onClick={() => onClose(true)}>Done</button>
            </>
          )}

          {view === "fallback" && (
            <>
              <p role="alert" className={ERR}>We couldn&rsquo;t add that email. Nothing changed.</p>
              <button type="button" className={SOLID} onClick={() => onClose(true)}>Done</button>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
