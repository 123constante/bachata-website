// @vitest-environment jsdom
/** Flag switchPillAreas (B2): the white bar in AreaFrame for Teacher and DJ. Table: flag x sheet flag x pillRole. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileSides, type SidesFacts } from '@/lib/accountRouting';

const rpc = vi.hoisted(() => vi.fn());
const world = vi.hoisted(() => ({ areas: true, sheet: true }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc, from: vi.fn() } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return {
    ...m,
    flags: new Proxy(m.flags, {
      get: (t, k) => (k === 'switchPillAreas' ? world.areas : k === 'switchSheetV2' ? world.sheet : k === 'dashboardSwitchR4' ? true : t[k as keyof typeof t]),
    }),
  };
});
const facts = { dancer: 'complete', areaAllowed: true, dancerFace: { firstName: 'Ana', avatarUrl: null }, organisers: [] };
vi.mock('@/components/account/profiles/useProfileSides', () => ({
  useProfileSides: () => ({ facts, state: profileSides(facts as unknown as SidesFacts), openRequestCount: 0 }),
}));
vi.mock('@/hooks/useAuth', async () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, session: null, signOut: async () => 'signed-out' }),
  ProfileGateContext: (await import('react')).createContext(null),
}));

import { AreaFrame } from '../shared/AreaFrame';
import { useLeaveGuard } from '../shared/leaveGuard';

const Dirty = () => {
  useLeaveGuard(true);
  return null;
};

type Role = 'teacher' | 'dj' | undefined;
const mount = (pillRole: Role, dirty = false) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <AreaFrame title="Ana" back={{ to: '/account', label: 'Account' }} pillRole={pillRole}>
          {dirty ? <Dirty /> : 'x'}
        </AreaFrame>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  world.areas = true;
  world.sheet = true;
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string) => (fn === 'my_roles_v1' ? { data: [{ role: 'teacher', active: true, complete: true }, { role: 'dj', active: true, complete: true }], error: null } : { data: [], error: null }));
});
afterEach(cleanup);

describe('area bar', () => {
  it.each([
    ['flag off', false, true, 'teacher'],
    ['sheet flag off', true, false, 'teacher'],
    ['no pillRole (YourAreasPage)', true, true, undefined],
  ] as const)('%s: today\'s header', (_n, areas, sheet, role) => {
    world.areas = areas;
    world.sheet = sheet;
    mount(role as Role);
    expect(screen.queryByTestId('area-bar')).toBeNull();
    expect(screen.getByTestId('site-home-link')).toBeTruthy();
  });

  it.each([
    ['teacher', 'Teacher', 'rgb(122, 69, 200)'],
    ['dj', 'DJ', 'rgb(179, 48, 106)'],
  ] as const)('%s: the white bar', async (role, word, colour) => {
    mount(role);
    const bar = screen.getByTestId('area-bar');
    expect(bar.style.height).toBe('64px');
    expect(bar.style.background).toBe('rgb(255, 255, 255)');
    expect(bar.style.padding).toBe('0px 10px 0px 14px');
    expect(bar.style.gap).toBe('10px');
    expect(bar.style.borderBottom).toBe('2px solid rgb(23, 22, 26)');
    expect(screen.getByTestId('area-role-word').textContent).toBe(word);
    expect(screen.getByTestId('area-back').style.color).toBe(colour);
    const home = screen.getByTestId('site-home-link');
    expect(home.getAttribute('href')).toBe('/');
    expect(screen.getAllByTestId('site-home-link')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect((await screen.findByTestId('profile-switcher-button')).style.background).toBe(colour);
  });

  it('pill tap opens the sheet with Teacher current', async () => {
    mount('teacher');
    fireEvent.click(await screen.findByTestId('profile-switcher-button'));
    expect((await screen.findByTestId('switch-sheet-v2-card-teacher')).getAttribute('aria-current')).toBe('true');
  });

  it('a dirty form: a link tap still shows the leave sheet', () => {
    mount('teacher', true);
    fireEvent.click(screen.getByTestId('area-back'));
    expect(screen.getByTestId('discard-sheet')).toBeTruthy();
  });
});
