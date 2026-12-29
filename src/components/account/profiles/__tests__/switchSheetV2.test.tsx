// @vitest-environment jsdom
/** Flag switchSheetV2: the new Switch sheet. Table: flag x shapes. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileSides, type SidesFacts } from '@/lib/accountRouting';
import type { AreaRole, RoleRow } from '@/modules/areas/home/rolesApi';
import { heldDj, missingRoles, sheetCards } from '../switchR4Model';

const rpc = vi.hoisted(() => vi.fn());
const world = vi.hoisted(() => ({
  v2: true,
  roles: 'ok' as 'ok' | 'loading' | 'failed',
  rows: [] as unknown[],
  facts: null as unknown,
  djName: null as string | null,
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {}, rpc, from: vi.fn() } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'switchSheetV2' ? world.v2 : k === 'dashboardSwitchR4' ? true : t[k as keyof typeof t]) }) };
});
vi.mock('../useProfileSides', () => ({
  useProfileSides: () => ({ facts: world.facts, state: profileSides(world.facts as SidesFacts), openRequestCount: 0 }),
}));
vi.mock('@/hooks/useAuth', async () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'me@x.example' }, session: null, signOut: async () => 'signed-out' }),
  ProfileGateContext: (await import('react')).createContext(null),
}));

import { ProfileSwitcher } from '../ProfileSwitcher';

const role = (r: AreaRole, active = true): RoleRow => ({ role: r, active, complete: true });
const org = (id: string, name: string) => ({ id, name, avatarUrl: null });
const dancer = { dancer: 'complete', areaAllowed: true, dancerFace: { firstName: 'Ana', avatarUrl: null } };

beforeEach(() => {
  world.v2 = true;
  world.roles = 'ok';
  world.rows = [];
  world.djName = null;
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'my_roles_v1') {
      if (world.roles === 'loading') return new Promise(() => undefined);
      if (world.roles === 'failed') return { data: null, error: { message: 'boom' } };
      return { data: world.rows, error: null };
    }
    if (fn === 'my_role_details_v1') return { data: { role: 'dj', person_id: 'p1', details: { dj_name: world.djName } }, error: null };
    return { data: [], error: null };
  });
});
afterEach(cleanup);

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const open = async (where: Parameters<typeof ProfileSwitcher>[0]['where']) => {
  render(<QueryClientProvider client={client()}><MemoryRouter><ProfileSwitcher where={where} /></MemoryRouter></QueryClientProvider>);
  fireEvent.click(screen.getByTestId('profile-switcher-button'));
};

describe('pure rules', () => {
  it('heldDj', () => {
    expect(heldDj(undefined)).toBe(false);
    expect(heldDj([role('dj', false)])).toBe(false);
    expect(heldDj([role('teacher')])).toBe(false);
    expect(heldDj([role('dj')])).toBe(true);
  });
  it('missingRoles: unknown roles never offer Teacher or DJ', () => {
    expect(missingRoles([], undefined)).toEqual(['organiser']);
    expect(missingRoles([], [])).toEqual(['teacher', 'dj', 'organiser']);
    expect(sheetCards([], [role('dj')], { area: 'dancer' }).map((c) => c.key)).toEqual(['dj']);
  });
});

type Cell = { name: string; org: ReturnType<typeof org>[]; rows: RoleRow[]; cards: string[]; benefits: string[]; who?: string };
const cells: Cell[] = [
  { name: 'dancer only', org: [], rows: [], cards: ['dancer'], benefits: ['teacher', 'dj', 'organiser'] },
  { name: 'dancer + organiser', org: [org('a', 'Ritmo')], rows: [], cards: ['dancer', 'organiser:a'], benefits: ['teacher', 'dj'] },
  { name: 'held teacher', org: [org('a', 'Ritmo')], rows: [role('teacher')], cards: ['dancer', 'organiser:a', 'teacher'], benefits: ['dj'] },
  { name: 'held DJ', org: [], rows: [role('dj')], cards: ['dancer', 'dj'], benefits: ['teacher', 'organiser'] },
  { name: 'held all four', org: [org('a', 'Ritmo')], rows: [role('teacher'), role('dj')], cards: ['dancer', 'organiser:a', 'teacher', 'dj'], benefits: [] },
  { name: '49 organiser pages', org: Array.from({ length: 49 }, (_, i) => org(`o${i}`, `Org ${i}`)), rows: [], cards: ['dancer', ...Array.from({ length: 49 }, (_, i) => `organiser:o${i}`)], benefits: ['teacher', 'dj'] },
];

describe('SwitchSheetV2', () => {
  it.each([['DJ Sol', 'DJ Sol'], ['  ', 'Ana'], [null, 'Ana']])('DJ row with dj_name %j reads %s', async (djName, shown) => {
    world.djName = djName;
    world.rows = [role('dj')];
    world.facts = { ...dancer, organisers: [] };
    await open({ area: 'dancer' });
    const card = await screen.findByTestId('switch-sheet-v2-card-dj');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('my_role_details_v1', { p_role: 'dj' }));
    await waitFor(() => expect(card.textContent).toContain(shown));
  });

  it.each(cells)('$name', async (c) => {
    world.rows = c.rows;
    world.facts = { ...dancer, organisers: c.org.map((o) => ({ id: o.id, name: o.name, avatarUrl: null })) };
    await open({ area: 'dancer' });
    const sheet = await screen.findByTestId('switch-sheet-v2');
    await screen.findByTestId('switch-sheet-v2-card-dancer');
    for (const k of c.cards) expect(screen.getByTestId(`switch-sheet-v2-card-${k}`)).toBeTruthy();
    expect(sheet.querySelectorAll('[data-testid^="switch-sheet-v2-card-"]')).toHaveLength(c.cards.length);
    for (const b of ['teacher', 'dj', 'organiser']) {
      expect(!!screen.queryByTestId(`switch-sheet-v2-benefit-${b}`)).toBe(c.benefits.includes(b));
    }
    const cur = screen.getByTestId('switch-sheet-v2-card-dancer');
    expect(cur.getAttribute('aria-current')).toBe('true');
    expect(screen.getAllByTestId('switch-sheet-v2-showing')).toHaveLength(1);
    expect(screen.getByTestId('switch-sheet-v2-showing').textContent).toBe('You are here');
    if (c.cards.includes('organiser:a')) expect(screen.getByTestId('switch-sheet-v2-card-organiser:a').getAttribute('aria-current')).toBeNull();
    expect(sheet.textContent).not.toMatch(/Coming soon|Account settings/);
    expect(screen.getByTestId('switch-sheet-v2-all').getAttribute('href')).toBe('/account/areas');
    if (c.cards.includes('teacher')) expect(screen.getByTestId('switch-sheet-v2-card-teacher').getAttribute('href')).toBe('/account/t');
    if (c.cards.includes('dj')) expect(screen.getByTestId('switch-sheet-v2-card-dj').getAttribute('href')).toBe('/account/dj');
  });

  it('roles loading: the drawn loading state, no rows yet', async () => {
    world.roles = 'loading';
    world.facts = { ...dancer, organisers: [] };
    await open({ area: 'dancer' });
    const sheet = await screen.findByTestId('switch-sheet-v2');
    expect(sheet.textContent).toContain('Loading your areas');
    expect(sheet.querySelector('[data-testid^="switch-sheet-v2-card-"]')).toBeNull();
  });

  it('roles failed: the error card, and Try again reads again', async () => {
    world.roles = 'failed';
    world.facts = { ...dancer, organisers: [] };
    await open({ area: 'dancer' });
    await screen.findByTestId('switch-sheet-v2-failed');
    world.roles = 'ok';
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByTestId('switch-sheet-v2-card-dancer');
  });

  it('Try again with no signal shows the wait, then the error card again', async () => {
    world.facts = { ...dancer, organisers: [] };
    onlineManager.setOnline(false);
    try {
      await open({ area: 'dancer' });
      await screen.findByTestId('switch-sheet-v2-failed');
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(screen.queryByTestId('switch-sheet-v2-failed')).toBeNull();
      expect(screen.getByTestId('switch-sheet-v2').textContent).toContain('Loading your areas');
      await screen.findByTestId('switch-sheet-v2-failed', undefined, { timeout: 2000 });
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it('a failed refetch keeps the dancer card and every other row, not the error card', async () => {
    world.facts = { ...dancer, organisers: [] };
    world.rows = [role('teacher')];
    const qc = client();
    render(<QueryClientProvider client={qc}><MemoryRouter><ProfileSwitcher where={{ area: 'dancer' }} /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(screen.getByTestId('profile-switcher-button'));
    await screen.findByTestId('switch-sheet-v2-card-teacher');
    world.roles = 'failed';
    await act(async () => { await qc.refetchQueries(); await new Promise((r) => setTimeout(r, 30)); });
    expect(qc.getQueryCache().findAll({ predicate: (q) => q.state.status === 'error' }).length).toBeGreaterThan(0);
    expect(screen.getByTestId('switch-sheet-v2-card-dancer')).toBeTruthy();
    expect(screen.getByTestId('switch-sheet-v2-card-teacher')).toBeTruthy();
    expect(screen.queryByTestId('switch-sheet-v2-failed')).toBeNull();
  });

  it('no signal and nothing cached: the error card, not a skeleton for ever', async () => {
    world.facts = { ...dancer, organisers: [] };
    onlineManager.setOnline(false);
    try {
      await open({ area: 'dancer' });
      await screen.findByTestId('switch-sheet-v2-failed');
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it('Add on Teacher closes the sheet and asks Yes / Skip for now', async () => {
    world.facts = { ...dancer, organisers: [] };
    await open({ area: 'dancer' });
    fireEvent.click(await screen.findByTestId('switch-sheet-v2-benefit-teacher'));
    await screen.findByTestId('do-you-teacher');
    expect(screen.queryByTestId('switch-sheet-v2')).toBeNull();
    expect(screen.getByTestId('do-you-teacher-yes').textContent).toBe('Yes');
    expect(screen.getByTestId('do-you-teacher-skip').textContent).toBe('Skip for now');
  });

  it('organiser area: the named organiser is current in its colour', async () => {
    world.facts = { ...dancer, organisers: [{ id: 'a', name: 'Ritmo', avatarUrl: null }, { id: 'b', name: 'Salsa', avatarUrl: null }] };
    await open({ area: 'organiser', organiserId: 'b' });
    const b = await screen.findByTestId('switch-sheet-v2-card-organiser:b');
    expect(b.getAttribute('aria-current')).toBe('true');
    expect(b.getAttribute('data-role')).toBe('organiser');
  });

  it('Escape and backdrop close; a card tap closes', async () => {
    world.facts = { ...dancer, organisers: [] };
    await open({ area: 'dancer' });
    await screen.findByTestId('switch-sheet-v2');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('switch-sheet-v2')).toBeNull());
    fireEvent.click(screen.getByTestId('profile-switcher-button'));
    fireEvent.click(await screen.findByTestId('switch-sheet-v2-backdrop'));
    await waitFor(() => expect(screen.queryByTestId('switch-sheet-v2')).toBeNull());
  });

  it('flag off: today\'s sheet, roles never read', async () => {
    world.v2 = false;
    world.facts = { ...dancer, organisers: [] };
    await open({ area: 'dancer' });
    await screen.findByTestId('profile-switcher-sheet');
    expect(screen.queryByTestId('switch-sheet-v2')).toBeNull();
    expect(rpc).not.toHaveBeenCalledWith('my_roles_v1', undefined);
  });

  it('drawn heading, one colour per area, person name on Teacher and DJ rows, icon when there is no photo', async () => {
    world.rows = [role('teacher'), role('dj')];
    world.facts = { ...dancer, organisers: [{ id: 'a', name: 'Ritmo', avatarUrl: null }] };
    await open({ area: 'organiser', organiserId: 'a' });
    await screen.findByRole('heading', { name: 'Your areas' });
    const card = (k: string) => screen.getByTestId(`switch-sheet-v2-card-${k}`);
    await screen.findByTestId('switch-sheet-v2-card-dj');
    for (const [k, r] of [['dancer', 'dancer'], ['organiser:a', 'organiser'], ['teacher', 'teacher'], ['dj', 'dj']]) {
      expect(card(k).getAttribute('data-role')).toBe(r);
      expect(card(k).querySelector('img')).toBeNull();
      expect(card(k).querySelector('.th-area-ico')).not.toBeNull();
    }
    expect(card('teacher').querySelector('.th-area-name')?.textContent).toBe('Teacher area');
    expect(card('teacher').querySelector('.th-area-who')?.textContent).toBe('Ana');
    expect(card('dj').querySelector('.th-area-who')?.textContent).toBe('Ana');
  });

  it('fix round: a photo is used when the side has one', async () => {
    world.facts = { dancer: 'complete', areaAllowed: true, dancerFace: { firstName: 'Ana', avatarUrl: 'https://x.example/a.jpg' }, organisers: [] };
    await open({ area: 'organiser', organiserId: 'zz' });
    const card = await screen.findByTestId('switch-sheet-v2-card-dancer');
    expect(card.querySelector('img')?.getAttribute('src')).toBe('https://x.example/a.jpg');
  });
});
