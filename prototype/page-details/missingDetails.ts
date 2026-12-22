// The ONE "missing details" list: the card and the dashboard row both read it.
import { PROMPTED_FIELDS, type PromptedField } from '@/modules/organiser/edit-in-place/fieldRules';
import { cardModel, type CardModel, type Drafts } from '@/modules/organiser/edit-in-place/draftModel';

type Entity = Parameters<typeof cardModel>[0];

export const PAGE_DETAILS: readonly PromptedField[] = [
  ...PROMPTED_FIELDS,
  { key: 'website', importance: 'Optional' as PromptedField['importance'], reason: 'Your own website, if you have one.' },
  { key: 'bio', importance: 'Recommended', reason: 'Tells dancers what your nights are like.' },
];

/** Hidden when nothing is missing, or only the website is. */
export function pageDetails(entity: Entity, drafts: Drafts = {}): CardModel {
  const m = cardModel(entity, drafts, PAGE_DETAILS.length, PAGE_DETAILS);
  return { ...m, show: m.rows.some((r) => r.key !== 'website') };
}
