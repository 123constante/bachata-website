// The private lessons rows of Edit details, worked out from the same rules as the sign-up picker (teacher-way-in).
// Pure: no reads, no React.
import type { JourneyAnswers } from '@/modules/teacher-way-in/draft';
import { areaProblem, lessonFields, lessonPatch, lessonsAnswer } from '@/modules/teacher-way-in/journeyState';
import { ASK_WAYS, areaNeeded, askHref, type AskWay } from '@/modules/teacher-way-in/privateAsk';
import { numberToSend } from './detailsModel';
import type { Details } from './roleModel';

export interface Contacts { whatsapp: string | null; instagram: string | null }
type Row = 'lessons' | 'who' | 'area' | 'ask';
const STEP = { lessons: 'private', who: 'p1', area: 'p2', ask: 'p3' } as const;

/** The answers each screen owns: its Discard drops these and no others. */
export const OWN: Record<Row, readonly (keyof JourneyAnswers)[]> = {
  lessons: ['priv'],
  who: ['kinds', 'places', 'facts', 'teaches'],
  area: ['area', 'miles', 'price', 'first', 'firstPlan'],
  ask: ['way', 'ways'],
};
export const without = (j: JourneyAnswers, keys: readonly (keyof JourneyAnswers)[]): JourneyAnswers =>
  Object.fromEntries(Object.entries(j).filter(([k]) => !(keys as readonly string[]).includes(k)));
const onlyKeys = (j: JourneyAnswers, keys: readonly (keyof JourneyAnswers)[]): JourneyAnswers =>
  Object.fromEntries(Object.entries(j).filter(([k]) => (keys as readonly string[]).includes(k)));

/** The way students ask, and what each box holds: typed here, else the contact already on the profile. */
export function askNow(j: JourneyAnswers, d: Details, c: Contacts): { way: AskWay | null; values: Record<AskWay, string> } {
  return {
    way: j.way ?? ASK_WAYS.find((a) => a.way === d.ask_choice)?.way ?? null,
    values: j.ways ?? { whatsapp: c.whatsapp ?? '', instagram: c.instagram ?? '' },
  };
}
const clean = (way: AskWay, typed: string, c: Contacts): string =>
  way === 'whatsapp' ? numberToSend(typed.trim(), c.whatsapp) : typed.trim().replace(/^@/, '');

/** The contact to save first: only the picked way, and only when it really differs. */
export function contactPatch(j: JourneyAnswers, d: Details, c: Contacts): Record<string, string> {
  const { way, values } = askNow(j, d, c);
  if (!way) return {};
  const now = clean(way, values[way], c);
  return now === clean(way, c[way] ?? '', c) ? {} : { [way]: now };
}

/** The first of the three screens that still needs an answer, in the drawn words. '' = all three are done. */
export function lessonsMissing(j: JourneyAnswers, d: Details, c: Contacts): string {
  const f = lessonFields(j, d);
  if (f.kinds.length === 0 || f.places.length === 0) return 'Fill in Who and where? first.';
  if (areaNeeded(f.places) && !f.area.trim()) return 'Fill in Area and price first.';
  const { way, values } = askNow(j, d, c);
  return way && askHref(way, clean(way, values[way], c)) ? '' : 'Fill in How do students ask first.';
}

/** What is wrong on this screen, before anything is sent. null = nothing. */
export function lessonsProblem(row: Row, j: JourneyAnswers, d: Details, c: Contacts): string | null {
  const f = lessonFields(j, d);
  if (row === 'lessons') return lessonsAnswer(j, d) === 'yes' ? lessonsMissing({}, d, c) || null : null;
  if (row === 'who') return f.kinds.length > 0 && f.places.length > 0 ? null : 'Pick who and where to continue.';
  if (row === 'area') return areaNeeded(f.places) && !f.area.trim() ? 'Type the area you cover.' : areaProblem(j, d);
  const { way, values } = askNow(j, d, c);
  if (!way) return 'Pick one to continue.';
  if (!values[way].trim()) return 'Type it to continue.';
  return askHref(way, clean(way, values[way], c)) ? null : ASK_WAYS.find((a) => a.way === way)?.bad ?? null;
}

/** The lesson details this screen sends. Picking No sends No also to a person who never answered. */
function ownPatch(row: Row, j: JourneyAnswers, d: Details): Details {
  const mine = onlyKeys(j, OWN[row]);
  if (row === 'lessons' && mine.priv === 'no') return d.offers_private === false ? {} : { offers_private: false };
  return lessonPatch(STEP[row], mine, d);
}

/** Saving the last of the three saves Yes with it; until then Yes is only picked. */
export function lessonsPatch(row: Row, j: JourneyAnswers, d: Details, c: Contacts): Details {
  const own = ownPatch(row, j, d);
  if (row === 'lessons' || j.priv !== 'yes' || d.offers_private === true) return own;
  const mine = onlyKeys(j, OWN[row]);
  return lessonsMissing(mine, d, c) ? own : { ...own, offers_private: true };
}

/** Is there anything on this screen the server does not hold? */
export const lessonsDirty = (row: Row, j: JourneyAnswers, d: Details, c: Contacts): boolean =>
  Object.keys(ownPatch(row, j, d)).length > 0 || (row === 'ask' && Object.keys(contactPatch(j, d, c)).length > 0);
