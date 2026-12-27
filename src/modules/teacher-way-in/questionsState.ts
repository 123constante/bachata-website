// /teach/questions: which questions, in which order, and what each answer saves. Pure: no React, no calls.
import { STYLE_NAMES, tidyStyles } from '@/modules/areas/shared/teachingStyles';
import { personPublicName } from '@/lib/personPublicName';
import type { TeachAnswers, TeachQuestion } from './draft';

/** The parts of the person's own profile the questions read. */
export type OwnProfile = {
  profile_id: string;
  display_name: string | null;
  first_name: string | null;
  surname: string | null;
  based_city_id: string | null;
  dance_role: string | null;
  dance_started_year: number | null;
  avatar_url: string | null;
  looking_for_partner?: boolean | null;
};
type Details = Record<string, unknown>;

const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []);
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Teacher first, then the dancer questions with no saved answer. */
export function planSteps(p: OwnProfile, listed: boolean): TeachQuestion[] {
  const dancerLeft = !p.dance_role || p.dance_started_year === null || !p.avatar_url;
  const ask: Record<TeachQuestion, boolean> = {
    name: !listed,
    city: !p.based_city_id,
    years: true, styles: true, private: true,
    lead: !p.dance_role,
    dyears: p.dance_started_year === null,
    // A stored false is also what a person who was never asked has: only a finished dancer has said No.
    partner: p.looking_for_partner !== true && (dancerLeft || (p.looking_for_partner ?? null) === null),
    face: !p.avatar_url,
  };
  return (Object.keys(ask) as TeachQuestion[]).filter((k) => ask[k]);
}

/**
 * The name as typed -> the keys to save. First name and surname, so the "already listed" check reads what is on the
 * page. A saved display name is what people see, so the typed name goes there; a missing first name is always filled
 * (the page cannot be made without one).
 */
export function nameDelta(typed: string, p: OwnProfile): { first_name?: string; surname?: string | null; display_name?: string } {
  const name = typed.trim().replace(/\s+/g, ' ');
  if (!name) return {};
  const [first, ...rest] = name.split(' ');
  const split = { first_name: first, surname: rest.join(' ') || null };
  const changed = name !== personPublicName({ ...p, entity_id: p.profile_id });
  const missing = !p.first_name?.trim();
  if (p.display_name?.trim()) return { ...(missing ? split : {}), ...(changed ? { display_name: name } : {}) };
  return missing || changed ? split : {};
}

export const YEARS_PROBLEM = 'A whole number from 0 to 80.';
/** Empty = no answer; undefined = not a number we can save. */
export const parseTeachYears = (v: string): number | null | undefined => {
  const t = v.trim();
  if (!t) return null;
  return /^\d{1,2}$/.test(t) && Number(t) <= 80 ? Number(t) : undefined;
};

/** The drawn ticks and the word the teacher editor stores for each. */
const PRIVATE: readonly (readonly [string, string])[] = [['Yes, one person', 'Solo'], ['Yes, couples', 'Couples'], ['Yes, small groups', 'Small groups']];
const wordOf = (label: string) => PRIVATE.find(([l]) => l === label)?.[1] ?? label;
const labelOf = (word: string) => PRIVATE.find(([, w]) => w === word)?.[0] ?? word;

export const savedYears = (d: Details): string => (typeof d.years_teaching === 'number' ? String(d.years_teaching) : '');
export const savedStyles = (d: Details): string[] => tidyStyles(list(d.teaching_styles));
export const savedPrivate = (d: Details): string[] => (d.offers_private === true ? list(d.private_lesson_types).map(labelOf) : []);
/** Everything offered, plus a saved word that is not on the list. */
export const styleOptions = (d: Details): string[] => [...new Set([...STYLE_NAMES, ...savedStyles(d)])];
export const privateOptions = (d: Details): string[] => [...new Set([...PRIVATE.map(([l]) => l), ...savedPrivate(d)])];

/** Only what the person answered and what differs from the saved page. {} = nothing to send. */
export function teacherPatch(q: Pick<TeachAnswers, 'years' | 'styles' | 'priv'>, d: Details): Details {
  const patch: Details = {};
  const years = q.years === null ? null : parseTeachYears(q.years);
  if (typeof years === 'number' && years !== d.years_teaching) patch.years_teaching = years;
  if (q.styles && !same(q.styles, savedStyles(d))) patch.teaching_styles = q.styles;
  if (q.priv && (!same(q.priv, savedPrivate(d)) || (d.offers_private === true) !== (q.priv.length > 0))) {
    patch.offers_private = q.priv.length > 0;
    patch.private_lesson_types = q.priv.map(wordOf);
  }
  return patch;
}

/** The lines under the name on the finished page. */
export function pageFacts(d: Details): string[] {
  const n = d.years_teaching;
  return [typeof n === 'number' && n > 0 ? `Teaching ${n} ${n === 1 ? 'year' : 'years'}` : '', savedStyles(d).join(', ')].filter(Boolean);
}
