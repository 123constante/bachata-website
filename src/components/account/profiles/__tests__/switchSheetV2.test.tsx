// @vitest-environment jsdom
/** Flag switchSheetV2: the new Switch sheet. Table: flag x shapes. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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
  rpc.mockReset();
  rpc.mockImplementation(async (fn: string) => {
    if (fn === 'my_roles_v1') {
      if (world.roles === 'loading') return new Promise(() => undefined);
      if (world.roles === 'failed') return { data: null, error: { message: 'boom' } };
      return { data: world.rows, error: null };
    }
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

type Cell = { name: string; org: ReturnType<typeof org>[]; rows: RoleRow[]; roles?: 'loading' | 'failed'; cards: string[]; benefits: string[] };
const cells: Cell[] = [
  { name: 'dancer only', org: [], rows: [], cards: ['dancer'], benefits: ['teacher', 'dj', 'organiser'] },
  { name: 'dancer + organiser', org: [org('a', 'Ritmo')], rows: [], cards: ['dancer', 'organiser:a'], benefits: ['teacher', 'dj'] },
  { name: 'held teacher', org: [org('a', 'Ritmo')], rows: [role('teacher')], cards: ['dancer', 'organiser:a', 'teacher'], benefits: ['dj'] },
  { name: 'held DJ', org: [], rows: [role('dj')], cards: ['dancer', 'dj'], benefits: ['teacher', 'organiser'] },
  { name: 'held both', org: [org('a', 'Ritmo')], rows: [role('teacher'), role('dj')], cards: ['dancer', 'organiser:a', 'teacher', 'dj'], benefits: [] },
  { name: 'roles loading', org: [], rows: [role('teacher')], roles: 'loading', cards: ['dancer'], benefits: ['organiser'] },
  { name: 'roles failed', org: [], rows: [role('teacher')], roles: 'failed', cards: ['dancer'], benefits: ['organiser'] },
  { name: 'many organisers', org: Array.from({ length: 12 }, (_, i) => org(`o${i}`, `Org ${i}`)), rows: [], cards: ['dancer', ...Array.from({ length: 12 }, (_, i) => `organiser:o${i}`)], benefits: ['teacher', 'dj'] },
];

describe('SwitchSheetV2', () => {
  it.each(cells)('$name', async (c) => {
    world.roles = c.roles ?? 'ok';
    world.rows = c.rows;
    world.facts = { ...dancer, organisers: c.org.map((o) => ({ id: o.id, name: o.name, avatarUrl: null })) };
    await open({ area: 'dancer' });
    const sheet = await screen.findByTestId('switch-sheet-v2');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('my_roles_v1', undefined));
    await new Promise((r) => setTimeout(r, 30));
    for (const k of c.cards) expect(screen.getByTestId(`switch-sheet-v2-card-${k}`)).toBeTruthy();
    expect(sheet.querySelectorAll('[data-testid^="switch-sheet-v2-card-"]')).toHaveLength(c.cards.length);
    for (const b of ['teacher', 'dj', 'organiser']) {
      expect(!!screen.queryByTestId(`switch-sheet-v2-benefit-${b}`)).toBe(c.benefits.includes(b));
    }
    const cur = screen.getByTestId('switch-sheet-v2-card-dancer');
    expect(cur.style.border).toContain('2px');
    expect(cur.getAttribute('aria-current')).toBe('true');
    expect(screen.getAllByTestId('switch-sheet-v2-showing')).toHaveLength(1);
    expect(screen.getByTestId('switch-sheet-v2-showing').style.background).toBe('rgb(47, 107, 220)');
    if (c.cards.includes('organiser:a')) expect(screen.getByTestId('switch-sheet-v2-card-organiser:a').getAttribute('aria-current')).toBeNull();
    expect(sheet.textContent).not.toMatch(/Coming soon|Your areas|Account settings/);
    if (c.cards.includes('teacher')) expect(screen.getByTestId('switch-sheet-v2-card-teacher').getAttribute('href')).toBe('/account/t');
    if (c.cards.includes('dj')) expect(screen.getByTestId('switch-sheet-v2-card-dj').getAttribute('href')).toBe('/account/dj');
  });

  it('organiser area: the named organiser is current in its colour', async () => {
    world.facts = { ...dancer, organisers: [{ id: 'a', name: 'Ritmo', avatarUrl: null }, { id: 'b', name: 'Salsa', avatarUrl: null }] };
    await open({ area: 'organiser', organiserId: 'b' });
    const b = await screen.findByTestId('switch-sheet-v2-card-organiser:b');
    expect(b.getAttribute('aria-current')).toBe('true');
    expect(screen.getByTestId('switch-sheet-v2-showing').style.background).toBe('rgb(226, 121, 42)');
  });

  it('Escape and backdrop close; a card tap closes', async () => {
    world.facts = { ...dancer, organisers: [] };
    await open({ area: 'dancer' });
    await screen.findByTestId('switch-sheet-v2');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('switch-sheet-v2')).toBeNull();
    fireEvent.click(screen.getByTestId('profile-switcher-button'));
    fireEvent.click(await screen.findByTestId('switch-sheet-v2-backdrop'));
    expect(screen.queryByTestId('switch-sheet-v2')).toBeNull();
  });

  it('flag off: today\'s sheet, roles never read', async () => {
    world.v2 = false;
    world.facts = { ...dancer, organisers: [] };
    await open({ area: 'dancer' });
    await screen.findByTestId('profile-switcher-sheet');
    expect(screen.queryByTestId('switch-sheet-v2')).toBeNull();
    expect(rpc).not.toHaveBeenCalledWith('my_roles_v1', undefined);
  });

  it('fix round: visible heading, role-colour initials, person name on Teacher and DJ cards', async () => {
    world.rows = [role('teacher'), role('dj')];
    world.facts = { ...dancer, organisers: [{ id: 'a', name: 'Ritmo', avatarUrl: null }] };
    await open({ area: 'organiser', organiserId: 'a' });
    const h = await screen.findByRole('heading', { name: 'Switch profile' });
    expect(h.style.display).not.toBe('none');
    expect(h.className).not.toContain('sr-only');
    expect(h.style.fontWeight).toBe('700');
    expect(h.style.fontSize).toBe('20px');
    await screen.findByTestId('switch-sheet-v2-card-dj');
    const bg = (k: string) => (screen.getByTestId(`switch-sheet-v2-card-${k}`).querySelector('[data-testid="switch-sheet-v2-avatar"]') as HTMLElement).style.background;
    expect(bg('dancer')).toBe('rgb(47, 107, 220)');
    expect(bg('organiser:a')).toBe('rgb(226, 121, 42)');
    expect(bg('teacher')).toBe('rgb(122, 69, 200)');
    expect(bg('dj')).toBe('rgb(207, 59, 120)');
    const teacher = screen.getByTestId('switch-sheet-v2-card-teacher');
    const lines = teacher.querySelectorAll('.min-w-0 > span');
    expect(lines[0].textContent).toBe('Ana');
    expect(lines[1].textContent).toContain('Teacher');
    expect((lines[1].querySelector('b') as HTMLElement).style.color).toBe('rgb(122, 69, 200)');
  });

  it('fix round: no dancer name falls back to the role word', async () => {
    world.rows = [role('teacher')];
    world.facts = { dancer: 'none', areaAllowed: true, dancerFace: null, organisers: [{ id: 'a', name: 'Ritmo', avatarUrl: null }] };
    await open({ area: 'organiser', organiserId: 'a' });
    const teacher = await screen.findByTestId('switch-sheet-v2-card-teacher');
    expect(teacher.querySelectorAll('.min-w-0 > span')[0].textContent).toBe('Teacher');
  });

  it('fix round: a photo is used when the side has one', async () => {
    world.facts = { dancer: 'complete', areaAllowed: true, dancerFace: { firstName: 'Ana', avatarUrl: 'https://x.example/a.jpg' }, organisers: [] };
    await open({ area: 'organiser', organiserId: 'zz' });
    const card = await screen.findByTestId('switch-sheet-v2-card-dancer');
    expect(card.querySelector('img')?.getAttribute('src')).toBe('https://x.example/a.jpg');
  });
});
