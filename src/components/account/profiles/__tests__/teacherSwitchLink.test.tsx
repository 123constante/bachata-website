// @vitest-environment jsdom
/**
 * Flag teacherSwitchLink: a person who HOLDS Teacher (my_roles_v1, active) gets a live link to
 * /account/t in the Switch sheet and on the organiser Switch page. Every other cell = today.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileSides, type SidesFacts } from '@/lib/accountRouting';
import type { AreaRole, RoleRow } from '@/modules/areas/home/rolesApi';
import { comingSoonRoles, comingSoonRolesFor, heldTeacher } from '../switchR4Model';
import { home, page } from '@/modules/organiser/p3/shell/__tests__/fixtures.strip';

const rpc = vi.hoisted(() => vi.fn());
const world = vi.hoisted(() => ({
  link: false,
  roles: 'ok' as 'ok' | 'loading' | 'failed',
  rows: [] as unknown[],
  intent: { roles: [] as string[], declined: [] as string[] },
  facts: null as unknown,
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc, from: vi.fn() } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return {
    ...m,
    flags: new Proxy(m.flags, {
      get: (t, k) => (k === 'dashboardSwitchR4' ? true : k === 'teacherSwitchLink' ? world.link : t[k as keyof typeof t]),
    }),
  };
});
vi.mock('../useProfileSides', () => ({
  useProfileSides: () => ({ facts: world.facts, state: profileSides(world.facts as SidesFacts), openRequestCount: 0 }),
}));
vi.mock('@/hooks/useAuth', async () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, session: null, signOut: async () => 'signed-out' }),
  ProfileGateContext: (await import('react')).createContext(null),
}));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));

import { ProfileSwitcher } from '../ProfileSwitcher';
import P3Routes from '@/modules/organiser/p3/shell/P3Routes';
import { P3_BASE, P3_PATHS } from '@/modules/organiser/p3/shell/paths';

beforeEach(() => {
  world.link = false;
  world.roles = 'ok';
  world.rows = [];
  world.intent = { roles: [], declined: [] };
  world.facts = { organisers: [], dancer: 'complete', areaAllowed: true, dancerFace: { firstName: 'Ana', avatarUrl: null } };
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'my_roles_v1') {
      if (world.roles === 'loading') return new Promise(() => undefined);
      if (world.roles === 'failed') return { data: null, error: { message: 'boom' } };
      return { data: world.rows, error: null };
    }
    if (fn === 'my_role_intent_v1') return { data: world.intent, error: null };
    if (fn === 'organiser_home_v1') return { data: home(page('a', 'Ritmo', 'owner')), error: null };
    return { data: [], error: null };
  });
  try { window.localStorage.clear(); } catch { /* none */ }
});
afterEach(cleanup);

const role = (r: AreaRole, active = true): RoleRow => ({ role: r, active, complete: true });
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

type Cell = { name: string; rows: unknown[]; intent: string[]; roles?: 'loading' | 'failed'; held: boolean };
const cells: Cell[] = [
  { name: 'held', rows: [role('teacher')], intent: [], held: true },
  { name: 'picked only', rows: [], intent: ['teacher'], held: false },
  { name: 'held and picked', rows: [role('teacher')], intent: ['teacher'], held: true },
  { name: 'neither', rows: [], intent: [], held: false },
  { name: 'DJ picked', rows: [], intent: ['dj'], held: false },
  { name: 'held but inactive', rows: [role('teacher', false)], intent: ['teacher'], held: false },
  { name: 'roles still loading', rows: [role('teacher')], intent: ['teacher'], roles: 'loading', held: false },
  { name: 'roles load failed', rows: [role('teacher')], intent: ['teacher'], roles: 'failed', held: false },
];

describe('pure rules', () => {
  it('heldTeacher', () => {
    expect(heldTeacher(undefined)).toBe(false);
    expect(heldTeacher([])).toBe(false);
    expect(heldTeacher([role('teacher', false)])).toBe(false);
    expect(heldTeacher([role('dj')])).toBe(false);
    expect(heldTeacher([role('teacher')])).toBe(true);
  });
  it('comingSoonRolesFor equals comingSoonRoles unless link on and held', () => {
    const intent = { roles: ['teacher', 'dj'], declined: [] };
    for (const roles of [undefined, [], [role('teacher')]]) {
      expect(comingSoonRolesFor(intent, roles, false)).toEqual(comingSoonRoles(intent));
    }
    expect(comingSoonRolesFor(intent, undefined, true)).toEqual(['teacher', 'dj']);
    expect(comingSoonRolesFor(intent, [role('teacher')], true)).toEqual(['dj']);
  });
});

describe('Switch sheet', () => {
  const open = async () => {
    render(<QueryClientProvider client={client()}><MemoryRouter><ProfileSwitcher where={{ area: 'dancer' }} /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(screen.getByTestId('profile-switcher-button'));
    await screen.findByTestId('profile-switcher-your-areas');
  };
  describe.each([true, false])('flag %s', (link) => {
    it.each(cells)('$name', async (c) => {
      world.link = link;
      world.rows = c.rows;
      world.roles = c.roles ?? 'ok';
      world.intent = { roles: c.intent, declined: [] };
      await open();
      if (link && c.held) {
        const a = await screen.findByTestId('profile-switcher-teacher');
        expect(a.closest('a')?.getAttribute('href')).toBe('/account/t');
        expect(a.textContent).toContain('Teacher');
        expect(a.textContent).not.toMatch(/Coming soon/);
        expect(screen.queryByTestId('profile-switcher-soon-teacher')).toBeNull();
      } else {
        await new Promise((r) => setTimeout(r, 20));
        expect(screen.queryByTestId('profile-switcher-teacher')).toBeNull();
        const picked = c.intent.includes('teacher');
        expect(!!screen.queryByTestId('profile-switcher-soon-teacher')).toBe(picked && !(c.name === 'held and picked' && link));
        expect(!!screen.queryByTestId('profile-switcher-soon-dj')).toBe(c.intent.includes('dj'));
      }
    });
  });
  it('flag on, held Teacher + DJ picked: no stray heading, only the DJ chip says Coming soon', async () => {
    world.link = true;
    world.rows = [role('teacher')];
    world.intent = { roles: ['teacher', 'dj'], declined: [] };
    await open();
    await screen.findByTestId('profile-switcher-teacher');
    const card = screen.getByTestId('profile-switcher-soon');
    expect(screen.getByTestId('profile-switcher-soon-dj')).toBeTruthy();
    expect(card.querySelectorAll('h3')).toHaveLength(0);
    expect(card.textContent?.match(/Coming soon/gi)).toHaveLength(1);
  });
  it('flag off: roles are never read', async () => {
    world.rows = [role('teacher')];
    await open();
    expect(rpc).not.toHaveBeenCalledWith('my_roles_v1', undefined);
  });
});

describe('Organiser Switch page', () => {
  const open = async () => {
    render(
      <QueryClientProvider client={client()}>
        <MemoryRouter initialEntries={[`${P3_PATHS.youSwitch}?o=a`]}>
          <Routes><Route path={`${P3_BASE}/*`} element={<P3Routes />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getAllByTestId('switch-row')).toHaveLength(1));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('my_role_intent_v1', undefined));
  };
  describe.each([true, false])('flag %s', (link) => {
    it.each(cells)('$name', async (c) => {
      world.link = link;
      world.rows = c.rows;
      world.roles = c.roles ?? 'ok';
      world.intent = { roles: c.intent, declined: [] };
      await open();
      await new Promise((r) => setTimeout(r, 20));
      const a = screen.queryByTestId('switch-area-teacher');
      if (link && c.held) {
        expect(a?.getAttribute('href')).toBe('/account/t');
        expect(screen.queryByTestId('switch-soon-teacher')).toBeNull();
      } else {
        expect(a).toBeNull();
        expect(!!screen.queryByTestId('switch-soon-teacher')).toBe(c.intent.includes('teacher'));
        expect(!!screen.queryByTestId('switch-soon-dj')).toBe(c.intent.includes('dj'));
      }
    });
  });
});
