// The rows of Edit details and the screen each one opens. Pure: the drawn words, and what a row says it holds now.
import { DJ_DETAIL_ROWS, TEACHER_DETAIL_ROWS, type DetailRow } from '@/lib/areaPaths';
import { TEACHER_LISTING_MESSAGE } from '@/lib/contactLinks';
import { lessonsMissing } from './lessonsRows';
import { WORDS, isFilled, type Draft, type Field, type Role, type Section } from './look/words';
import type { Details } from './roleModel';

export type { DetailRow };

/** What "Message us" starts with on the teacher and DJ screens. */
export const HELP_MESSAGE: Record<Role, string> = {
  teacher: TEACHER_LISTING_MESSAGE,
  dj: 'Hi! I signed up as a DJ on Bachata Calendar and need help with my DJ page.',
};

/** The three screens behind "Yes, I give private lessons". Back from them is the private lessons screen. */
export const LESSON_ROWS = ['who', 'area', 'ask'] as const;
export type LessonRow = 'lessons' | (typeof LESSON_ROWS)[number];
export const isLessonRow = (row: DetailRow | null): row is LessonRow => row === 'lessons' || (LESSON_ROWS as readonly (DetailRow | null)[]).includes(row);

interface RowWords { label: string; title: string; keys: readonly string[]; help?: string }
export const ROW: Record<DetailRow, RowWords> = {
  photo: { label: 'Photo', title: 'Your photo', keys: ['photo'] },
  city: { label: 'City', title: 'City', keys: ['city'], help: 'Town not in the list? Pick the nearest city for now.' },
  whatsapp: { label: 'WhatsApp', title: 'WhatsApp', keys: ['whatsapp'] },
  styles: { label: 'Dance styles', title: 'Dance styles', keys: ['teaching_styles'] },
  years: { label: 'Years teaching', title: 'Years teaching', keys: ['years_teaching'] },
  lessons: { label: 'Private lessons', title: 'Private lessons', keys: ['offers_private', 'private_lesson_types', 'private_lesson_locations', 'private_travel_distance'], help: 'Students can ask you from your page.' },
  who: { label: 'Who and where?', title: 'Who and where?', keys: [] },
  area: { label: 'Area and price', title: 'Area and price', keys: [] },
  ask: { label: 'How do students ask?', title: 'How do students ask?', keys: [] },
  bio: { label: 'Bio', title: 'Short bio', keys: ['bio'], help: 'Up to 280 characters. New lines are fine.' },
  dance: { label: 'Leader or follower', title: 'Leader or follower', keys: ['partner_role'] },
  instagram: { label: 'Instagram', title: 'Instagram', keys: ['instagram'], help: 'Just your name, like yourname.' },
  website: { label: 'Website', title: 'Website', keys: ['website'], help: 'Starts with https://' },
  surname: { label: 'Hide my surname on my public page', title: 'Hide my surname', keys: ['hide_surname'], help: 'Only your first name shows on your public page.' },
  'dj-name': { label: 'DJ name', title: 'DJ name', keys: ['dj_name'] },
  music: { label: 'Music you play', title: 'Music you play', keys: ['genres'], help: 'For example Bachata, Kizomba or Salsa.' },
  soundcloud: { label: 'SoundCloud', title: 'SoundCloud', keys: ['soundcloud'], help: 'What is your SoundCloud link?' },
  mixcloud: { label: 'Mixcloud', title: 'Mixcloud', keys: ['mixcloud'], help: 'What is your Mixcloud link?' },
  pricing: { label: 'Pricing', title: 'Pricing', keys: ['pricing'], help: 'How do you price a booking?' },
};

const LINKS: readonly DetailRow[] = ['instagram', 'website', 'surname'];
export const ROW_GROUPS: Record<Role, readonly (readonly DetailRow[])[]> = {
  teacher: [['photo', 'city'], ['whatsapp', 'styles', 'years', 'lessons', 'bio', 'dance'], LINKS],
  dj: [['photo', 'city'], ['whatsapp', 'dj-name', 'music', 'soundcloud', 'mixcloud', 'pricing', 'bio'], LINKS],
};

/** The row an address names, or null. */
export function rowOf(role: Role, slug: string | undefined): DetailRow | null {
  const rows: readonly DetailRow[] = role === 'teacher' ? TEACHER_DETAIL_ROWS : DJ_DETAIL_ROWS;
  return rows.find((r) => r === slug?.toLowerCase()) ?? null;
}

/** A DJ detail is the only thing that switches a DJ page on. */
export const isDjDetail = (row: DetailRow | null): boolean => row !== null && ['dj-name', 'music', 'soundcloud', 'mixcloud', 'pricing'].includes(row);

export const fieldsOf = (sections: readonly Section[], row: DetailRow): Field[] =>
  sections.flatMap((s) => s.fields).filter((f) => ROW[row].keys.includes(f.key));

export const whatsappHelp = (role: Role): string => `${WORDS[role].people[0].toUpperCase()}${WORDS[role].people.slice(1)} see this on your page.`;

export const mainLine = ({ filled, total }: { filled: number; total: number }): string =>
  filled === total ? `All ${total} main details added` : `${filled} of ${total} main details added`;

export interface RowValue { text: string; need: boolean }

/** What the list says a row holds. lessonsYes: Yes was picked in this tab and is not saved yet. */
export function rowValue(row: DetailRow, role: Role, d: Draft, more: { details: Details; picker: boolean; cityName: string | null; lessonsYes: boolean; contacts: { whatsapp: string | null; instagram: string | null } }): RowValue {
  const say = (text: string, need = false): RowValue => ({ text, need });
  const v = d[ROW[row].keys[0]];
  switch (row) {
    case 'photo':
    case 'city':
      if (isFilled(v)) return say(row === 'photo' ? 'Added' : more.cityName ?? 'Added');
      return role === 'teacher' ? say('Needed', true) : say('Not added');
    case 'surname':
      return say(v === true ? 'Yes' : 'No');
    case 'lessons': {
      const { offers_private: offers } = more.details;
      if (!more.picker) return say(offers === true ? 'Yes' : offers === false ? 'No, not now' : 'Not added');
      const begun = more.lessonsYes || ['private_lesson_types', 'private_lesson_locations', 'lessons_area', 'ask_choice'].some((k) => isFilled(more.details[k]));
      if (offers === false && !more.lessonsYes) return say('No, not now');
      if (offers !== true && !begun) return say('Not added');
      return say(offers === true && !lessonsMissing({}, more.details, more.contacts) ? 'Yes' : 'Not finished');
    }
    default:
      return say(isFilled(v) ? (Array.isArray(v) ? v.join(', ') : String(v)) : 'Not added');
  }
}
