// The one rule for what a teacher is publicly called (owner decision 2026-12-26): the typed
// display name, else first name + surname. No privacy logic here: the database already masks
// display_name and surname for people who hide their surname.
import { resolvePublicName } from '@/lib/publicName';

type PersonNameRow = {
  entity_id?: string | null;
  display_name?: string | null;
  first_name?: string | null;
  surname?: string | null;
};

/** null when the row carries no name at all. A row without display_name (cached) still works. */
export function personPublicName(row: PersonNameRow): string | null {
  return resolvePublicName({
    id: row.entity_id,
    display_name: row.display_name,
    first_name: row.first_name,
    surname: row.surname,
  });
}
