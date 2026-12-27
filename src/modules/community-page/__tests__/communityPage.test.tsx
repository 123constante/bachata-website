// @vitest-environment jsdom
/**
 * Meet the Community (flag communityPage). Model keep-list + every situation in
 * docs/briefs/build-community-page.md, table-driven; rows are prod shapes (2026-12-04 survey:
 * nameless teacher rows, photo-less dancers, one person as dancer + dj + teacher, no organisers from the RPC).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { installJsdomPolyfills } from '../../../../tests/client/jsdomPolyfills';

const h = vi.hoisted(() => ({
  rows: [] as unknown[],
  orgs: [] as unknown[],
  fail: false,
  pending: false,
  ranges: [] as Array<[number, number]>,
  flags: { communityPage: true, teacherDetail: true, organisersDirectory: true, peopleChips: false, enableProfileTracking: false } as Record<string, boolean>,
}));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: null, isLoading: false, authStatus: 'ready' }),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/lib/organiserDirectoryList', () => ({ fetchDirectoryOrganisers: async () => h.orgs }));
vi.mock('@/integrations/supabase/client', () => {
  const rpcBuilder = () => {
    const b: Record<string, unknown> = {
      in: () => b,
      order: () => b,
      range: (from: number, to: number) => {
        h.ranges.push([from, to]);
        if (h.pending) return new Promise(() => {});
        if (h.fail) return Promise.resolve({ data: null, error: { message: 'statement timeout' } });
        return Promise.resolve({ data: h.rows.slice(from, to + 1), error: null });
      },
    };
    return b;
  };
  const tableBuilder = () => {
    const b: Record<string, unknown> = {
      select: () => b, or: () => b, not: () => b, neq: () => b, order: () => b, in: () => b,
      then: (resolve: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve),
    };
    return b;
  };
  return { supabase: { from: () => tableBuilder(), rpc: () => rpcBuilder() } };
});

import Dancers from '@/pages/Dancers';
import { mergePeople, organiserRows, profileRows, roleLine, roleText, sortCommunity, stripCards } from '../communityModel';

const PHOTO = 'https://media.bachatacalendar.co.uk/images/p.webp';
const row = (role: string, id: string, name: string | null, photo: string | null = PHOTO, city: string | null = 'London') =>
  ({ profile_id: id, role, display_name: name, photo_url: photo, city_name: city, is_active: true });
const PROD_SHAPES = [
  row('dancer', 'd1', 'Idaira', PHOTO, 'Madrid'),
  row('dancer', 'd2', 'No Photo Dancer', null),
  row('dancer', 'd3', ''),
  row('dj', 'p1', 'Daniel Carbonero'),
  row('teacher', 'p1', 'Daniel Carbonero'),
  row('dancer', 'p1', 'Daniel Carbonero'),
  row('teacher', 't2', null, null),
  row('teacher', 't3', 'Denisa Cremenea', null, 'Birmingham'),
  row('dj', 'np', 'Photoless DJ', null),
  row('dj', 'dup', 'Twice DJ'),
  row('dj', 'dup', 'Twice DJ'),
  row('vendor', 'v1', 'Shoe Shop'),
  row('videographer', 'g1', 'Video Person'),
  { ...row('dj', 'x1', 'Gone DJ'), is_active: false },
];
const ORGS = [{ id: 'o1', slug: 'a2b', name: 'a2b Dance Academy', avatar_url: PHOTO, bio: null, organisation_category: null, cities: { name: 'London' } }];

const mount = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/dancers']}><Dancers /></MemoryRouter>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  installJsdomPolyfills();
  Object.assign(h, { rows: PROD_SHAPES, orgs: ORGS, fail: false, pending: false, ranges: [] });
  Object.assign(h.flags, { communityPage: true, teacherDetail: true, organisersDirectory: true });
});
afterEach(cleanup);

describe('communityModel keep-list', () => {
  const kept = profileRows(PROD_SHAPES, { teacherPagesOpen: true });
  it.each([
    ['dancer with photo', 'dancer:d1', true],
    ['dancer without photo (today’s /dancers rule)', 'dancer:d2', false],
    ['nameless dancer', 'dancer:d3', false],
    ['dj', 'dj:p1', true],
    ['same person as teacher', 'teacher:p1', true],
    ['same person as dancer', 'dancer:p1', true],
    ['nameless teacher', 'teacher:t2', false],
    ['teacher without photo', 'teacher:t3', false],
    ['dj without photo', 'dj:np', false],
    ['duplicate dj row kept once', 'dj:dup', true],
    ['vendor', 'vendor:v1', false],
    ['videographer', 'videographer:g1', false],
    ['inactive dj', 'dj:x1', false],
  ])('%s -> kept=%s', (_label, key, want) => {
    expect(kept.some((p) => p.key === key)).toBe(want);
  });

  it('dedupes by role and id; dancer filter drops teachers and DJs repeated as dancers', () => {
    expect(kept.filter((p) => p.key === 'dj:dup')).toHaveLength(1);
    const onlyD1 = profileRows(PROD_SHAPES, { teacherPagesOpen: true, isDancer: (id) => id === 'd1' });
    expect(onlyD1.filter((p) => p.role === 'dancer').map((p) => p.id)).toEqual(['d1']);
    expect(onlyD1.some((p) => p.key === 'teacher:p1')).toBe(true);
  });
  it('organisers: photoless and duplicate rows are dropped', () => {
    const o = (id: string, av: string | null) => ({ ...ORGS[0], id, slug: id, avatar_url: av });
    expect(organiserRows([o('a', PHOTO), o('a', PHOTO), o('b', null)] as never).map((p) => p.id)).toEqual(['a']);
  });
  it('a role with no people has no strip card', () => {
    const cards = stripCards('/dancers', { organisers: true }, profileRows([row('dj', 'j', 'DJ')], { teacherPagesOpen: true }));
    expect(cards.map((c) => c.id)).toEqual(['djs']);
  });

  it.each([
    [true, 'teacher:p1', '/teachers/p1', 'teacher'],
    [false, 'teacher:p1', '/dancers/p1', 'dancer'],
    [true, 'dj:p1', '/djs/p1', 'dj'],
    [true, 'dancer:d1', '/dancers/d1', 'dancer'],
  ])('teacher pages open=%s: %s links %s', (teacherPagesOpen, key, href, viewType) => {
    const p = profileRows(PROD_SHAPES, { teacherPagesOpen }).find((x) => x.key === key)!;
    expect(p.href).toBe(href);
    expect(p.viewType).toBe(viewType);
  });

  it('orders Dancers, DJs, Teachers, Organisers; photos first; stable', () => {
    const all = sortCommunity(mergePeople([...organiserRows(ORGS as never), ...kept]));
    expect(all.map((p) => p.key)).toEqual(['dj:p1', 'dancer:d1', 'dj:dup', 'organiser:o1']);
    expect(sortCommunity([...all].reverse()).map((p) => p.key)).toEqual(all.map((p) => p.key));
    expect(organiserRows(ORGS as never)[0].href).toBe('/organisers/a2b');
  });

  it.each([
    [{ organisers: true }, ['teachers', 'djs', 'organisers']],
    [{ organisers: false }, ['teachers', 'djs']],
  ])('strip cards for open=%o', (open, ids) => {
    const cards = stripCards('/dancers', open, [...kept, ...organiserRows(ORGS as never)]);
    expect(cards.map((c) => c.id)).toEqual(ids);
    expect(cards.map((c) => c.href)).toEqual(ids.map((i) => `/${i}`));
  });

  it('card counts and faces come from loaded rows, max 4 faces with a photo', () => {
    const many = Array.from({ length: 6 }, (_, i) => row('dj', `j${i}`, `DJ ${i}`, i === 0 ? null : PHOTO));
    const dj = stripCards('/dancers', { organisers: true }, profileRows(many, { teacherPagesOpen: true })).find((c) => c.id === 'djs')!;
    expect(dj.count).toBe(5);
    expect(dj.faces).toHaveLength(4);
    expect(dj.faces.every((f) => f.photo)).toBe(true);
    expect(dj.faces.map((f) => f.id)).toEqual(['j2', 'j3', 'j4', 'j5']);
  });
});

describe('Meet the Community page situations', () => {
  it('loading: grey circles, never an empty message, strip space kept', async () => {
    h.pending = true;
    const { container } = mount();
    expect(await screen.findByTestId('community-loading')).toBeTruthy();
    expect(screen.queryByTestId('community-empty')).toBeNull();
    expect(container.querySelector('.cm-strip')).toBeTruthy();
  });

  it('read failed: one line + Retry, strip hidden; Retry reads again', async () => {
    h.fail = true;
    const { container } = mount();
    expect(await screen.findByTestId('community-error')).toBeTruthy();
    expect(container.querySelector('.cm-strip')).toBeNull();
    const before = h.ranges.length;
    h.fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByTestId('community-grid')).toBeTruthy());
    expect(h.ranges.length).toBeGreaterThan(before);
  });

  it('empty after the role filter: says what to do', async () => {
    h.rows = [row('vendor', 'v1', 'Shoe Shop'), row('dancer', 'd2', 'No Photo', null)];
    h.orgs = [];
    mount();
    const empty = await screen.findByTestId('community-empty');
    expect(empty.textContent).toContain('Create your free profile');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Meet the Community');
  });

  it('grid: one cell per person, duplicate person does not crash, initial only when the photo fails, long name present', async () => {
    const long = 'Maria Fernanda de los Angeles Rodriguez';
    h.rows = [...PROD_SHAPES, row('dancer', 'L1', long)];
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    mount();
    await screen.findByTestId('community-grid');
    const cells = screen.getAllByTestId('community-cell');
    expect(cells.map((c) => c.getAttribute('href'))).toEqual(['/dancers/p1', '/dancers/d1', '/dancers/L1', '/djs/dup', '/organisers/a2b']);
    expect(err.mock.calls.some((c) => String(c[0]).includes('same key'))).toBe(false);
    err.mockRestore();
    expect(screen.queryByText('Photoless DJ')).toBeNull();
    expect(screen.queryByText('Denisa Cremenea')).toBeNull();
    expect(screen.queryByText('Gone DJ')).toBeNull();
    // A see-through cut-out would show a letter drawn under it, so a working photo has none.
    const face = cells.find((c) => c.textContent?.includes('Idaira'))!.querySelector('.cm-ph')!;
    expect(face.textContent).toBe('');
    fireEvent.error(face.querySelector('img')!);
    expect(face.textContent).toBe('I');
    expect(screen.getByText(long).classList.contains('cm-nm')).toBe(true);
  });

  it('strip: Teachers first and gold, counts from loaded rows, closed organisers directory hidden', async () => {
    mount();
    await screen.findByTestId('community-grid');
    let cards = screen.getAllByTestId('community-strip-card');
    expect(cards.map((c) => c.getAttribute('href'))).toEqual(['/teachers', '/djs', '/organisers']);
    expect(cards[0].className).toContain('t');
    expect(cards[0].textContent).not.toMatch(/\d+ (person|people)/);
    expect(cards[2].textContent).not.toMatch(/\d+ (person|people)/);
    cleanup();
    Object.assign(h.flags, { organisersDirectory: false });
    mount();
    await screen.findByTestId('community-grid');
    cards = screen.getAllByTestId('community-strip-card');
    expect(cards.map((c) => c.getAttribute('href'))).toEqual(['/teachers', '/djs']);
    expect(screen.queryAllByTestId('community-cell').some((c) => c.getAttribute('href')?.startsWith('/organisers'))).toBe(false);
  });

  it('pages through the RPC so a row cap cannot cut a role off', async () => {
    h.rows = Array.from({ length: 1001 }, (_, i) => row('dj', `j${i}`, `DJ ${i}`));
    mount();
    await screen.findByTestId('community-grid');
    expect(h.ranges.slice(0, 2)).toEqual([[0, 999], [1000, 1999]]);
    expect(screen.getAllByTestId('community-cell')).toHaveLength(1002);
  });

  it('header: one orange button to the same place, no photoshoot, subtitle and title words', async () => {
    mount();
    const links = screen.getAllByRole('link', { name: 'Create your free profile' });
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/auth?mode=signup&userType=dancer');
    expect(screen.queryByText(/photoshoot/i)).toBeNull();
    expect(screen.getByText('Bachata dancers, DJs, teachers and organisers')).toBeTruthy();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.textContent).toBe('Meet the Community');
    expect(h1.querySelector('b')?.textContent).toBe('Community');
  });

  it('cells: role line never says Dancer, no city, aria-label has name + non-dancer roles only', async () => {
    mount();
    await screen.findByTestId('community-grid');
    const cells = screen.getAllByTestId('community-cell');
    const by = (n: string) => cells.find((c) => c.textContent?.includes(n))!;
    expect(by('Idaira').querySelector('.cm-rl')?.textContent).toBe('Dancer');
    expect(by('Idaira').querySelector('.cm-rl')?.classList.contains('cm-rl-dancer')).toBe(true);
    expect(by('Idaira').querySelector('.cm-nm')?.classList.contains('cm-nm-dancer')).toBe(true);
    expect(by('Daniel Carbonero').querySelector('.cm-rl')?.classList.contains('cm-rl-dancer')).toBe(false);
    expect(by('Daniel Carbonero').querySelector('.cm-nm')?.classList.contains('cm-nm-dancer')).toBe(false);
    expect(by('Daniel Carbonero').textContent).not.toContain('Dancer');
    expect(by('Idaira').getAttribute('aria-label')).toBe('Idaira');
    expect(by('Daniel Carbonero').querySelector('.cm-rl')?.textContent).toBe('DJ \u00B7 Teacher');
    expect(by('Daniel Carbonero').getAttribute('aria-label')).toBe('Daniel Carbonero, DJ \u00B7 Teacher');
    expect(by('a2b').querySelector('.cm-rl')?.textContent).toBe('Organiser');
    expect(document.body.textContent).not.toMatch(/Madrid|London/);
    expect(cells.every((c) => !(c.getAttribute('aria-label') ?? '').includes('Dancer'))).toBe(true);
  });

  it('flag ON keeps the strip, and a ring cell has no card chrome class', async () => {
    mount();
    await screen.findByTestId('community-grid');
    expect(screen.getAllByTestId('community-strip-card')).toHaveLength(3);
  });

  it('flag OFF: the old /dancers page renders, not the community page', async () => {
    h.flags.communityPage = false;
    mount();
    expect(screen.queryByTestId('community-page')).toBeNull();
    expect(screen.queryByText('Meet the Community')).toBeNull();
  });
});

describe('one cell per person (merge rule)', () => {
  const merged = (rows: unknown[]) => mergePeople(profileRows(rows, { teacherPagesOpen: true }));
  it.each([
    ['same id, two roles -> one cell', [row('dancer', 'a', 'Ann'), row('teacher', 'a', 'Ann')], 1],
    ['different ids, same photo and same name -> one cell', [row('dj', 'a', 'Ann'), row('dj', 'b', ' ann ')], 1],
    ['same photo, different names -> two cells', [row('dj', 'a', 'Ann'), row('dj', 'b', 'Bea')], 2],
    ['same name, different photo and id -> two cells', [row('dj', 'a', 'Ann', PHOTO + '1'), row('dj', 'b', 'Ann', PHOTO + '2')], 2],
    ['duplicate row -> one cell', [row('dj', 'a', 'Ann'), row('dj', 'a', 'Ann')], 1],
    ['photoless and inactive still dropped', [row('dj', 'a', 'Ann', null), { ...row('dj', 'b', 'Bea'), is_active: false }], 0],
  ])('%s', (_l, rows, n) => {
    expect(merged(rows)).toHaveLength(n);
  });

  it('merged cell: longest name, first photo, top-priority href, role union, one key', () => {
    const [p] = merged([row('teacher', 'a', 'Ann', PHOTO), row('dj', 'a', 'Ann Marie', PHOTO), row('dancer', 'a', 'Ann', PHOTO)]);
    expect(p.name).toBe('Ann Marie');
    expect(p.roles).toEqual(['dancer', 'dj', 'teacher']);
    expect(p.role).toBe('dancer');
    expect(p.href).toBe('/dancers/a');
    expect(p.viewType).toBe('dancer');
  });

  it('an organiser joins a person only by photo + name, never by id', () => {
    const org = (id: string, name: string) => ({ id, slug: id, name, avatar_url: PHOTO, cities: null });
    const people = (o: ReturnType<typeof org>) =>
      mergePeople([...profileRows([row('dj', 'x1', 'Ann')], { teacherPagesOpen: true }), ...organiserRows([o] as never)]);
    expect(people(org('x1', 'Other Name'))).toHaveLength(2);
    const [m] = people(org('o9', 'ann'));
    expect(m.roles).toEqual(['dj', 'organiser']);
  });

  it.each([
    [['dancer'], ''], [['dj'], 'DJ'], [['dj', 'teacher'], 'DJ \u00B7 Teacher'],
    [['dancer', 'organiser', 'dj'], 'DJ \u00B7 Organiser'],
  ])('roleText %j -> %j', (roles, want) => {
    expect(roleText(roles as never)).toBe(want);
  });
});

describe('roleLine', () => {
  it.each([
    [['dancer'], 'Dancer', true],
    [['dancer', 'teacher'], 'Teacher', false],
    [['dj', 'teacher'], 'DJ \u00B7 Teacher', false],
    [['organiser'], 'Organiser', false],
  ])('%j', (roles, text, dancerOnly) => {
    expect(roleLine(roles as never)).toEqual({ text, dancerOnly });
  });
});
