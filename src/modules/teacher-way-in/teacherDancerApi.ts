// Stage 1 data layer for the teacher + dancer journey. No React. Every call falls back to today's behaviour
// when the new database function is absent (missing function = today's site, never an error screen).
import { rpcLoose } from '@/integrations/supabase/rpcLoose';

/** The drawn screens say Lead / Follow / Both; the database stores Leader / Follower / Both (contract R12). */
export type TaughtRole = 'Leader' | 'Follower' | 'Both';
const TAUGHT: Record<string, TaughtRole> = { lead: 'Leader', leader: 'Leader', follow: 'Follower', follower: 'Follower', both: 'Both' };
export const mapTaughtRole = (drawn: string): TaughtRole | null => TAUGHT[drawn.trim().toLowerCase()] ?? null;

/** True when the server says the function is not there yet (old database): take the fallback path. */
export const isMissingFunction = (message: string): boolean =>
  /does not exist|could not find the function|PGRST202/i.test(message);

/** Server "what is missing" list, teacher order. null = no answer: the site does nothing (no redirect, no questions). */
export async function readMissingList(): Promise<string[] | null> {
  for (const fn of ['my_profile_missing_v3', 'my_profile_missing_v2']) {
    const { data, error } = await rpcLoose(fn);
    if (error && isMissingFunction(error.message)) continue;
    if (error || !Array.isArray(data)) return null;
    return data.filter((k): k is string => typeof k === 'string');
  }
  return null;
}

/**
 * The same list for the teacher + dancer journey, which needs v3 (v2 knows no teaching styles). 'absent' = the database is
 * not there yet: the page asks today's questions. Throws when there was no answer.
 */
export async function readMissingV3(): Promise<string[] | 'absent'> {
  const { data, error } = await rpcLoose('my_profile_missing_v3');
  if (error && isMissingFunction(error.message)) return 'absent';
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) throw new Error('unknown_answer');
  return data.filter((k): k is string => typeof k === 'string');
}

/** Touched keys only: a key absent from the patch is left alone; null clears a scalar. Throws on any error (typed text stays with the caller). */
export async function saveTeacherLessons(patch: Record<string, unknown>): Promise<{ ok: true; changed_keys: string[] }> {
  const { data, error } = await rpcLoose('my_teacher_lessons_save_v1', { p_patch: patch });
  if (error) throw new Error(error.message);
  const ok = typeof data === 'object' && data !== null && (data as { ok?: unknown }).ok === true;
  if (!ok) throw new Error('unknown_answer');
  const changed = (data as { changed_keys?: unknown }).changed_keys;
  return { ok: true, changed_keys: Array.isArray(changed) ? changed.filter((k): k is string => typeof k === 'string') : [] };
}
