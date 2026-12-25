import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { fetchMyRoles, myRolesQueryKey, type RoleRow } from '@/modules/areas/home/rolesApi';
import { fetchProfileProgress, profileProgressQueryKey, type ProfileProgress } from '@/modules/organiser/shared/profileProgress';
import { heldDj, heldTeacher } from './switchR4Model';

type AnswerArea = 'dancer' | 'teacher' | 'dj';
export type AnswersLeft = Partial<Record<AnswerArea, number>>;

/**
 * Required profile answers left per non-organiser role (home-simple C). Only a role the person holds counts, a
 * declined role never does, a finished role is absent. Progress not loaded (loading or failed) = {} = no dot, no line.
 */
export function answersLeftByRole(progress: ProfileProgress | undefined, roles: RoleRow[] | undefined, hasDancer: boolean): AnswersLeft {
  if (!progress) return {};
  const held: Record<AnswerArea, boolean> = { dancer: hasDancer, teacher: heldTeacher(roles), dj: heldDj(roles) };
  const out: AnswersLeft = {};
  for (const area of ['dancer', 'teacher', 'dj'] as const) {
    if (!held[area]) continue;
    if (area !== 'dancer' && progress.declined.includes(area)) continue;
    const n = progress.steps.filter((s) => s.area === area && s.required && !s.done).length;
    if (n > 0) out[area] = n;
  }
  return out;
}

/** Reads roles and progress (needs a query client). Errors give {}: no dot, no line. */
export function useAnswersLeft(enabled: boolean, hasDancer: boolean): AnswersLeft {
  const uid = useAuth().user?.id;
  const roles = useQuery({ queryKey: myRolesQueryKey(uid), queryFn: fetchMyRoles, enabled });
  const progress = useQuery({ queryKey: profileProgressQueryKey(null, uid), queryFn: () => fetchProfileProgress(null), enabled });
  return answersLeftByRole(progress.data, roles.data, hasDancer);
}
