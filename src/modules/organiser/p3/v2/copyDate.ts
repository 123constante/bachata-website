import { isEditableRole, type DraftPerson, type DraftSession } from '../../shared/programmeModel';
import type { DateDetail } from '../../shared/seriesModel';
import type { NightPrices } from '../../tickets/ticketsApi';

/** The facts a date can own that a copy brings over, with the word for each. null = the usual one. */
const FACTS: [key: string, word: string, read: (d: DateDetail) => unknown][] = [
  ['venue_id', 'venue', (d) => d.venueOverride], ['passes', 'price', (d) => d.passesOverride], ['cover_image_url', 'flyer', (d) => d.coverImageOverride],
  ['description', 'description', (d) => d.descriptionOverride], ['ticket_url', 'ticket link', (d) => d.ticketUrlOverride],
];

/** The set_override keys that make `to` the same as `from`. A fact `from` does not own goes back to usual. The caller adds the venue's city. */
export function factsToCopy(from: DateDetail, to: DateDetail): { payload: Record<string, unknown>; words: string[] } {
  const diff = FACTS.filter(([, , read]) => JSON.stringify(read(from) ?? null) !== JSON.stringify(read(to) ?? null));
  return { payload: Object.fromEntries(diff.map(([key, , read]) => [key, read(from) ?? null])), words: diff.map(([, word]) => word) };
}

const peopleOf = (r: DraftSession): DraftPerson[] => (r.people ?? []).filter((p) => !p.removed && isEditableRole(p.role));
const personKey = (p: DraftPerson) => `${p.id}|${p.role}`;
const isAdded = (r: DraftSession) => typeof r.original?.added_session_id === 'string';
const sameKey = (r: DraftSession) => JSON.stringify([r.type, r.title.trim(), r.start, r.end, [...r.levels].sort(), peopleOf(r).map(personKey).sort()]);

/** The rows of `to` with the classes, times and teachers of `from`. A class on one date only is added, or taken off, unless both dates have the same one. */
export function rowsLike(from: DraftSession[], to: DraftSession[]): DraftSession[] {
  const wanted = from.filter((r) => isAdded(r) && !r.removed);
  const rows = to.map((r): DraftSession => {
    if (isAdded(r)) {
      if (r.removed) return r;
      const same = wanted.findIndex((w) => sameKey(w) === sameKey(r));
      if (same < 0) return { ...r, removed: true };
      wanted.splice(same, 1);
      return r;
    }
    const src = from.find((f) => !!f.original?.series_item_id && f.original.series_item_id === r.original?.series_item_id);
    if (!src) return r;
    if (src.removed) return { ...r, removed: true };
    const want = peopleOf(src);
    // Matched by person: the server takes one change for each, so someone already on the class here keeps the role they have.
    const has = new Set((r.people ?? []).map((p) => p.id));
    const people: DraftPerson[] = [
      ...(r.people ?? []).map((p) => (isEditableRole(p.role) ? { ...p, removed: !want.some((w) => w.id === p.id) } : p)),
      ...want.filter((w) => !has.has(w.id)).map((w): DraftPerson => ({ ...w, origin: 'added', removed: false })),
    ];
    return { ...r, title: src.title, start: src.start, end: src.end, levels: [...src.levels], removed: false, people };
  });
  return [...rows, ...wanted.map((w, i): DraftSession => ({
    ...w, key: `copy:${i}`, original: null, removed: false, people: peopleOf(w).map((p) => ({ ...p, origin: 'added' as const })),
  }))];
}

/** The night ticket prices that differ. `locked`: one of them is not this person's to change. */
export function pricesToCopy(from: NightPrices, to: NightPrices): { changes: { id: string; pence: number | null }[]; locked: boolean } {
  const diff = to.tickets.flatMap((t) => {
    const src = from.tickets.find((f) => f.ticketTypeId === t.ticketTypeId);
    return src && src.nightPence !== t.nightPence ? [{ id: t.ticketTypeId, pence: src.nightPence, can: t.canChange }] : [];
  });
  return { changes: diff.map(({ id, pence }) => ({ id, pence })), locked: diff.some((d) => !d.can) };
}
