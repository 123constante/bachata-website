// Several emails C2: the sign-in emails list on Account settings.
// Server (admin repo, already live): my_signin_emails_v1() and
// remove_signin_email_v1(p_doorway_user_id). Not in the generated types yet, so
// both go through rpcLoose (the one narrow cast), the way accountSettings.ts does.
// Behind flags.severalEmails: this module is only loaded (lazy) when the switch is ON.
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { maskEmail } from '@/lib/accountSwap';
import { getSupabase } from '@/integrations/supabase/getSupabase';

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

const DAY_FMT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });

/** "Added 16 Dec", or "Added today" on the same Europe/London day. An unreadable date drops the date, never shows "Invalid". */
export function addedLabel(joinedAt: string, now: Date = new Date()): string {
  const d = new Date(joinedAt);
  if (Number.isNaN(d.getTime())) return 'Added';
  if (DAY_FMT.format(d) === DAY_FMT.format(now)) return 'Added today';
  return `Added ${ADDED_FMT.format(d)}`;
}

const DOTS = '\u2022\u2022\u2022\u2022';

function maskWith(email: string, n: number): string {
  if (n <= 2) return maskEmail(email);
  const at = email.lastIndexOf('@');
  const local = at < 0 ? email : email.slice(0, at);
  if (n >= local.length) return email;
  return `${local.slice(0, n)}${DOTS}${at < 0 ? '' : email.slice(at)}`;
}

/**
 * One display text per email, same order. No collision = today's maskEmail.
 * Two that mask the same get more leading characters until they differ
 * (the full address if needed), so Remove never names the wrong email.
 */
export function distinctMasks(emails: ReadonlyArray<string | null | undefined>): string[] {
  const list = emails.map((e) => e ?? '');
  const n = list.map(() => 2);
  for (;;) {
    const masks = list.map((e, i) => maskWith(e, n[i]));
    const seen = new Map<string, number[]>();
    masks.forEach((m, i) => { if (m) seen.set(m, [...(seen.get(m) ?? []), i]); });
    let grew = false;
    for (const idx of seen.values()) {
      if (idx.length < 2) continue;
      for (const i of idx) {
        if (masks[i] !== list[i]) { n[i] += 1; grew = true; }
      }
    }
    if (!grew) return masks;
  }
}

// ---- Several emails C3a: the add-another-email calls (server live, switch off in prod). ----
// Every call returns a plain result and never throws: a throw or a bad reply is 'failed'.

type AddCallFail = { ok: false; error: string };
export type RequestResult = { ok: true; error?: undefined } | AddCallFail;
export type ConfirmResult = { ok: true; error?: undefined; needsLogin: boolean; otherUserId: string | null } | AddCallFail;
export type LoginResult = { ok: true; error?: undefined; otherUserId: string } | AddCallFail;
export type JoinAccount = { userId: string; isMe: boolean; kept: boolean; displayName: string | null; lastUsedAt: string | null };
export type JoinPreview = { keptUserId: string; canJoin: boolean; refusals: string[]; accounts: JoinAccount[] };
export type PreviewResult = { ok: true; error?: undefined; preview: JoinPreview } | AddCallFail;
export type JoinResult = { ok: true; error?: undefined } | AddCallFail;

const FAILED: AddCallFail = { ok: false, error: 'failed' };
const asObj = (v: unknown) => ((v && typeof v === 'object' ? v : {}) as Record<string, unknown>);
const errOf = (d: Record<string, unknown>): AddCallFail => ({ ok: false, error: typeof d.error === 'string' ? d.error : 'failed' });

/** Step 1: email the 6-digit code. */
export async function requestSigninEmail(email: string): Promise<RequestResult> {
  try {
    const { data, error } = await rpcLoose('request_signin_email_v1', { p_email: email });
    if (error) return FAILED;
    const d = asObj(data);
    return d.ok === true ? { ok: true } : errOf(d);
  } catch {
    return FAILED;
  }
}

/** Step 2: the code works once. needs_login = that email has no login yet. */
export async function confirmSigninEmail(code: string): Promise<ConfirmResult> {
  try {
    const { data, error } = await rpcLoose('confirm_signin_email_v1', { p_code: code });
    if (error) return FAILED;
    const d = asObj(data);
    if (d.ok !== true) return errOf(d);
    if (d.needs_login === true) return { ok: true, needsLogin: true, otherUserId: null };
    if (typeof d.other_user_id === 'string') return { ok: true, needsLogin: false, otherUserId: d.other_user_id };
    return FAILED;
  } catch {
    return FAILED;
  }
}

/** Step 3: give a login-less email its account. Non-2xx = failed. */
export async function createSigninLogin(email: string): Promise<LoginResult> {
  try {
    const supabase = await getSupabase();
    const { data, error } = await supabase.functions.invoke('account-signin-add', { body: { email } });
    if (error) return FAILED;
    const d = asObj(data);
    if (d.ok === true && typeof d.other_user_id === 'string') return { ok: true, otherUserId: d.other_user_id };
    return d.ok === false ? errOf(d) : FAILED;
  } catch {
    return FAILED;
  }
}

/** Step 4: who would be kept, and can the two accounts join. */
export async function previewSigninJoin(otherUserId: string): Promise<PreviewResult> {
  try {
    const { data, error } = await rpcLoose('join_preview_signin_email_v1', { p_other_user_id: otherUserId });
    if (error) return FAILED;
    const d = asObj(data);
    if (d.ok !== true) return errOf(d);
    return {
      ok: true,
      preview: {
        keptUserId: String(d.kept_user_id ?? ''),
        canJoin: d.can_join === true,
        refusals: Array.isArray(d.refusals) ? d.refusals.filter((x): x is string => typeof x === 'string') : [],
        accounts: Array.isArray(d.accounts) ? d.accounts.map(asObj).map((a) => ({
          userId: String(a.user_id ?? ''),
          isMe: a.is_me === true,
          kept: a.kept === true,
          displayName: typeof a.display_name === 'string' && a.display_name.trim() ? a.display_name : null,
          lastUsedAt: typeof a.last_used_at === 'string' ? a.last_used_at : null,
        })) : [],
      },
    };
  } catch {
    return FAILED;
  }
}

/** Step 5: the join. Always both arguments. */
export async function joinSigninEmail(otherUserId: string, keptUserId: string): Promise<JoinResult> {
  try {
    const { data, error } = await rpcLoose('join_signin_email_v1', { p_other_user_id: otherUserId, p_kept_user_id: keptUserId });
    if (error) return FAILED;
    const d = asObj(data);
    return d.ok === true ? { ok: true } : errOf(d);
  } catch {
    return FAILED;
  }
}

const USED_FMT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' });

/** "used 16 Dec" (Europe/London); a missing or unreadable date gives '' (no "used" part). */
export function usedLabel(lastUsedAt: string | null): string {
  const d = lastUsedAt ? new Date(lastUsedAt) : null;
  return d && !Number.isNaN(d.getTime()) ? `used ${USED_FMT.format(d)}` : '';
}

// Joined notice (C3b): module-level so it survives the remount an account swap causes.
// `survive` is true from the join until the remounted page picks it up.
let joined: { survive: boolean } | null = null;
export const setJoinedNotice = (survive: boolean): void => {
  joined = { survive };
  if (survive) void armJoinedNoticeSignOut();
};
// One listener for the life of the tab: SIGNED_OUT clears the notice even when the page is already unmounted.
let armed = false;
async function armJoinedNoticeSignOut(): Promise<void> {
  if (armed) return;
  armed = true;
  try {
    const supabase = await getSupabase();
    supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') joined = null; });
  } catch {
    armed = false;
  }
}
export const hasJoinedNotice = (): boolean => joined !== null;
/** Page mount: the notice lives on, and the next unmount may clear it. */
export const claimJoinedNotice = (): void => { if (joined) joined.survive = false; };
/** Page unmount or sign out: clear unless a swap is about to remount the page. */
export const releaseJoinedNotice = (force = false): void => { if (force || !joined?.survive) joined = null; };
