/** A first name must contain at least one letter, in any language. Judged on the trimmed text. */
export const FIRST_NAME_NO_LETTER = 'First name needs at least one letter.';

export const firstNameHasLetter = (value: string): boolean => /\p{L}/u.test(value.trim());

/** The reason a first name cannot be used yet, or null when it can. `empty` is each screen's own empty-state text. */
export const firstNameProblem = (value: string, empty: string): string | null => {
  if (value.trim() === '') return empty;
  return firstNameHasLetter(value) ? null : FIRST_NAME_NO_LETTER;
};
