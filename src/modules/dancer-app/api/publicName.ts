import { renderPublicName } from '@/lib/publicName';
import type { MyDancerEdit } from './types';

/**
 * The person's name as the PUBLIC page shows it: Me, Edit and the avatar
 * initial read this. Mirrors get_public_dancer_names_v1 AFTER the
 * display-name-wins change, and supersedes review S6 (2026-10-15): the typed
 * display name (trimmed, non-blank) wins; while the surname is hidden it is cut
 * to first_name (else its first word). A blank display name counts as not set:
 * first name + surname (surname dropped while hidden). Resolves through
 * src/lib/publicName.ts renderPublicName, the public readers' authority.
 */
type NameFields = Pick<MyDancerEdit, 'display_name' | 'first_name' | 'surname' | 'hide_surname_publicly'>;

const clean = (s: string | null | undefined): string | null => (s && s.trim() !== '' ? s.trim() : null);

export const NO_NAME_YET = 'No name yet';

export const ownPublicName = (p: NameFields): string => {
  const hide = p.hide_surname_publicly === true;
  const typed = clean(p.display_name);
  const first = clean(p.first_name);
  // SQL btrim strips spaces only: a tab-only first_name is non-empty there, so the public
  // page gets a blank name for it (renders "No name yet"). Mirror that for the hidden-surname cut.
  const firstSql = (p.first_name ?? '').replace(/^ +| +$/g, '');
  const surname = hide ? null : clean(p.surname);
  const personName = typed
    ? hide ? clean(firstSql !== '' ? firstSql : typed.split(' ')[0]) : typed
    : clean([first ?? '', surname ?? ''].join(' '));
  return renderPublicName({ public_name: personName }, NO_NAME_YET);
};

/** The avatar's letter: the first letter of that same name, or "?" when there is none. */
export const ownInitial = (p: NameFields): string => {
  const name = ownPublicName(p);
  return name === NO_NAME_YET ? '?' : name.charAt(0).toUpperCase();
};
