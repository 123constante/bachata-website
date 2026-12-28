// The Private lessons box of a teacher page, from the public reader's own answer. Pure: one mapping for every page that draws it.
import type { TeacherRow } from '@/lib/teacherProfileData';
import type { PrivateLessons } from '@/modules/person-page/restore/PrivateLessonsBox';
import { ASK_WAYS, AT_HOME, FIRST_LESSON, LESSON_FACTS, areaNeeded, askHref } from './privateAsk';

type Taught = 'Lead' | 'Follow' | 'Both';
/** Stored word -> drawn word. Any other stored word (the old "couple") is not shown as one of these. */
export const drawnTaught = (stored: unknown): Taught | null =>
  stored === 'Leader' ? 'Lead' : stored === 'Follower' ? 'Follow' : stored === 'Both' ? 'Both' : null;

/** Drawn first-lesson words in the order of the stored ones. */
const OFFERS = ['free', 'discounted', 'normal'] as const;
export const offerToSave = (drawn: string | null): string | null => OFFERS[(FIRST_LESSON as readonly string[]).indexOf(drawn ?? '')] ?? null;
export const drawnOffer = (stored: unknown): string | null => FIRST_LESSON[(OFFERS as readonly unknown[]).indexOf(stored)] ?? null;

type PageRow = Pick<TeacherRow, 'offers_private' | 'lessons' | 'whatsapp' | 'ask_choice' | 'instagram'>;

/** null = no box: no private lessons, nothing filled in yet, or an answer from today's reader (no lessons in it). */
export function lessonsOf(row: PageRow): PrivateLessons | null {
  const l = row.lessons;
  if (!l || row.offers_private !== true) return null;
  const way = ASK_WAYS.find((a) => a.way === row.ask_choice);
  const href = way ? askHref(way.way, (way.way === 'whatsapp' ? row.whatsapp : row.instagram) ?? '') : null;
  const filled = l.kinds.length + l.places.length > 0 || l.from_price_gbp !== null || !!l.first_lesson_text || !!href;
  if (!filled) return null;
  return {
    kinds: l.kinds,
    places: l.places,
    area: areaNeeded(l.places) ? l.lessons_area : null,
    miles: l.places.includes(AT_HOME) ? l.travel_miles : null,
    fromPounds: l.from_price_gbp,
    facts: LESSON_FACTS.filter((_, i) => (i === 0 ? l.beginners_welcome : l.no_partner_needed) === true),
    firstLesson: drawnOffer(l.first_lesson_offer),
    teaches: drawnTaught(l.teaches),
    firstPlan: l.first_lesson_text,
    ask: way && href ? { href, opens: way.opens } : null,
  };
}

/** The WhatsApp line under Details: the number as typed, with a link only when it can be opened. */
export const whatsappLine = (row: PageRow): { label: string; href: string } | null => {
  const label = row.whatsapp?.trim();
  return label ? { label, href: askHref('whatsapp', label)?.split('?')[0] ?? '' } : null;
};
