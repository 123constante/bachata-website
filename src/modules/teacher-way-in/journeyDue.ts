// The reads behind journeyDoor: is there a compulsory teacher question to ask? Loaded only when a door is used.
import { fetchIsAdmin } from '@/modules/admin-organisers/adminApi';
import { fetchMyRoleIntent, fetchMyRoles } from '@/modules/areas/home/rolesApi';
import { clearPending, isPending, type JourneyDue, type JourneyWay } from './journeyDoor';
import { stepsFor } from './journeyState';
import { readMissingV3 } from './teacherDancerApi';

/** Throws when a read fails: the caller then goes on as today. */
export async function readDue(uid: string, way: JourneyWay): Promise<JourneyDue | null> {
  const roles = await fetchMyRoles();
  const holds = (role: string) => roles.find((r) => r.role === role && r.active);
  const hasRole = !!holds('teacher');
  // The role is on: the mark has done its work. Switched off later by an admin, it must not bring the questions back.
  if (hasRole) clearPending(uid);
  if (way !== 'add') {
    // Not a teacher, or the role was switched off: only a journey begun on this phone comes back.
    if (!hasRole && !isPending(uid)) return null;
    // Organiser setup comes first (P488).
    if (way === 'visit' && holds('organiser')?.complete === false) return null;
    if (await fetchIsAdmin()) return null;
    if (!hasRole && (await fetchMyRoleIntent()).declined.includes('teacher')) return null;
  }
  const missing = await readMissingV3();
  if (missing === 'absent') return null;
  // A teacher with every compulsory answer is left alone; the extras alone never open the questions.
  if (hasRole && stepsFor(missing).length === 0) return null;
  return { hasRole, missing, organiser: !!holds('organiser') };
}
