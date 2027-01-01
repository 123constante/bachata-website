// The teacher and DJ details form, worked out from two stores: the dancer profile (photo, city, bio, links, WhatsApp)
// and the role details. Pure: no reads, no React. One form, one Save; each store is sent only what changed in it.
import { normalizeLocalDigits, stripPhonePunct } from '@/lib/phoneRules';
import { buildAboutDelta, buildPhotoCityDelta, type AboutForm, type FinishPerson } from '../teacher/finish/finishModel';
import { SECTIONS, type Section, type Role } from './look/words';
import { charLength, diffPatch, toDraft, withPendingDraft, type Details, type Draft, type DraftValue } from './roleModel';
import { tidyStyles } from './teachingStyles';

/** What the person changed and has not saved: only the keys they touched. */
export type Edits = Record<string, DraftValue>;
/** Text typed in a list box and not added yet, by detail. */
export type Pending = Record<string, string>;

/** The bio length the form asks for. The server takes more, and an older, longer bio is never cut. */
export const BIO_MAX = 280;

const str = (v: DraftValue | undefined): string => (typeof v === 'string' ? v : '');

/** What both stores hold now, as the form shows it. */
export function heldDraft(role: Role, details: Details, person: FinishPerson): Draft {
  const own = toDraft(role, details);
  return {
    ...own,
    ...(Array.isArray(own.teaching_styles) ? { teaching_styles: tidyStyles(own.teaching_styles) } : {}),
    photo: person.avatar_url ?? '',
    city: person.based_city_id ?? '',
    bio: person.bio ?? '',
    instagram: person.instagram ?? '',
    website: person.website_url ?? '',
    // Only a number this page shows. A teacher page always shows it; a DJ page only when the profile says so.
    whatsapp: role === 'teacher' || person.show_whatsapp_publicly ? person.whatsapp ?? '' : '',
    hide_surname: person.hide_surname_publicly,
  };
}

/** Which form keys belong to each dancer profile key. */
const FORM_KEYS: Record<string, readonly string[]> = {
  avatar_url: ['photo'],
  based_city_id: ['city'],
  bio: ['bio'],
  instagram: ['instagram'],
  website_url: ['website'],
  whatsapp: ['whatsapp'],
  show_whatsapp_publicly: ['whatsapp'],
  hide_surname_publicly: ['hide_surname'],
};

/** A clear UK mobile typed the home way (07700 900124) with its country code. Anything else stays as typed. */
const withUkCode = (typed: string): string => {
  const digits = stripPhonePunct(typed);
  return /^07\d{9}$/.test(digits) ? `+44${normalizeLocalDigits('GB', digits)}` : typed;
};

/** The number to send. The stored number typed the home way is that same number, not a change. */
export function numberToSend(typed: string, stored: string | null): string {
  // The server takes only digits, plain spaces, brackets and hyphens after a leading +: dots and
  // no-break spaces go as spaces, long dashes as hyphens, and "(+44)" as "+44".
  const plain = typed
    .replace(/[.\s]/g, ' ')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/^ *\( *\+(\d+) *\)/, '+$1');
  const n = withUkCode(plain);
  return n !== plain && stored && stripPhonePunct(withUkCode(stored)) === n ? stored : n;
}

function aboutForm(d: Draft, stored: string | null): AboutForm {
  const number = numberToSend(str(d.whatsapp), stored);
  return {
    bio: str(d.bio),
    instagram: str(d.instagram),
    website: str(d.website),
    // One box, "Students see this on your page": a number in it is shown.
    whatsapp: number,
    whatsappChoice: number.trim() === '' ? 'none' : 'confirmed',
    showContact: true,
    hideSurname: d.hide_surname === true,
    unpublish: false,
  };
}

/** The dancer profile keys to send: only details touched on this form, and only when the value really differs. */
export function dancerPatch(edits: Edits, held: Draft, person: FinishPerson, role: Role): Record<string, unknown> {
  const d = { ...held, ...edits };
  const all = { ...buildAboutDelta(aboutForm(d, person.whatsapp), person), ...buildPhotoCityDelta(str(d.photo), str(d.city), person) };
  // Emptying a box that held a number removes the number. A box that was blank removes nothing.
  if (str(held.whatsapp).trim() && !str(d.whatsapp).trim()) {
    all.whatsapp = null;
    if (person.show_whatsapp_publicly) all.show_whatsapp_publicly = false;
  }
  // A hidden number stays hidden after a teacher edit: the teacher page shows it anyway, and the flag would also put it
  // on the DJ page. Only the DJ form turns it on.
  if (role === 'teacher' && person.whatsapp?.trim() && !person.show_whatsapp_publicly) delete all.show_whatsapp_publicly;
  const touched = (k: string) => (FORM_KEYS[k] ?? []).some((f) => f in edits && edits[f] !== held[f]);
  return Object.fromEntries(Object.entries(all).filter(([k]) => touched(k)));
}

/** The role keys to send. Text typed in a list box and not added yet counts as added. */
export const rolePatch = (role: Role, details: Details, draft: Draft, pending: Pending): Record<string, unknown> =>
  diffPatch(role, details, withPendingDraft(role, draft, pending));

/** Form keys a sent dancer patch covers. */
export const dancerFormKeys = (patch: Record<string, unknown>): string[] => [...new Set(Object.keys(patch).flatMap((k) => FORM_KEYS[k] ?? []))];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** After a store took its part: drop what it now holds, and keep anything typed again while it was saving. */
export function dropSaved<T extends Edits | Pending>(now: T, sent: T, keys: readonly string[]): T {
  return Object.fromEntries(Object.entries(now).filter(([k, v]) => !(keys.includes(k) && same(v, sent[k])))) as T;
}

/** A longer bio saved earlier may stay as long as it is; it only cannot grow. */
export function bioError(patch: Record<string, unknown>, person: FinishPerson): string | null {
  if (typeof patch.bio !== 'string') return null;
  const n = charLength(patch.bio);
  const most = Math.max(BIO_MAX, charLength(person.bio?.trim() ?? ''));
  return n > most ? `Your bio is ${n} characters. Shorten it to ${most} or fewer.` : null;
}

/** The drawn form, plus the surname choice the page already had. No account email = no email row. */
export function detailsSections(role: Role, picker: boolean, email: string | null): Section[] {
  return SECTIONS[role][picker ? 'withPicker' : 'oldBoxes'].map((s, i) => ({
    ...s,
    fields: [
      ...s.fields.filter((f) => f.key !== 'email' || !!email),
      ...(i === 0 ? [{ key: 'hide_surname', label: 'Hide my surname on my public page', kind: 'yesno' as const, uncounted: true }] : []),
    ],
  }));
}

/** The names of these details, in the order the form shows them. */
export function labelsOf(sections: readonly Section[], keys: readonly string[]): string {
  return sections.flatMap((s) => s.fields).filter((f) => keys.includes(f.key)).map((f) => f.label).join(', ');
}

/** The first detail with an error, in the order the form shows them. */
export const firstBad = (sections: readonly Section[], errors: Record<string, string>): string | null =>
  sections.flatMap((s) => s.fields).find((f) => errors[f.key])?.key ?? null;

const words = (v: unknown): string => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').join(', ') : '');

/** What is saved about private lessons. null = said no; [] = not added yet. */
export function lessonsLines(d: Details): string[] | null {
  if (d.offers_private === false) return null;
  if (d.offers_private !== true) return [];
  const lines = [words(d.private_lesson_types), words(d.private_lesson_locations)].filter(Boolean);
  return [...(lines.length ? lines : ['You give private lessons.']), typeof d.from_price_gbp === 'number' ? `From \u00A3${d.from_price_gbp}` : 'Ask for price'];
}

