import { renderPublicName } from '@/lib/publicName';
import type { MyDancerEdit } from './types';

/**
 * The person's name as the PUBLIC page shows it: Me and Edit read this. Mirrors get_public_dancer_names_v1 AFTER the
 * display-name-wins change, and supersedes review S6 (2026-10-15): the typed
 * display name (trimmed, non-blank) wins and shows as typed. Only while the
 * surname is hidden AND the display name holds part of it is it cut to
 * first_name (else its first word), as _display_name_shows_surname_v1 does
 * (also cut when there is no surname to check against). A blank display name counts as not set:
 * first name + surname (surname dropped while hidden). Resolves through
 * src/lib/publicName.ts renderPublicName, the public readers' authority.
 */
type NameFields = Pick<MyDancerEdit, 'display_name' | 'first_name' | 'surname' | 'hide_surname_publicly'>;

const clean = (s: string | null | undefined): string | null => (s && s.trim() !== '' ? s.trim() : null);

export const NO_NAME_YET = 'No name yet';

// Letters NFD leaves whole but the database's unaccent rewrites.
const UNACCENT: Record<string, string> = {
  '\u00f8': 'o', '\u0142': 'l', '\u0111': 'd', '\u00df': 'ss', '\u00e6': 'ae', '\u0153': 'oe', '\u0131': 'i',
};

const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[\u00f8\u0142\u0111\u00df\u00e6\u0153\u0131]/g, (c) => UNACCENT[c]);

/** Mirrors the database's _display_name_shows_surname_v1: true when nothing can be checked. */
const showsSurname = (typed: string, surname: string | null): boolean => {
  const dn = fold(typed).replace(/[^\p{L}\p{N}]+/gu, '');
  const parts = fold(surname ?? '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return dn === '' || parts.length === 0 || parts.some((part) => dn.includes(part));
};

export const ownPublicName = (p: NameFields): string => {
  const hide = p.hide_surname_publicly === true;
  const typed = clean(p.display_name);
  const first = clean(p.first_name);
  // SQL btrim strips spaces only: a tab-only first_name is non-empty there, so the public
  // page gets a blank name for it (renders "No name yet"). Mirror that for the hidden-surname cut.
  const firstSql = (p.first_name ?? '').replace(/^ +| +$/g, '');
  const surname = hide ? null : clean(p.surname);
  const personName = typed
    ? hide && showsSurname(typed, p.surname) ? clean(firstSql !== '' ? firstSql : typed.split(' ')[0]) : typed
    : clean([first ?? '', surname ?? ''].join(' '));
  return renderPublicName({ public_name: personName }, NO_NAME_YET);
};
