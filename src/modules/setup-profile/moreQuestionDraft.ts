// The answer being typed on a question after the first four, kept in this tab per account and question (the same idea as
// onboarding/posterDraft): it survives a failed save, a reload and Back. Cleared only when its save succeeds, or at
// sign-out: the key starts with posterDraft's, which lib/personScopedStorage already clears.
import type { MoreKey } from './profileFinishApi';

export type MoreDraft = { picks?: readonly string[]; text?: string; partner?: Record<string, readonly string[]>; showWhatsApp?: boolean };

const keyFor = (userId: string, question: MoreKey) => `da-poster-draft:more:${userId}:${question}`;
const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStrs = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isDraft = (v: unknown): v is MoreDraft =>
  isObj(v) &&
  (v.picks === undefined || isStrs(v.picks)) &&
  (v.text === undefined || typeof v.text === 'string') &&
  (v.partner === undefined || (isObj(v.partner) && Object.values(v.partner).every(isStrs))) &&
  (v.showWhatsApp === undefined || typeof v.showWhatsApp === 'boolean');

export function readMoreDraft(userId: string | null | undefined, question: MoreKey): MoreDraft | null {
  if (!userId) return null;
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem(keyFor(userId, question)) ?? 'null');
    return isDraft(v) ? v : null;
  } catch {
    return null;
  }
}

export function writeMoreDraft(userId: string | null | undefined, question: MoreKey, draft: MoreDraft): void {
  if (!userId) return;
  try {
    sessionStorage.setItem(keyFor(userId, question), JSON.stringify(draft));
  } catch {
    /* blocked or full storage: the answer lives on the screen only */
  }
}

export function clearMoreDraft(userId: string | null | undefined, question: MoreKey): void {
  if (!userId) return;
  try {
    sessionStorage.removeItem(keyFor(userId, question));
  } catch {
    /* nothing was kept */
  }
}
