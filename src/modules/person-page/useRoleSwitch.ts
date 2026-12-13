// The one gate in front of the role bar, shared by the role pages and the public dancer page.
import { flags } from '@/lib/featureFlags';
import { usePeopleBadges } from './badges';
import type { PersonRole } from './personRoles';
import { roleSwitchModel, type RoleSwitch } from './roleSwitch';
import { usePersonSnapshot } from './usePersonRoles';

/**
 * The bar's model, or null = no bar: `skip` (a branch that never shows it), no id, until both the
 * badges read (roles) and the person read (name) have answered, and never a Back link into a hub
 * that would 404.
 */
export function useRoleSwitch(current: PersonRole, id: string | undefined, slug: string | null | undefined, skip = false): RoleSwitch | null {
  const off = skip || !id;
  const { badges } = usePeopleBadges(off ? [] : [id as string]);
  const person = usePersonSnapshot(off ? undefined : id);
  // No snapshot (or no visible role) = /people/:id would 404.
  if (off || !person.answered || !person.snapshot?.roles.length) return null;
  return roleSwitchModel({
    badge: badges.get(id as string),
    current,
    slugOrId: slug ?? id,
    name: person.snapshot.name,
    teacherPagesOpen: flags.teacherDetail,
  });
}
