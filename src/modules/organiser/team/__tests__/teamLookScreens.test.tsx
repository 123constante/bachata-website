// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { Route } from 'react-router-dom';

const h = vi.hoisted(() => ({ rpc: vi.fn(), home: vi.fn(), people: vi.fn(), changes: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a), auth: {} } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me', email: 'me@x.example' }, signOut: vi.fn() }) }));
vi.mock('@/modules/organiser/shared/selfServeApi', async () => ({ ...(await vi.importActual<object>('@/modules/organiser/shared/selfServeApi')), fetchOrganiserHome: h.home }));
vi.mock('../../p3/r4/r4TeamR2Api', async (orig) => ({
  ...(await orig<typeof import('../../p3/r4/r4TeamR2Api')>()), fetchTeamR2People: h.people, fetchTeamR2Changes: h.changes,
}));
import TeamFlow from '../TeamFlow';
import { flags } from '@/lib/featureFlags';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { makeRpc, mountAt, org, row } from './fixtures';

const f = flags as unknown as { organiserLookYou: boolean; organiserTeamR2: boolean };
const routes = (
  <>
    <Route path="/account/o/team/add" element={<TeamFlow step="add" />} />
    <Route path="/account/o/team/:userId" element={<TeamFlow step="person" />} />
  </>
);
beforeEach(() => {
  h.home.mockResolvedValue({ today: '2026-11-25', organisers: [{ ...org('owner'), role: 'owner' }] });
  h.rpc.mockImplementation(makeRpc({
    organiser_team_v1: () => ({ my_role: 'owner', members: [row('me', 'owner', { is_self: true }), row('ana', 'manager', { display_name: 'Ana Maria' })] }),
    list_organiser_access_requests_v1: [], organiser_team_browse_people_v1: [], organiser_team_search_people_v1: [],
  }).rpc);
  h.people.mockResolvedValue({ people: [{ userId: 'ana', profileId: null, name: 'Ana Maria', avatarUrl: null, role: 'manager', canSignIn: true, onPublic: true, isYou: false, doorUntil: null, doorExpired: false }], invites: [] });
  h.changes.mockResolvedValue([]);
});
afterEach(() => { cleanup(); f.organiserLookYou = false; f.organiserTeamR2 = false; });

const wrapper = async (path: string, ready: string, on: boolean, r2: boolean) => {
  f.organiserLookYou = on; f.organiserTeamR2 = r2;
  const { findByTestId, container } = mountAt(path, routes);
  await findByTestId(ready);
  return container.querySelector('.flex.flex-col.gap-3.p-3');
};

describe.each([[false], [true]])('Add someone and Person, R2 %s', (r2) => {
  it.each([
    ['add', ORG_PATHS.teamAdd, 'add-search'],
    ['person', `${ORG_PATHS.team}/ana`, 'person-role'],
  ])('%s: flag off has no class, flag on adds only team-look', async (_n, path, ready) => {
    if (_n === 'add' && r2) ready = 'add-whatsapp';
    const off = await wrapper(path, ready, false, r2);
    expect(off?.className).toBe('flex flex-col gap-3 p-3');
    cleanup();
    const on = await wrapper(path, ready, true, r2);
    expect(on?.className).toBe('flex flex-col gap-3 p-3 team-look');
  });
});
