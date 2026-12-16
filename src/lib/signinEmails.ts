// Several emails C2: the sign-in emails list on Account settings.
// Server (admin repo, already live): my_signin_emails_v1() and
// remove_signin_email_v1(p_doorway_user_id). Not in the generated types yet, so
// both go through rpcLoose (the one narrow cast), the way accountSettings.ts does.
// Behind flags.severalEmails: this module is only loaded (lazy) when the switch is ON.
import { rpcLoose } from '@/integrations/supabase/rpcLoose';

export type SigninEmail = { user_id: string; email: string; joined_at: string };

/** ok = the ADDED emails (the main one is the signed-in user's own email); disabled = server switch off. */
export type SigninEmailsResult =
  | { kind: 'ok'; maxEmails: number; emails: SigninEmail[] }
  | { kind: 'disabled' };

export type RemoveOutcome = 'removed' | 'not_joined' | 'failed';

export const signinEmailsKey = (userId: string | null | undefined) => ['signin-emails', userId ?? null] as const;

const DEFAULT_MAX = 3;

/** Throws on anything but ok / disabled, so react-query shows the error state. */
export async function fetchSigninEmails(): Promise<SigninEmailsResult> {
  const { data, error } = await rpcLoose('my_signin_emails_v1');
  if (error) throw new Error(error.message);
  const d = (data ?? {}) as { ok?: boolean; error?: string; max_emails?: number; emails?: unknown };
  if (d.ok === true) {
    const emails = Array.isArray(d.emails)
      ? (d.emails as SigninEmail[]).filter((e) => e && typeof e.user_id === 'string' && typeof e.email === 'string')
      : [];
    const maxEmails = typeof d.max_emails === 'number' && d.max_emails > 0 ? d.max_emails : DEFAULT_MAX;
    return { kind: 'ok', maxEmails, emails };
  }
  if (d.error === 'disabled') return { kind: 'disabled' };
  throw new Error(d.error ?? 'unknown');
}

/** One call. not_joined = already gone (the caller refetches and shows the removed line). */
export async function removeSigninEmail(doorwayUserId: string): Promise<RemoveOutcome> {
  try {
    const { data, error } = await rpcLoose('remove_signin_email_v1', { p_doorway_user_id: doorwayUserId });
    if (error) return 'failed';
    const d = (data ?? {}) as { ok?: boolean; error?: string };
    if (d.ok === true) return 'removed';
    if (d.error === 'not_joined') return 'not_joined';
    return 'failed';
  } catch {
    return 'failed';
  }
}

const ADDED_FMT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' });

/** "Added 16 Dec" (Europe/London). An unreadable date drops the date, never shows "Invalid". */
export function addedLabel(joinedAt: string): string {
  const d = new Date(joinedAt);
  return Number.isNaN(d.getTime()) ? 'Added' : `Added ${ADDED_FMT.format(d)}`;
}
