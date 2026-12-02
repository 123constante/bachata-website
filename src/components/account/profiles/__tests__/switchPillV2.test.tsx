// @vitest-environment jsdom
/** Flag switchPillV2: organiser top bar with the Switch pill. Table: flag x shapes. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileSides, type SidesFacts } from '@/lib/accountRouting';

const world = vi.hoisted(() => ({ pill: true, sheet: true, r4: true, facts: null as unknown, badge: 2 }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc: vi.fn(async () => ({ data: [], error: null })), from: vi.fn() } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'switchPillV2' ? world.pill : k === 'switchSheetV2' ? world.sheet : k === 'dashboardSwitchR4' ? world.r4 : t[k as keyof typeof t]) }) };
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

import { ProfileSwitcher } from '../ProfileSwitcher';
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

beforeEach(() => { world.pill = true; world.sheet = true; world.r4 = true; world.badge = 2; });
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
    expect(pill.style.background).toMatch(/#b85a14|rgb\(184, 90, 20\)/);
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

describe('trigger gating', () => {
  it.each([
    ['pill on, sheet off', true, false, true],
    ['pill on, sheet on, R4 switch off', true, true, false],
  ])('%s: today’s header, no pill', async (_n, pill, sheet, r4) => {
    world.pill = pill; world.sheet = sheet; world.r4 = r4;
    mount(orgFacts('Salsa Nights', null));
    expect(await screen.findByTestId('r4-switch')).toBeTruthy();
    expect(screen.queryByTestId('r4-role-word')).toBeNull();
    expect(screen.queryByTestId('switch-pill-avatar')).toBeNull();
    expect(screen.queryByTestId('switch-pill-avatar-img')).toBeNull();
  });

  it('all three on: the new bar', async () => {
    mount(orgFacts('Salsa Nights', null));
    expect(await screen.findByTestId('r4-role-word')).toBeTruthy();
    expect(screen.queryByTestId('r4-switch')).toBeNull();
  });

  it('a switcher without the pill prop (OrganiserShell path) is the round avatar button', async () => {
    world.facts = orgFacts('Salsa Nights', null);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><ProfileSwitcher where={{ area: 'organiser', organiserId: 'o1' }} /></MemoryRouter>
      </QueryClientProvider>,
    );
    const b = await screen.findByTestId('profile-switcher-button');
    expect(b.style.background).toBe('');
    expect(screen.queryByTestId('profile-switcher-label')).toBeNull();
    expect(b.className).toContain('w-[44px]');
  });
});

describe('pill exact look', () => {
  it('sizes, colours, focus return, dead photo', async () => {
    mount(orgFacts('Salsa Nights', 'https://x.example/p.jpg'));
    const pill = await screen.findByTestId('profile-switcher-button');
    expect(pill.style.padding).toBe('0px 14px 0px 5px');
    const img = screen.getByTestId('switch-pill-avatar-img');
    expect(img.style.width).toBe('34px');
    expect(img.style.height).toBe('34px');
    expect(img.style.border).toMatch(/2px solid (#ffffff|rgb\(255, 255, 255\))/);
    const bar = screen.getByTestId('r4-header');
    expect(bar.style.height).toBe('64px');
    expect(bar.style.borderBottom).toMatch(/2px solid (#17161a|rgb\(23, 22, 26\))/);
    const word = screen.getByTestId('r4-role-word');
    expect(word.style.fontSize).toBe('15px');
    expect(word.style.fontWeight).toBe('700');
    fireEvent.click(pill);
    fireEvent.click(await screen.findByTestId('switch-sheet-v2-close'));
    expect(screen.queryByTestId('switch-sheet-v2')).toBeNull();
    expect(document.activeElement).toBe(pill);
    fireEvent.error(screen.getByTestId('switch-pill-avatar-img'));
    expect(screen.queryByTestId('switch-pill-avatar-img')).toBeNull();
    const ph = screen.getByTestId('switch-pill-avatar');
    expect(ph.style.background).toMatch(/#8f4510|rgb\(143, 69, 16\)/);
  });
});
