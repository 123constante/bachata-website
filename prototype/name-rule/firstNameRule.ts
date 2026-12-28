// The ONE first-name rule, for every screen that asks for a first name. Pure: no React, no network.
// The database helper says the same two refusal sentences.

export const FIRST_NAME_MIN_LETTERS = 3;
export const FIRST_NAME_MAX_CHARS = 40;

export const FIRST_NAME_EMPTY = 'Type your first name';
export const FIRST_NAME_TOO_SHORT = 'First name needs at least 3 letters.';
export const FIRST_NAME_TOO_LONG = 'First name can be 40 characters at most.';

/** What is saved: spaces at the ends removed, double spaces made single. */
export const cleanFirstName = (raw: string): string => raw.trim().replace(/\s+/g, ' ');

/** Only letters count, in any language. "Jo-Ann" has 5, "J.R." has 2. */
export const letterCount = (raw: string): number => (raw.match(/\p{L}/gu) ?? []).length;

export type FirstNameState =
  | { kind: 'empty' }
  | { kind: 'short'; letters: number; left: number; hasOther: boolean }
  | { kind: 'long'; over: number }
  | { kind: 'ok'; shownAs: string };

export const firstNameState = (raw: string): FirstNameState => {
  const clean = cleanFirstName(raw);
  if (!clean) return { kind: 'empty' };
  const length = [...clean].length;
  if (length > FIRST_NAME_MAX_CHARS) return { kind: 'long', over: length - FIRST_NAME_MAX_CHARS };
  const letters = letterCount(clean);
  if (letters < FIRST_NAME_MIN_LETTERS) {
    return { kind: 'short', letters, left: FIRST_NAME_MIN_LETTERS - letters, hasOther: length > letters };
  }
  return { kind: 'ok', shownAs: clean };
};

/** Why this name cannot be saved, or null when it can. Screens and save functions read this one answer. */
export const firstNameProblem = (raw: string): string | null => {
  const s = firstNameState(raw);
  if (s.kind === 'empty') return FIRST_NAME_EMPTY;
  if (s.kind === 'short') return FIRST_NAME_TOO_SHORT;
  if (s.kind === 'long') return FIRST_NAME_TOO_LONG;
  return null;
};

export type FirstNameHint = { tone: 'quiet' | 'guide' | 'error' | 'ok'; text: string };

const more = (n: number): string => `${n} more letter${n === 1 ? '' : 's'}`;

/**
 * The one line under the field. While the person types it guides (never red);
 * it turns into the refusal only after they try to go on (`tried`), or when the name is too long.
 */
export const firstNameHint = (raw: string, tried: boolean, okLead = 'Your profile will say'): FirstNameHint => {
  const s = firstNameState(raw);
  if (s.kind === 'empty') {
    return tried ? { tone: 'error', text: `${FIRST_NAME_EMPTY}.` } : { tone: 'quiet', text: 'The name people call you. At least 3 letters.' };
  }
  if (s.kind === 'short') {
    if (tried) return { tone: 'error', text: s.hasOther ? `${FIRST_NAME_TOO_SHORT} Only letters count.` : FIRST_NAME_TOO_SHORT };
    return { tone: 'guide', text: s.hasOther ? `Only letters count. ${more(s.left)}.` : `${more(s.left)}.` };
  }
  if (s.kind === 'long') return { tone: 'error', text: `40 characters at most. Take off ${s.over}.` };
  return { tone: 'ok', text: `${okLead} ${s.shownAs}` };
};
