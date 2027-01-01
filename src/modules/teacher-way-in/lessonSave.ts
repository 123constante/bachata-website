// Two rules both pages that save lessons share: what the saved row looks like afterwards, and which contact still has to be saved.
import { withUkCode } from '@/lib/phoneRules';
import { STYLE_NAMES } from '@/modules/areas/shared/teachingStyles';
import type { JourneyAnswers } from './draft';
import { savedContacts } from './journeyState';
import { LESSON_KINDS, LESSON_PLACES, type AskWay } from './privateAsk';

type Details = Record<string, unknown>;
const LISTS = ['teaching_styles', 'private_lesson_types', 'private_lesson_locations'];
const FIXED: readonly unknown[] = [...STYLE_NAMES, ...LESSON_KINDS, ...LESSON_PLACES];

/** The saved row after this patch. The server keeps old saved words that are not on its list. */
export function afterSave(before: Details, patch: Details): Details {
  const old = (k: string) => (Array.isArray(before[k]) ? (before[k] as unknown[]).filter((w) => !FIXED.includes(w)) : []);
  return { ...before, ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, LISTS.includes(k) && Array.isArray(v) ? [...v, ...old(k)] : v])) };
}

const bare = (instagram: string) => instagram.trim().replace(/^@/, '');

/** The contact picked on the ask screen when it is typed there. null = the saved one is used: only the choice is stored. */
export function contactToSave(j: JourneyAnswers, d: Details, mine: { whatsapp: string | null; instagram: string | null }): { whatsapp: string } | { instagram: string } | null {
  const way = j.way ?? (d.ask_choice as AskWay | undefined);
  if (!way || savedContacts(mine)[way]) return null;
  const value = (j.ways?.[way] ?? mine[way] ?? '').trim();
  return way === 'instagram' ? { instagram: bare(value) } : { whatsapp: withUkCode(value) };
}
