// Several emails C4a: full-screen "Change main email" (mockup v4 screen 19).
// Loaded with lazy() from SignInEmails only when flags.severalEmails is ON.
import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useAuth } from "@/hooks/useAuth";
import { maskEmail } from "@/lib/accountSwap";
import { getSupabase } from "@/integrations/supabase/getSupabase";
import { distinctMasks } from "@/lib/signinEmails";
import { isPlausibleEmail } from "@/modules/organiser/shared/emailShape";

const NOTE = "text-[13px] leading-[1.4] text-[var(--mut)]";
const ERR = "text-[13px] leading-[1.4] text-[var(--danger)]";
const SOLID =
  "inline-flex min-h-[44px] w-full items-center justify-center rounded-[12px] border-0 bg-[var(--btn)] px-[16px] text-[14px] font-semibold text-[var(--btnfg)] disabled:border-0 disabled:bg-[var(--card2)] disabled:text-[var(--mut)]";

const FAILED =
  "We could not change your email. If that address already has an account, use a different one. Otherwise check your connection and try again.";
const ALREADY_ADDED = "That email is already on this account.";

export default function ChangeMain({ onClose, added }: { onClose: () => void; added: ReadonlyArray<string> }) {
  const { user } = useAuth();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const current = user?.email ?? null;
  const pending = user?.new_email ?? sentTo;
  const typed = value.trim();
  const lower = typed.toLowerCase();
  const same = current !== null && lower === current.toLowerCase();
  const dupe = added.some((e) => e.trim().toLowerCase() === lower);
  const reason = !typed
    ? "Type the new email address you want to use."
    : !isPlausibleEmail(typed)
      ? "That doesn't look like an email address yet."
      : same
        ? "That's the email you already use. Type a new one."
        : null;
  const canSend = reason === null && !dupe;

  const submit = async () => {
    if (inFlight.current || !canSend) return;
    inFlight.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const supabase = await getSupabase();
      const { error } = await supabase.auth.updateUser({ email: typed });
      if (!alive.current) return;
      if (error) setFailed(true);
      else {
        setSentTo(typed);
        setValue("");
      }
    } catch {
      if (alive.current) setFailed(true);
    } finally {
      inFlight.current = false;
      if (alive.current) setBusy(false);
    }
  };

  const [mainMask, pendingMask] = distinctMasks([current, pending]);

  return (
    <Dialog.Root open onOpenChange={(o) => { if (!o) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          data-testid="change-main"
          className="org-theme fixed inset-0 z-[80] flex flex-col gap-[12px] overflow-y-auto bg-[var(--bg)] px-[16px] py-[12px] leading-[1.4] text-[var(--fg)] outline-none"
        >
          <div className="flex items-center justify-between gap-[8px]">
            <Dialog.Title asChild>
              <h1 className="text-[22px] font-extrabold">Change main email</h1>
            </Dialog.Title>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[12px] border-0 bg-[var(--card2)] text-[18px] text-[var(--fg)]"
            >
              &#10005;
            </button>
          </div>
          <p className="text-[15px] leading-[1.4]">
            Your main email is {current ? maskEmail(current) : "hidden"}. Our emails go there.
          </p>
          {pending && (
            <p role="status" className="text-[14px] leading-[1.4]" data-testid="change-main-pending">
              Almost there: check both inboxes. We sent a link to {current ? mainMask : "your current address"} and to {pendingMask}. Open both
              links to switch to {pendingMask}; until then you still sign in with {current ? mainMask : "your current email"}.
            </p>
          )}
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            autoCapitalize="none"
            spellCheck={false}
            aria-label="Your new email"
            placeholder="you@example.com"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="min-h-[44px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--bg)] px-[12px] text-[16px] text-[var(--fg)]"
            data-testid="change-main-input"
          />
          {dupe && <p role="alert" className={ERR} data-testid="change-main-dupe">{ALREADY_ADDED}</p>}
          {!dupe && reason && typed && <p className={NOTE} data-testid="change-main-reason">{reason}</p>}
          {failed && <p role="alert" className={ERR} data-testid="change-main-error">{FAILED}</p>}
          <button type="button" className={SOLID} disabled={busy || !canSend} onClick={() => void submit()} data-testid="change-main-send">
            {busy ? "Sending\u2026" : "Send links"}
          </button>
          <p className={NOTE}>Same as today: you open one link in each inbox.</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
