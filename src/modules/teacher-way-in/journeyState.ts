// The teacher + dancer journey on /teach/questions: which question comes when, its counter, and what each answer saves.
// Pure: no React, no calls. The compulsory questions come from the server's own list (my_profile_missing_v3).
import { STYLE_NAMES } from '@/modules/areas/shared/teachingStyles';
import { savedStyles } from './questionsState';
import { AT_HOME, LESSON_FACTS, LESSON_KINDS, LESSON_PLACES, areaNeeded, askHref, priceOf, type AskWay } from './privateAsk';
import { drawnOffer, drawnTaught, offerToSave } from './lessonsView';
import { mapTaughtRole } from './teacherDancerApi';
import type { JourneyAnswers, JourneyStep } from './draft';

type Details = Record<string, unknown>;

/** The drawn order. The tag is the drawn counter: 1 to 9 = "n of 9"; x1..x3 = "Extra n of N". */
const TAGS: Record<JourneyStep, number | 'x1' | 'x2' | 'x3'> = {
  name: 1, city: 2, lead: 3, face: 4, nation: 5, dyears: 6, partner: 7, wa: 8, styles: 9,
  years: 'x1', private: 'x2', p1: 'x2', p2: 'x2', p3: 'x2', psheet: 'x3',
};
export const ORDER = Object.keys(TAGS) as JourneyStep[];
const rank = (s: JourneyStep) => ORDER.indexOf(s);
const inOrder = (steps: Iterable<JourneyStep>) => [...new Set(steps)].sort((a, b) => rank(a) - rank(b));

const SERVER: Readonly<Record<string, JourneyStep>> = {
  first_name: 'name', city: 'city', teaching_styles: 'styles', dance_role: 'lead', photo: 'face',
  nationality: 'nation', start_year: 'dyears', partner: 'partner', whatsapp: 'wa',
};
/** The server's missing keys as questions. A key this page does not know is left out. */
export const stepsFor = (missing: readonly string[]): JourneyStep[] => inOrder(missing.flatMap((k) => SERVER[k] ?? []));

const words = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []);
const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/**
 * The questions of this journey. The server lists the two teacher questions only once the teaching role is on, so a person
 * without it (hasRole false) gets them here while they are blank. asked = extras answered No or skipped before on this phone.
 */
export function planJourney(missing: readonly string[], saved: { details: Details; whatsapp: string | null }, hasRole: boolean, asked: readonly string[] = []): JourneyStep[] {
  const d = saved.details;
  const teacher: JourneyStep[] = hasRole ? [] : [...(savedStyles(d).length ? [] : ['styles' as const]), ...(text(saved.whatsapp) ? [] : ['wa' as const])];
  const extras: JourneyStep[] = [
    ...(typeof d.years_teaching === 'number' ? [] : ['years' as const]),
    // Lessons said yes on the old page but with no way to ask: the three new screens are still blank.
    ...(d.offers_private === true && text(d.ask_choice) ? [] : ['private' as const]),
  ];
  return inOrder([...stepsFor(missing), ...teacher, ...extras.filter((s) => !asked.includes(s))]);
}

export const lessonsAnswer = (j: JourneyAnswers, d: Details): 'yes' | 'no' | null => (j.priv !== undefined ? j.priv : d.offers_private === true ? 'yes' : null);

/** The plan plus the screens an answer opens: three after "yes" to private lessons, the partner details after "yes" to a partner. */
export function sequence(j: JourneyAnswers, d: Details): JourneyStep[] {
  const plan = j.plan ?? [];
  const lessons = plan.includes('private') && lessonsAnswer(j, d) === 'yes';
  const partner = plan.includes('partner') && j.partner?.answer === 'yes';
  return inOrder([...plan, ...(lessons ? (['p1', 'p2', 'p3'] as const) : []), ...(partner ? (['psheet'] as const) : [])]);
}

/** The furthest question this person may open, as a place in the sequence (an answer can take the furthest one away again). */
export const reach = (seq: readonly JourneyStep[], far: JourneyStep | undefined): number =>
  far ? Math.max(0, seq.filter((s) => rank(s) <= rank(far)).length - 1) : 0;
export const further = (a: JourneyStep | undefined, b: JourneyStep): JourneyStep => (a && rank(a) > rank(b) ? a : b);

/** The order before the short join: "what do you teach" was the third question. */
const OLD_ORDER: readonly JourneyStep[] = ['name', 'city', 'styles', 'lead', 'face', 'nation', 'dyears', 'partner', 'wa', 'years', 'private', 'p1', 'p2', 'p3', 'psheet'];
/**
 * A journey kept half-done in the old order: on from its first question not yet passed, so none is jumped over. Its place
 * was "far"; the questions themselves are the same. A journey already in this order is left alone.
 */
export function inNewOrder(j: JourneyAnswers): JourneyAnswers {
  if (!j.plan || j.order === 2) return j;
  if (!j.far) return { ...j, order: 2 };
  const at = OLD_ORDER.indexOf(j.far);
  const passed = OLD_ORDER.slice(0, at);
  return { ...j, order: 2, far: inOrder([...j.plan, j.far]).find((s) => !passed.includes(s)) };
}

export const counterOf = (step: JourneyStep, j: JourneyAnswers): number | string => {
  const tag = TAGS[step];
  return typeof tag === 'number' ? tag : `Extra ${tag.slice(1)} of ${j.partner?.answer === 'yes' ? 3 : 2}`;
};

// ---- the lesson screens, filled from what is saved --------------------------------------------
const only = (v: unknown, fixed: readonly string[]) => words(v).filter((x) => fixed.includes(x));
export type LessonFields = { kinds: string[]; places: string[]; facts: string[]; teaches: string | null; area: string; miles: number | null; price: string; first: string | null; plan: string };
/** What the boxes show: the answer of this journey, or the saved one. Old saved words outside the list are not ticks; the server keeps them. */
export const lessonFields = (j: JourneyAnswers, d: Details): LessonFields => ({
  kinds: j.kinds ?? only(d.private_lesson_types, LESSON_KINDS),
  places: j.places ?? only(d.private_lesson_locations, LESSON_PLACES),
  facts: j.facts ?? LESSON_FACTS.filter((_, i) => (i === 0 ? d.beginners_welcome : d.no_partner_needed) === true),
  teaches: j.teaches !== undefined ? j.teaches : drawnTaught(d.partner_role),
  area: j.area ?? text(d.lessons_area),
  miles: j.miles !== undefined ? j.miles : typeof d.travel_miles === 'number' ? d.travel_miles : null,
  price: j.price ?? (typeof d.from_price_gbp === 'number' ? String(d.from_price_gbp) : ''),
  first: j.first !== undefined ? j.first : drawnOffer(d.first_lesson_offer),
  plan: j.firstPlan ?? text(d.first_lesson_text),
});

const same = (a: unknown, b: unknown) => {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x) => b.includes(x));
  return (a ?? null) === (b ?? null);
};
/** Only what differs from the saved row: a second press of Continue sends nothing. */
const changed = (patch: Details, d: Details): Details => Object.fromEntries(Object.entries(patch).filter(([k, v]) => v !== undefined && !same(v, d[k])));

export const AREA_MAX = 100;
export const PRICE_PROBLEM = 'Type the price as a whole number, like 60. Or leave it empty.';
export const NO_EMAIL = 'Please take the email address out. Students ask you with the button.';
const EMAIL_LIKE = /[a-z0-9._%+-]+@[a-z0-9.-]+/i;
/** Why this screen cannot be saved as typed; null = fine. The server refuses the same things. */
export function areaProblem(j: JourneyAnswers, d: Details): string | null {
  const f = lessonFields(j, d);
  // A saved price left alone is not judged, nor sent.
  if (j.price !== undefined && priceOf(j.price) === 'bad') return PRICE_PROBLEM;
  return (areaNeeded(f.places) && EMAIL_LIKE.test(f.area)) || EMAIL_LIKE.test(f.plan) ? NO_EMAIL : null;
}

/** The ticked styles; null = nothing to save. Sent once the teaching role is on. */
export const stylesPatch = (j: JourneyAnswers, d: Details): Details =>
  j.styles && j.styles.length > 0 && !same(j.styles, only(d.teaching_styles, STYLE_NAMES)) ? { teaching_styles: j.styles } : {};

/** What leaving this question saves on the teacher side. {} = nothing. */
export function lessonPatch(step: JourneyStep, j: JourneyAnswers, d: Details, years: number | null = null): Details {
  const f = lessonFields(j, d);
  switch (step) {
    case 'years':
      return changed({ years_teaching: years ?? undefined }, d);
    case 'private': {
      const answer = lessonsAnswer(j, d);
      return answer === null || (answer === 'yes') === (d.offers_private === true) ? {} : { offers_private: answer === 'yes' };
    }
    case 'p1': {
      // Compared with the fixed words only: an old saved word is the server's to keep, never a change made here.
      const kinds = same(f.kinds, only(d.private_lesson_types, LESSON_KINDS)) ? undefined : f.kinds;
      const places = same(f.places, only(d.private_lesson_locations, LESSON_PLACES)) ? undefined : f.places;
      const role = j.teaches === undefined ? undefined : j.teaches === null ? null : mapTaughtRole(j.teaches);
      const fact = (i: number, stored: unknown) => (j.facts && f.facts.includes(LESSON_FACTS[i]) !== (stored === true) ? f.facts.includes(LESSON_FACTS[i]) : undefined);
      return changed({ private_lesson_types: kinds, private_lesson_locations: places, partner_role: role, beginners_welcome: fact(0, d.beginners_welcome), no_partner_needed: fact(1, d.no_partner_needed) }, d);
    }
    case 'p2': {
      const price = priceOf(f.price);
      return changed({
        lessons_area: areaNeeded(f.places) ? f.area.trim() || null : undefined,
        travel_miles: f.places.includes(AT_HOME) ? f.miles : undefined,
        from_price_gbp: price === 'bad' ? undefined : price,
        first_lesson_offer: offerToSave(f.first),
        first_lesson_text: f.plan.trim() || null,
      }, d);
    }
    case 'p3':
      return changed({ ask_choice: j.way }, d);
    default:
      return {};
  }
}

/** Contacts already on the profile that the ask button can open. A saved text it cannot open is asked for again in a box. */
export function savedContacts(p: { whatsapp: string | null; instagram: string | null }): Partial<Record<AskWay, string>> {
  const usable = (way: AskWay, v: string | null) => (v && askHref(way, v) ? v.trim() : '');
  const instagram = usable('instagram', p.instagram);
  return { whatsapp: usable('whatsapp', p.whatsapp), instagram: instagram && `@${instagram.replace(/^@/, '')}` };
}
