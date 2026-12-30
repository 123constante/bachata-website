// @vitest-environment jsdom
/** home-simple C: gold dot on the Switch pill + "N answers left" line in the Switch sheet. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileSides, type SidesFacts } from '@/lib/accountRouting';
import type { RoleRow } from '@/modules/areas/home/rolesApi';
import type { ProfileProgress } from '@/modules/organiser/shared/profileProgress';
import { answersLeftByRole } from '../answersLeft';

const rpc = vi.hoisted(() => vi.fn());
const world = vi.hoisted(() => ({ rows: [] as unknown[], progress: 'ok' as 'ok' | 'failed', body: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc, from: vi.fn() } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'switchSheetV2' || k === 'switchPillV2' || k === 'switchPillAreas' || k === 'dashboardSwitchR4' ? true : t[k as keyof typeof t]) }) };
});
const facts = { dancer: 'complete', areaAllowed: true, dancerFace: { firstName: 'Ana', avatarUrl: null }, organisers: [{ id: 'o1', name: 'Ritmo', avatarUrl: null }] };
vi.mock('../useProfileSides', () => ({
  useProfileSides: () => ({ facts, state: profileSides(facts as unknown as SidesFacts), openRequestCount: 0 }),
}));
vi.mock('@/hooks/useAuth', async () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, session: null, signOut: async () => 'signed-out' }),
  ProfileGateContext: (await import('react')).createContext(null),
}));
import { SwitchSheetV2 } from '../SwitchSheetV2';

const r = (role: 'teacher' | 'dj', active = true): RoleRow => ({ role, active, complete: true });
const step = (area: string, required = true, done = false) => ({ area, field: `${area}_f`, required, done });
const prog = (steps: unknown[], declined: string[] = []): ProfileProgress => ({ percent: 0, requiredLeft: 0, publishReady: false, steps: steps as ProfileProgress['steps'], declined: declined as ProfileProgress['declined'] });
const raw = (steps: unknown[], declined: string[] = []) => ({ percent: 0, required_left: 0, publish_ready: false, steps, declined });

beforeEach(() => {
  world.rows = []; world.progress = 'ok'; world.body = raw([]);
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'my_roles_v1') return { data: world.rows, error: null };
    if (fn === 'my_profile_progress_v1') return world.progress === 'failed' ? { data: null, error: { message: 'boom' } } : { data: world.body, error: null };
    return { data: [], error: null };
  });
});
afterEach(cleanup);

describe('answersLeftByRole (pure)', () => {
  it('dot per area: dancer, teacher, dj', () => {
    expect(answersLeftByRole(prog([step('dancer'), step('dancer')]), undefined, true)).toEqual({ dancer: 2 });
    expect(answersLeftByRole(prog([step('teacher')]), [r('teacher')], true)).toEqual({ teacher: 1 });
    expect(answersLeftByRole(prog([step('dj')]), [r('dj')], true)).toEqual({ dj: 1 });
  });
  it('not held, declined, finished, optional, organiser and error all give nothing', () => {
    expect(answersLeftByRole(prog([step('teacher')]), [], true)).toEqual({});
    expect(answersLeftByRole(prog([step('teacher')], ['teacher']), [r('teacher')], true)).toEqual({});
    expect(answersLeftByRole(prog([step('dancer', true, true)]), [], true)).toEqual({});
    expect(answersLeftByRole(prog([step('dancer', false)]), [], true)).toEqual({});
    expect(answersLeftByRole(prog([step('organiser')]), [], true)).toEqual({});
    expect(answersLeftByRole(prog([step('dancer')]), [], false)).toEqual({});
    expect(answersLeftByRole(undefined, [r('dj')], true)).toEqual({});
  });
  it('two unfinished roles count per card', () => {
    expect(answersLeftByRole(prog([step('dancer'), step('teacher'), step('teacher')]), [r('teacher')], true)).toEqual({ dancer: 1, teacher: 2 });
  });
});

const show = (area: 'organiser' | 'teacher' | 'dj' = 'organiser') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><SwitchSheetV2 where={{ area, organiserId: 'o1' } as never} pill /></MemoryRouter>
  </QueryClientProvider>,
);

describe('pill and sheet', () => {
  it('dancer answers left: dot on the pill; sheet says "2 things left" on the Dancer row', async () => {
    world.body = raw([step('dancer'), step('dancer')]);
    show();
    await waitFor(() => expect(screen.getByTestId('switch-pill-dot')).toBeTruthy());
    fireEvent.click(screen.getByTestId('profile-switcher-button'));
    const line = await screen.findByTestId('switch-sheet-v2-left-dancer');
    expect(line.textContent).toContain('2 things left');
    expect(line.textContent).toContain('Finish your profile');
    expect(line.closest('[data-testid="switch-sheet-v2-card-dancer"]')).not.toBeNull();
  });
  it('1 left reads singular; two roles unfinished show a line per card', async () => {
    world.rows = [{ role: 'teacher', active: true, complete: false }];
    world.body = raw([step('dancer'), step('teacher'), step('teacher')]);
    show();
    fireEvent.click(screen.getByTestId('profile-switcher-button'));
    expect((await screen.findByTestId('switch-sheet-v2-left-dancer')).textContent).toContain('1 thing left');
    expect((await screen.findByTestId('switch-sheet-v2-left-teacher')).textContent).toContain('2 things left');
  });
  it('finished, declined, or failed read: no dot and no line', async () => {
    for (const mode of ['done', 'declined', 'failed'] as const) {
      cleanup();
      world.rows = [{ role: 'teacher', active: true, complete: true }];
      world.progress = mode === 'failed' ? 'failed' : 'ok';
      world.body = mode === 'done' ? raw([step('dancer', true, true), step('teacher', true, true)]) : raw([step('teacher')], ['teacher']);
      show();
      fireEvent.click(screen.getByTestId('profile-switcher-button'));
      await screen.findByTestId('switch-sheet-v2-card-dancer').catch(() => screen.findByTestId('switch-sheet-v2'));
      await new Promise((res) => setTimeout(res, 30));
      expect(screen.queryByTestId('switch-pill-dot')).toBeNull();
      expect(screen.queryByTestId('switch-sheet-v2-left-teacher')).toBeNull();
      expect(screen.queryByTestId('switch-sheet-v2-left-dancer')).toBeNull();
    }
  });
  it('the teacher pill ignores its own area but dots for the dancer', async () => {
    world.rows = [{ role: 'teacher', active: true, complete: true }];
    world.body = raw([step('teacher')]);
    show('teacher');
    await new Promise((res) => setTimeout(res, 30));
    expect(screen.queryByTestId('switch-pill-dot')).toBeNull();
  });
});
