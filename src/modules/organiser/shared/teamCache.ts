import type { QueryClient } from '@tanstack/react-query';

/**
 * The team is read under two keys: organiserTeamQueryKey (More, handover, You) and teamR2PeopleKey (the
 * Team page). A change to the team makes both stale; await it to know the lists are fresh. Strings, so test mocks of either api keep working;
 * teamCache.test.ts pins them.
 */
export function invalidateTeam(qc: QueryClient, organiserId: string | undefined): Promise<unknown> {
  return Promise.all(['organiser-team', 'organiser-team-r2-people', 'organiser-team-r2-changes']
    .map((root) => qc.invalidateQueries({ queryKey: [root, organiserId] })));
}
