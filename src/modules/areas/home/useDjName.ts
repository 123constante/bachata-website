// The person's own DJ name for the DJ row of the Switch sheet and of Your areas. Read only when the DJ area is
// held; same cache entry as the DJ pages. Not answered yet, failed or blank: null, and the row shows the first name.
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { fetchMyRoleDetails, roleDetailsQueryKey } from '../shared/areaApi';
import type { RoleRow } from './rolesApi';

export function useDjName(roles: readonly RoleRow[] | undefined): string | null {
  const uid = useAuth().user?.id;
  const q = useQuery({
    queryKey: roleDetailsQueryKey('dj', uid),
    queryFn: () => fetchMyRoleDetails('dj'),
    enabled: Boolean(uid) && Boolean(roles?.some((r) => r.role === 'dj' && r.active)),
    retry: false,
  });
  const name = q.data?.details.dj_name;
  return typeof name === 'string' && name.trim() !== '' ? name.trim() : null;
}
