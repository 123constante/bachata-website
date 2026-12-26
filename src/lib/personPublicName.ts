// The one rule for what a teacher is publicly called (owner decision 2026-12-26): the typed
// display name, else first name + surname. No privacy logic here: the database already masks
// display_name and surname for people who hide their surname.
// No imports on purpose: middleware.ts bundles this at the edge, which cannot resolve `@/`.

type PersonNameRow = {
  entity_id?: string | null;
  display_name?: string | null;
  first_name?: string | null;
  surname?: string | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** null when the row carries no name at all. A row without display_name (cached) still works. */
export function personPublicName(row: PersonNameRow): string | null {
  const clean = (v: string | null | undefined) => (typeof v === 'string' ? v.trim() : '');
  const id = clean(row.entity_id).toLowerCase();
  // Same order and id rejection as resolvePublicName (src/lib/publicName.ts).
  const candidates = [clean(row.display_name), [clean(row.first_name), clean(row.surname)].filter(Boolean).join(' ')];
  return candidates.find((c) => c !== '' && !UUID_RE.test(c) && c.toLowerCase() !== id) ?? null;
}
