import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { eventWorkspaceQueryKey } from '../../shared/runCommands';
import { ORGANISER_HOME_KEY, seriesWorkspaceQueryKey } from '../../shared/selfServeApi';
import { invalidatePublicEventCaches } from '../../shared/publicCache';

/** Read the event again, and drop what else shows it. Resolves once the editor holds the server's answer. */
export function useReloadWorkspace(seriesId: string) {
  const qc = useQueryClient();
  const uid = useAuth().user?.id;
  return async () => {
    void qc.invalidateQueries({ queryKey: seriesWorkspaceQueryKey(seriesId, uid) });
    void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
    invalidatePublicEventCaches(qc);
    await qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey(seriesId) });
  };
}
