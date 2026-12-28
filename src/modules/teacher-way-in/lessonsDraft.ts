// The teacher area's lessons picker: when it is available, and the answers kept in this tab until the last screen is saved.
import { flags } from '@/lib/featureFlags';
import type { JourneyAnswers } from './draft';

/** The server's own row says so: only the new database answers with this key. Without it the old boxes stay. */
export const hasLessonPicker = (details: Record<string, unknown>): boolean => flags.teacherDancer && 'ask_choice' in details;

/** Cleared at sign-out: lib/personScopedStorage holds the same words. */
export const LESSONS_DRAFT_KEY = 'teach.lessons';

export function readLessonsDraft(uid: string): JourneyAnswers {
  try {
    const kept = JSON.parse(sessionStorage.getItem(LESSONS_DRAFT_KEY) ?? 'null') as { uid: string; j: JourneyAnswers } | null;
    return kept && kept.uid === uid && typeof kept.j === 'object' && kept.j !== null ? kept.j : {};
  } catch {
    return {};
  }
}

export function writeLessonsDraft(uid: string, j: JourneyAnswers | null): void {
  try {
    if (j) sessionStorage.setItem(LESSONS_DRAFT_KEY, JSON.stringify({ uid, j }));
    else sessionStorage.removeItem(LESSONS_DRAFT_KEY);
  } catch {
    /* storage blocked: the answers still live in the page */
  }
}
