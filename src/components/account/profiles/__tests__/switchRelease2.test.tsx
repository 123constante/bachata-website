// @vitest-environment jsdom
/** Teacher journey release 2: the leave guard, Add -> Yes/Skip (one save, a failed save stays), the one-time hint. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileSides, type SidesFacts } from '@/lib/accountRouting';
import { useLeaveGuard, useRegisterLeaveAsk } from '@/modules/areas/shared/leaveGuard';
import { DoYouSheet } from '@/modules/areas/home/DoYouSheet';
import type { RoleWriters } from '@/modules/areas/home/rolesApi';

const rpc = vi.hoisted(() => vi.fn());
const world = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc, from: vi.fn() } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'switchSheetV2' ? true : t[k as keyof typeof t]) }) };
});
const facts = { dancer: 'complete', areaAllowed: true, dancerFace: { firstName: 'Ana', avatarUrl: null }, organisers: [] };
vi.mock('../useProfileSides', () => ({
  useProfileSides: () => ({ facts, state: profileSides(facts as unknown as SidesFacts), openRequestCount: 0 }),
}));
vi.mock('@/hooks/useAuth', async () => ({
  useAuth: () => ({ user: { id: 'u1' }, session: null }),
  ProfileGateContext: (await import('react')).createContext(null),
}));

import { ProfileSwitcher } from '../ProfileSwitcher';

beforeEach(() => {
  localStorage.clear();
  world.rows = [{ role: 'teacher', active: true, complete: true }];
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string) => (fn === 'my_roles_v1' ? { data: world.rows, error: null } : { data: [], error: null }));
});
afterEach(cleanup);

const asked = vi.fn();
const DirtyForm = () => {
  useLeaveGuard(true);
  useRegisterLeaveAsk(asked);
  return null;
};
const mount = (node: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  );

describe('Switch sheet', () => {
  it('a row asks before leaving a form with unsaved edits', async () => {
    mount(<><DirtyForm /><ProfileSwitcher where={{ area: 'dancer' }} /></>);
    fireEvent.click(screen.getByTestId('profile-switcher-button'));
    fireEvent.click(await screen.findByTestId('switch-sheet-v2-card-teacher'));
    expect(asked).toHaveBeenCalledTimes(1);
  });
});

describe('the one-time hint on the dancer bar', () => {
  it('shows once per browser for a person with a second area', async () => {
    mount(<ProfileSwitcher where={{ area: 'dancer' }} />);
    expect((await screen.findByTestId('switch-hint')).textContent).toContain('Teacher area');
    cleanup();
    mount(<ProfileSwitcher where={{ area: 'dancer' }} />);
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByTestId('switch-hint')).toBeNull();
  });
  it('never for a dancer with one area', async () => {
    world.rows = [];
    mount(<ProfileSwitcher where={{ area: 'dancer' }} />);
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByTestId('switch-hint')).toBeNull();
  });
});

describe('DoYouSheet', () => {
  const writers = (setIntent: () => Promise<void>) =>
    ({ fetchIntent: vi.fn(async () => ({ roles: [], declined: [] })), setIntent: vi.fn(setIntent), setDeclined: vi.fn(async () => undefined) }) as unknown as RoleWriters;

  it('tapping Yes twice saves once', async () => {
    const w = writers(async () => undefined);
    const done = vi.fn();
    mount(<DoYouSheet role="teacher" writers={w} onDone={done} onClose={() => undefined} />);
    const yes = screen.getByTestId('do-you-teacher-yes');
    fireEvent.click(yes);
    fireEvent.click(yes);
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    expect(w.setIntent).toHaveBeenCalledTimes(1);
  });
  it('a failed Yes keeps the sheet open and says so', async () => {
    const w = writers(async () => { throw new Error('offline'); });
    const done = vi.fn();
    mount(<DoYouSheet role="dj" writers={w} onDone={done} onClose={() => undefined} />);
    fireEvent.click(screen.getByTestId('do-you-dj-yes'));
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
    expect(screen.getByTestId('do-you-dj')).toBeTruthy();
    expect(done).not.toHaveBeenCalled();
  });
});
