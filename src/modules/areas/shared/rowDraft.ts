// What is typed on a one-row details screen or in the profile check, kept in this tab so a reload loses nothing (the way
// teacher-way-in/lessonsDraft does it). Only ever given back to the same person.

/** Cleared at sign-out: lib/personScopedStorage holds the same words. */
export const ROW_DRAFT_KEY = 'teach.rows';
type Kept = { uid: string; slots: Record<string, unknown> };

function read(uid: string): Record<string, unknown> {
  try {
    const kept = JSON.parse(sessionStorage.getItem(ROW_DRAFT_KEY) ?? 'null') as Kept | null;
    return kept && kept.uid === uid && typeof kept.slots === 'object' && kept.slots !== null ? kept.slots : {};
  } catch {
    return {};
  }
}

export function readRowDraft<T extends object>(uid: string | undefined, slot: string): T | null {
  const v = uid ? read(uid)[slot] : null;
  return typeof v === 'object' && v !== null ? (v as T) : null;
}

/** null = nothing typed: that screen is forgotten. */
export function writeRowDraft(uid: string | undefined, slot: string, value: object | null): void {
  if (!uid) return;
  const { [slot]: _old, ...rest } = read(uid);
  const slots = value ? { ...rest, [slot]: value } : rest;
  try {
    if (Object.keys(slots).length > 0) sessionStorage.setItem(ROW_DRAFT_KEY, JSON.stringify({ uid, slots }));
    else sessionStorage.removeItem(ROW_DRAFT_KEY);
  } catch {
    /* storage blocked: the answers still live in the page */
  }
}
