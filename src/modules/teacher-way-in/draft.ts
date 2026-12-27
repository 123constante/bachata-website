// The hand-off to /teach/questions: written once, after a page is claimed or a new teacher's email is proven.
export type TeachDraft = {
  v: 1;
  role: 'teaching';
  listed: boolean;
  profileId: string | null;
  claimId: string | null;
  name: string;
  city: string;
};

/** Cleared at sign-out: lib/personScopedStorage holds the same words. */
export const TEACH_DRAFT_KEY = 'teach.draft';
export const TEACH_QUESTIONS_PATH = '/teach/questions';

export function writeTeachDraft(draft: Omit<TeachDraft, 'v'>): void {
  try {
    sessionStorage.setItem(TEACH_DRAFT_KEY, JSON.stringify({ v: 1, ...draft } satisfies TeachDraft));
  } catch {
    /* storage blocked: the questions start empty */
  }
}
