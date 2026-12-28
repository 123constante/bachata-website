/** How a venue's saved parking, station and step-free facts read. One copy for the event page, the ticket page, the venue page and the organiser card. */
const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Saved parking (`venues.parking_json`) as one line; null = not known, so the row is hidden. Never "No parking" for an unknown. */
export function parkingText(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const p = raw as { nearby_parking_notes?: unknown; parking_available?: unknown };
  return text(p.nearby_parking_notes) || (p.parking_available === true ? 'Parking available' : null);
}

export const WHEELCHAIR_WORDS: Record<string, string> = { yes: 'Step-free', limited: 'Some steps', no: 'Stairs only' };

const TUBE = /bakerloo|central|circle|district|hammersmith|jubilee|metropolitan|northern line|^northern$|piccadilly|victoria|waterloo/i;
const OVERGROUND = /overground|lioness|mildmay|windrush|weaver|suffragette|liberty/i;
/** The kind of station, only when the saved lines or mode say so. A bare or missing "metro" is the old default, so it says nothing. */
export function stationTypeOf(lines: readonly string[] | null | undefined, mode: string | null | undefined): string {
  const l = lines ?? [];
  if (l.some((x) => TUBE.test(x)) || l.includes('Underground')) return 'Underground';
  if (l.some((x) => /\bdlr\b|docklands/i.test(x))) return 'DLR';
  if (l.some((x) => OVERGROUND.test(x))) return 'Overground';
  if (l.some((x) => /elizabeth/i.test(x))) return 'Rail';
  return ({ train: 'Rail', tram: 'Tram', bus: 'Bus' } as Record<string, string>)[mode ?? ''] ?? '';
}
