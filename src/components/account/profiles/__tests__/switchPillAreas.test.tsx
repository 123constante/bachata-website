// @vitest-environment jsdom
/** Flag switchPillAreas: Teacher and DJ get the role-colour Switch pill. Table: flag x area x photo. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileSides, type SidesFacts } from '@/lib/accountRouting';
import type { AreaRole, RoleRow } from '@/modules/areas/home/rolesApi';

const rpc = vi.hoisted(() => vi.fn());
const world = vi.hoisted(() => ({ areas: true, orgPill: true, facts: null as unknown, rows: [] as unknown[] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc, from: vi.fn() } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return {
    ...m,
    flags: new Proxy(m.flags, {
      get: (t, k) => (k === 'switchPillAreas' ? world.areas : k === 'switchPillV2' ? world.orgPill : k === 'switchSheetV2' ? true : k === 'dashboardSwitchR4' ? true : t[k as keyof typeof t]),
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

import { ProfileSwitcher } from '../ProfileSwitcher';

const role = (r: AreaRole): RoleRow => ({ role: r, active: true, complete: true });
const facts = (avatarUrl: string | null) => ({
  dancer: 'complete', areaAllowed: true, dancerFace: { firstName: 'Ana', avatarUrl },
  organisers: [{ id: 'o1', name: 'Salsa Nights', avatarUrl: null }],
});

beforeEach(() => {
  world.areas = true;
  world.orgPill = true;
  world.rows = [role('teacher'), role('dj')];
  world.facts = facts(null);
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string) => (fn === 'my_roles_v1' ? { data: world.rows, error: null } : { data: [], error: null }));
});
afterEach(cleanup);

const mount = (where: Parameters<typeof ProfileSwitcher>[0]['where']) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><ProfileSwitcher where={where} pill /></MemoryRouter>
    </QueryClientProvider>,
  );

describe('switchPillAreas', () => {
  it('flag off + teacher: plain round button, no pill', () => {
    world.areas = false;
    mount({ area: 'teacher' });
    const b = screen.getByTestId('profile-switcher-button');
    expect(b.style.background).toBe('');
    expect(screen.queryByTestId('profile-switcher-label')).toBeNull();
  });

  it.each([
    ['teacher', 'Teacher area'],
    ['dj', 'DJ area'],
  ] as const)('flag on + %s: the drawn role pill, no face', (area, words) => {
    // Teacher area "three doors" drawing: the area's name over "Switch", no photo or initial, photo saved or not.
    world.facts = facts('https://x.example/ana.jpg');
    mount({ area });
    const b = screen.getByTestId('profile-switcher-button');
    expect(b.className).toBe('th3-rolepill');
    expect(b.getAttribute('data-role')).toBe(area);
    expect(screen.getByTestId('switch-area').textContent).toBe(words);
    expect(screen.getByTestId('profile-switcher-label').textContent).toBe('Switch');
    expect(screen.queryByTestId('switch-pill-avatar')).toBeNull();
    expect(screen.queryByTestId('switch-pill-avatar-img')).toBeNull();
  });

  // The face stays on the other areas' button (the dancer's here).
  it('no dancer name: the role letter', () => {
    world.facts = { ...(facts(null) as object), dancer: 'none', dancerFace: null };
    mount({ area: 'dancer' } as never);
    expect(screen.getByTestId('switch-pill-avatar').textContent).toBe('D');
  });

  it('dancer photo shows as an image, no initial', () => {
    world.facts = facts('https://x.example/ana.jpg');
    mount({ area: 'dancer' } as never);
    expect(screen.getByTestId('switch-pill-avatar-img').getAttribute('src')).toBe('https://x.example/ana.jpg');
    expect(screen.queryByTestId('switch-pill-avatar')).toBeNull();
  });

  it('dancer area: the drawn button in its on-bar wrapper', () => {
    mount({ area: 'dancer' } as never);
    const b = screen.getByTestId('profile-switcher-button');
    expect(b.parentElement?.className).toBe('th th-onbar');
    expect(b.getAttribute('aria-label')).toMatch(/^You are in the Dancer area\. Switch area/);
  });

  it('organiser with switchPillV2 off + flag on: no pill', () => {
    world.orgPill = false;
    mount({ area: 'organiser', organiserId: 'o1' });
    expect(screen.queryByTestId('profile-switcher-label')).toBeNull();
    expect(screen.queryByTestId('switch-pill-avatar')).toBeNull();
  });

  it('a failed photo falls back to the initial letter', () => {
    world.facts = facts('https://x.example/broken.jpg');
    mount({ area: 'dancer' } as never);
    fireEvent.error(screen.getByTestId('switch-pill-avatar-img'));
    expect(screen.queryByTestId('switch-pill-avatar-img')).toBeNull();
    expect(screen.getByTestId('switch-pill-avatar').textContent).toBe('A');
  });

  it('organiser pill: a white chip, the orange initial circle kept', () => {
    mount({ area: 'organiser', organiserId: 'o1' });
    expect(screen.getByTestId('profile-switcher-button').style.background).toBe('rgb(255, 255, 255)');
    expect(screen.getByTestId('switch-pill-avatar').style.background).toBe('rgb(143, 69, 16)');
  });

  it('sheet from the teacher pill: Teacher current, DJ not', async () => {
    mount({ area: 'teacher' });
    fireEvent.click(screen.getByTestId('profile-switcher-button'));
    const t = await screen.findByTestId('switch-sheet-v2-card-teacher');
    const d = await screen.findByTestId('switch-sheet-v2-card-dj');
    expect(t.getAttribute('aria-current')).toBe('true');
    expect(d.getAttribute('aria-current')).toBeNull();
  });
});
