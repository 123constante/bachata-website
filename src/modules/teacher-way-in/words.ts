// The lines /teach shows for a refused or failed answer. The drawn ones are word for word.
import type { useEmailCodeSignIn } from '@/hooks/useEmailCodeSignIn';
import { faultWords } from '@/lib/signInWords';

export const WRONG_CODE = 'That code is not right. Check the newest email.';
const MANY_TRIES = 'Too many tries. Try again in an hour.';
const LINES: Record<string, string> = {
  already_hold_page: 'You already have a page. Message us to move it.',
  offline: 'No signal. Your text is kept.',
  email_unproven: 'First we need to check your email with a code.',
  signed_out: 'You are signed out. Enter your email again.',
  not_claimable: 'This page cannot be claimed here. Message us and we sort it.',
  role_off: 'Teacher pages are switched off for this profile. Message us and we sort it.',
  undone_before: 'This claim was undone before. Message us and we sort it.',
  too_late: 'It is too late to undo this here. Message us and we sort it.',
  rate_limited: 'Too many tries today. Message us and we sort it.',
};
const OTHER = 'That did not work. Message us and we sort it.';

export const BAD_NAME = 'Type your name. Letters only, at least 2.';
/** Letters, spaces, dots, hyphens and apostrophes, with at least two letters. */
export const isNameLike = (v: string): boolean => /^[\p{L}\p{M} .'\u2019-]+$/u.test(v.trim()) && (v.match(/\p{L}/gu) ?? []).length >= 2;

export const refusalLine = (code: string): string => LINES[code] ?? OTHER;

/** A refused code. The lock and a run-out code keep the site's own words: they are fixed by a new code, not by waiting. */
export const codeLine = (auth: Pick<ReturnType<typeof useEmailCodeSignIn>, 'codeFault' | 'locked'>): string | null =>
  auth.codeFault?.kind === 'wrong' ? WRONG_CODE : auth.codeFault?.kind === 'wait' ? MANY_TRIES : faultWords(auth);
