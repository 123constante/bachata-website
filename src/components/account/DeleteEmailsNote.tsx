// Several emails C4a: on the delete page, names the emails that will stop opening the account
// (mockup v4 screen 17). Loaded with lazy() only when flags.severalEmails is ON.
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { distinctMasks, fetchSigninEmails, signinEmailsKey } from "@/lib/signinEmails";

export default function DeleteEmailsNote() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const q = useQuery({ queryKey: signinEmailsKey(userId), queryFn: fetchSigninEmails, enabled: !!userId, retry: false });
  if (!q.data || q.data.kind !== "ok") return null;
  const added = q.data.emails;
  if (added.length === 0) return null;
  // No main email (e.g. a phone sign-in): its empty mask is left out, so the line never starts with " and ".
  const masks = distinctMasks([user?.email, ...added.map((e) => e.email)]).filter((m) => m !== "");
  const two = added.length === 1;
  const names = masks.length < 2 ? (masks[0] ?? "") : two ? `${masks[0]} and ${masks[1]}` : `${masks.slice(0, -1).join(", ")} and ${masks[masks.length - 1]}`;
  return (
    <section
      className="space-y-[8px] rounded-[var(--r-card)] border border-[var(--line)] bg-[var(--card)] p-[16px]"
      data-testid="delete-signin-emails-note"
    >
      <h2 className="text-[15px] font-semibold text-[var(--fg)]">{two ? "Both emails are on this account" : "All your emails are on this account"}</h2>
      <p className="text-[15px] text-[var(--fg)]">{names} will {two ? "both" : "all"} stop opening it.</p>
      <p className="text-[15px] text-[var(--fg)]">Sign in with {two ? "either" : "any"} one within 30 days to undo.</p>
    </section>
  );
}
