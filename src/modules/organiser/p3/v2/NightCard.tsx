import type { DateDetail, WorkspaceDate } from '../../shared/seriesModel';
import { nightFieldState, type WriteStep } from './editorModel';

/** The override keys each fact owns. A fact shows "Only this night" only when one of these is saved on the date. */
const FACT_KEYS = {
  where: ['venue_id', 'city_id'],
  price: ['passes', 'ticket_url'],
  about: ['description'],
  flyer: ['cover_image_url'],
} as const;
type FactId = keyof typeof FACT_KEYS;

/** Which keys of this fact the date really owns (nothing is invented: an absent key never shows the tag). */
export const ownedKeys = (d: Pick<WorkspaceDate, 'override_keys'>, fact: FactId): string[] =>
  FACT_KEYS[fact].filter((k) => nightFieldState(k as never, d.override_keys, undefined) === 'changed');

const BEFORE_OF: Record<string, (x: DateDetail) => unknown> = {
  venue_id: (x) => x.venueOverride, description: (x) => x.descriptionOverride, cover_image_url: (x) => x.coverImageOverride,
  ticket_url: (x) => x.ticketUrlOverride, passes: (x) => x.passesOverride,
};

/** The step that puts a fact back to the usual value, and what it read before (for Undo). null before = no Undo. */
export function backToUsualStep(d: Pick<WorkspaceDate, 'id' | 'version' | 'override_keys'>, fact: FactId, detail: DateDetail | undefined, part: string): { step: WriteStep; before: Record<string, unknown> | null } | null {
  const keys = ownedKeys(d, fact);
  if (!keys.length) return null;
  const payload = Object.fromEntries(keys.map((k) => [k, null]));
  const before: Record<string, unknown> = {};
  let known = !!detail;
  for (const k of keys) { const f = BEFORE_OF[k]; if (detail && f) before[k] = f(detail); else known = false; }
  return {
    step: { part, target: 'occurrence', id: d.id, version: d.version, command: { kind: 'occurrence.set_override', payload }, order: 1 },
    before: known ? before : null,
  };
}
