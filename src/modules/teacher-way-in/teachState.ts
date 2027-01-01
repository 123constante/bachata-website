// What /teach keeps in this tab, so an error, a reload or the phone's Back loses nothing. The step itself is in the address.
import type { Found } from './views/Journey';

export type TeachStep = 'find' | 'results' | 'you' | 'told' | 'email' | 'code';
const STEPS: readonly TeachStep[] = ['find', 'results', 'you', 'told', 'email', 'code'];

/** What the email code is for: a listed page, a report about a taken page, or a new teacher. */
export type Intent = 'claim' | 'report' | 'new';
export type TeachState = { query: string; me: Found | null; intent: Intent; email: string; sentTo: string; words: string; toldFor: string | null };

/** Cleared at sign-out: lib/personScopedStorage holds the same words. */
const TEACH_STATE_KEY = 'teach.state';
const EMPTY: TeachState = { query: '', me: null, intent: 'claim', email: '', sentTo: '', words: '', toldFor: null };

export const stepOf = (value: string | null): TeachStep => STEPS.find((s) => s === value) ?? 'find';

export function readTeachState(): TeachState {
  try {
    const kept = JSON.parse(sessionStorage.getItem(TEACH_STATE_KEY) ?? 'null') as Partial<TeachState> | null;
    return kept && typeof kept === 'object' ? { ...EMPTY, ...kept } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function keepTeachState(state: TeachState): void {
  try {
    sessionStorage.setItem(TEACH_STATE_KEY, JSON.stringify(state));
  } catch {
    /* storage blocked: kept while this page is open */
  }
}

export function forgetTeachState(): void {
  try {
    sessionStorage.removeItem(TEACH_STATE_KEY);
  } catch {
    /* nothing kept */
  }
}
