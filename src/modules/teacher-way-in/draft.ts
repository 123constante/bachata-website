// The hand-off to /teach/questions: written once, after a page is claimed or a new teacher's email is proven.
export type TeachDraft = {
  v: 1;
  role: 'teaching';
  listed: boolean;
  profileId: string | null;
  claimId: string | null;
  name: string;
  city: string;
  /** Whose answers these are: another account on this phone never gets them. */
  uid?: string;
  /** The answers on /teach/questions, so a reload or an error loses nothing. */
  q?: TeachAnswers;
};

export type TeachQuestion = 'name' | 'city' | 'years' | 'styles' | 'private' | 'lead' | 'dyears' | 'partner' | 'face';
/** null = not touched: nothing is sent for it. */
export type TeachAnswers = {
  /** The questions of this journey, decided once. */
  steps: TeachQuestion[] | null;
  /** The furthest question reached. */
  at: number;
  name: string | null;
  years: string | null;
  styles: string[] | null;
  priv: string[] | null;
  dyear: number | null;
  partner: { answer: 'yes' | 'no' | null; kinds: string[]; role: string | null; years: '0-2' | '2-5' | '5+' | 'any' | null; details: string } | null;
  /** The listed page that may be theirs (its id, or 'find' when only the name matched). */
  dup: string | null;
  /** They said that page is not them. */
  notMe: boolean;
  /** Everything is saved: the finished page. off = the teacher role is switched off. */
  done: { off: boolean } | null;
  /** History position of the first question, so the end can fold the question entries into one. */
  from?: number;
};
export const NO_ANSWERS: TeachAnswers = { steps: null, at: 0, name: null, years: null, styles: null, priv: null, dyear: null, partner: null, dup: null, notMe: false, done: null };

/** Cleared at sign-out: lib/personScopedStorage holds the same words. */
export const TEACH_DRAFT_KEY = 'teach.draft';
export const TEACH_QUESTIONS_PATH = '/teach/questions';

/** Only while storage is blocked: the hand-off still works inside this page. */
let held: TeachDraft | null = null;

export function writeTeachDraft(draft: Omit<TeachDraft, 'v'>): void {
  const next: TeachDraft = { ...draft, v: 1 };
  try {
    sessionStorage.setItem(TEACH_DRAFT_KEY, JSON.stringify(next));
    held = null;
  } catch {
    held = next;
  }
}

export function readTeachDraft(): TeachDraft | null {
  if (held) return held;
  try {
    const kept = JSON.parse(sessionStorage.getItem(TEACH_DRAFT_KEY) ?? 'null') as TeachDraft | null;
    return kept && kept.v === 1 && typeof kept.listed === 'boolean' ? kept : null;
  } catch {
    return null;
  }
}

export function clearTeachDraft(): void {
  held = null;
  try {
    sessionStorage.removeItem(TEACH_DRAFT_KEY);
  } catch {
    /* nothing kept */
  }
}
