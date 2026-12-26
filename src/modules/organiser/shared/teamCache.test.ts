import { describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { teamR2ChangesKey, teamR2PeopleKey } from '@/modules/organiser/p3/r4/r4TeamR2Api';
import { invalidateTeam } from './teamCache';
import { organiserTeamQueryKey } from './teamRpcApi';

describe('invalidateTeam', () => {
  it('covers both team reads and the change log', () => {
    const qc = new QueryClient();
    const spy = vi.spyOn(qc, 'invalidateQueries');
    invalidateTeam(qc, 'org1');
    expect(spy.mock.calls.map(([f]) => f?.queryKey)).toEqual([
      organiserTeamQueryKey('org1'), teamR2PeopleKey('org1'), teamR2ChangesKey('org1'),
    ]);
  });
});
