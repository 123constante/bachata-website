// @vitest-environment jsdom
/** Flag switchPillV2: organiser top bar with the Switch pill. Table: flag x shapes. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileSides, type SidesFacts } from '@/lib/accountRouting';

const world = vi.hoisted(() => ({ pill: true, facts: null as unknown, badge: 2 }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn(async () => ({ data: [], error: null })), from: vi.fn() } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'switchPillV2' ? world.pill : k === 'switchSheetV2' || k === 'dashboardSwitchR4' ? true : t[k as keyof typeof t]) }) };
});
vi.mock('../useProfileSides', () => ({
  useProfileSides: () => ({ facts: world.facts, state: profileSides(world.facts as SidesFacts), openRequestCount: 0 }),
}));
vi.mock('@/hooks/useAuth', async () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, session: null, signOut: async () => 'signed-out' }),
  ProfileGateContext: (await import('react')).createContext(null),
}));
vi.mock('@/modules/organiser/p3/data/useP3Data', () => ({ useP3Home: () => ({ data: {} }) }));
vi.mock('@/modules/organiser/p3/screens/PageScope', () => ({ usePageScope: () => ({ pageId: 'o1', selected: { name: 'Salsa Nights' }, loading: false }) }));
vi.mock('@/modules/organiser/p3/model/strip', () => ({ switchBadgeOf: () => world.badge }));
vi.mock('@/modules/organiser/p3/r4/EventChoice', () => ({ EventChoiceProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/modules/organiser/p3/onboarding/GateHost', () => ({ GateHost: () => null }));

import { R4Shell } from '@/modules/organiser/p3/r4/R4Shell';

const dancer = { dancer: 'complete', areaAllowed: true, dancerFace: { firstName: 'Ana', avatarUrl: null } };
const orgFacts = (name: string, avatarUrl: string | null, withDancer = false) => ({
  ...(withDancer ? dancer : { dancer: 'none', areaAllowed: true, dancerFace: null }),
  organisers: [{ id: 'o1', name, avatar_url: avatarUrl }],
});

const shapes: Array<[string, unknown]> = [
  ['organiser with photo', orgFacts('Salsa Nights', 'https://x.example/p.jpg')],
  ['organiser without photo', orgFacts('Salsa Nights', null)],
  ['dancer + organiser', orgFacts('Salsa Nights', null, true)],
  ['long organiser name', orgFacts('A very long organiser name that keeps going and going and going', null)],
  ['sides loading', { dancer: 'loading', areaAllowed: undefined, organisers: undefined }],
  ['sides failed', { dancer: 'none', areaAllowed: true, organisers: null }],
];

beforeEach(() => { world.pill = true; world.badge = 2; });
afterEach(cleanup);

const mount = (facts: unknown) => {
  world.facts = facts;
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/app/home']}><R4Shell /></MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('switchPillV2 on', () => {
  it.each(shapes)('%s: the new bar', async (_n, facts) => {
    mount(facts);
    const pill = await screen.findByTestId('profile-switcher-button');
    expect(pill.style.background).toMatch(/#e2792a|rgb\(226, 121, 42\)/);
    expect(pill.textContent).toContain('Switch');
    expect(pill.getAttribute('aria-label')).toBe('Switch profile');
    expect(screen.getByTestId('r4-role-word').textContent).toBe('Organiser');
    expect(screen.getByTestId('site-home-link').getAttribute('href')).toBe('/');
    expect(screen.queryByTestId('r4-switch')).toBeNull();
    expect(screen.queryByLabelText(/notification|alert|bell/i)).toBeNull();
    expect(screen.getByTestId('r4-todo')).toBeTruthy();
    expect(screen.getByTestId('r4-header')).toBeTruthy();
    expect(pill.style.height).toBe('44px');
    expect(screen.getByTestId('site-home-link').style.minHeight).toBe('44px');
  });

  it('photo shown white-bordered; no photo shows initial', async () => {
    mount(orgFacts('Salsa Nights', 'https://x.example/p.jpg'));
    const img = await screen.findByTestId('switch-pill-avatar-img');
    expect(img.style.border).toContain('2px solid');
    cleanup();
    mount(orgFacts('Salsa Nights', null));
    const ph = await screen.findByTestId('switch-pill-avatar');
    expect(ph.textContent).toBe('S');
  });

  it('tapping the pill opens the sheet', async () => {
    mount(orgFacts('Salsa Nights', null));
    fireEvent.click(await screen.findByTestId('profile-switcher-button'));
    expect(await screen.findByTestId('switch-sheet-v2')).toBeTruthy();
  });

  it('no To do link when nothing waits', async () => {
    world.badge = 0;
    mount(orgFacts('Salsa Nights', null));
    await screen.findByTestId('profile-switcher-button');
    expect(screen.queryByTestId('r4-todo')).toBeNull();
  });
});

describe('switchPillV2 off', () => {
  it('renders today’s header', async () => {
    world.pill = false;
    mount(orgFacts('Salsa Nights', null));
    expect(await screen.findByTestId('r4-switch')).toBeTruthy();
    expect(screen.queryByTestId('r4-role-word')).toBeNull();
    expect(screen.queryByTestId('site-home-link')).toBeNull();
  });
});
