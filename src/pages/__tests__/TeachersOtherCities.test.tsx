// @vitest-environment jsdom
/** The public Teachers list on real-data shapes: Other cities, styles, order, search, Back. */
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { useEffect, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { renderToStaticMarkup } from 'react-dom/server';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';

const h = vi.hoisted(() => ({
  calls: [] as string[],
  failOther: false,
  unknown: false,
  failName: false,
  signedIn: false,
  styles: 'ok' as 'ok' | 'fail' | 'slow',
  failCities: false,
  trd: [] as { person_id: string; teaching_styles: string[] | null }[],
  other: [] as Record<string, unknown>[],
  views: [] as unknown[],
}));

vi.mock('@/modules/areas/shared/leaveGuard', async (orig) => ({ ...((await orig()) as object), useLeaveGuard: () => {} }));
vi.mock('@/lib/seo', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/seo')>()), useSeo: vi.fn() }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.signedIn ? { id: 'u' } : null, isLoading: false }) }));
vi.mock('@/lib/profileViewEmit', () => ({ emitProfileView: (v: unknown) => h.views.push(v) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

const person = (id: string, first: string, city: string, extra: Record<string, unknown> = {}) => ({
  entity_id: id, first_name: first, surname: 'X', hide_surname: false, photo_url: null, city,
  languages: [], instagram: null, website: null, teaching_styles: [], ...extra,
});
const LONDON = [
  person('l1', 'Ana', 'London'),
  person('l2', 'Bea', 'London', { instagram: '@bea' }),
  person('l3', 'In\u00e9s', 'London'),
  person('l4', 'Cy', 'London', { hide_surname: true }),
];

vi.mock('@/integrations/supabase/client', () => {
  const cities = [{ slug: 'london-gb', name: 'London' }, { slug: 'paris-fr', name: 'Paris' }];
  const builder = (table: string) => {
    const filters: [string, unknown][] = [];
    const b: Record<string, unknown> = {
      select: () => b, order: () => b, limit: () => b,
      in: () => b,
      eq: (k: string, v: unknown) => { filters.push([k, v]); return b; },
      then: (resolve: (v: unknown) => unknown) => {
        if (table === 'teacher_role_details') {
          if (h.styles === 'slow') return new Promise(() => {});
          return Promise.resolve(h.styles === 'fail' ? { data: null, error: { message: 'down' } } : { data: h.trd, error: null }).then(resolve);
        }
        const isActive = filters.some(([k]) => k === 'is_active');
        if (isActive && h.failCities) return Promise.resolve({ data: null, error: { message: 'down' } }).then(resolve);
        const data = isActive ? cities : h.unknown ? [] : [{ slug: 'madrid-es', name: 'Madrid' }];
        return Promise.resolve(!isActive && h.failName ? { data: null, error: { message: 'down' } } : { data, error: null }).then(resolve);
      },
    };
    return b;
  };
  return {
    supabase: {
      from: (table: string) => builder(table),
      rpc: async (name: string) => {
        h.calls.push(name);
        const role = { role: 'teacher', person_id: 'l2', details: { years_teaching: 6, teaching_styles: [] } };
        if (name === 'my_role_details_v1') return { data: role, error: null };
        if (name === 'my_dancer_edit_v1') return { data: { profile_id: 'l2', first_name: 'Ana', avatar_url: null, based_city_id: null, favorite_styles: [] }, error: null };
        if (name === 'my_roles_v1') return { data: [{ role: 'teacher', active: true, complete: false }], error: null };
        if (name === 'save_my_role_v1') return { data: { ...role, changed: true, changed_keys: ['teaching_styles'] }, error: null };
        if (name === 'get_public_teachers_list_v1') return { data: LONDON, error: null };
        if (name === 'get_public_teachers_other_cities_v1') {
          return h.failOther ? { data: null, error: { message: 'down' } } : { data: h.other, error: null };
        }
        return { data: null, error: null };
      },
    },
  };
});

vi.mock('@/components/account/profiles/ProfileSwitcher', () => ({ default: () => null }));
vi.mock('@/modules/dancer-app/shell/DancerBell', () => ({ default: () => null }));

import Teachers from '@/pages/Teachers';
import { flags } from '@/lib/featureFlags';
import TeacherProfilePage from '@/modules/areas/teacher/TeacherProfilePage';
import { readFileSync } from 'node:fs';
import ServerPeopleList from '../../../app/components/ServerPeopleList';
import { loadOtherCityTeacherRows } from '../../../app/lib/peopleListRows.trade';
import { loadTeachers, orderTeachers, STYLES_WAIT_MS } from '@/modules/teachers-directory/teachersList';

let visits = 0;
const nav: { go?: ReturnType<typeof useNavigate> } = {};
function Nav() {
  const navigate = useNavigate();
  useEffect(() => { nav.go = navigate; });
  return null;
}

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
function renderAt(path: string, qc = newClient()) {
  return render(
    <QueryClientProvider client={qc}>
      {/* A new history key per visit, as the browser gives: the screen's Back memory is keyed on it. */}
      <MemoryRouter initialEntries={[{ pathname: path, key: `visit${++visits}` }]}>
        <Nav />
        <Routes>
          <Route path="/city/:slug/teachers" element={<Teachers />} />
          <Route path="/teachers/:id" element={<p>teacher page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const faces = (sel: string) => [...document.querySelectorAll(sel)].map((c) => c.querySelector('.cm-nm')!.textContent!);
const london = () => faces('.cm-grid a.cm-card:not(.s1-you)');
const other = () => faces('.tc-strip a.cm-card');
const sorted = (a: string[]) => [...a].sort();
const ALL = sorted(['Ana X', 'Bea X', 'In\u00e9s X', 'Cy']);
const search = (value: string) => {
  if (!screen.queryByRole('textbox')) fireEvent.click(screen.getByRole('button', { name: /^Search by name/ }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Search by name' }), { target: { value } });
};
const pickStyle = async (name: string) => {
  fireEvent.click(document.querySelector('.tc-style')!);
  fireEvent.click(await screen.findByRole('button', { name }));
};

beforeEach(() => {
  installJsdomPolyfills();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  Element.prototype.scrollIntoView = vi.fn();
  h.calls.length = 0;
  h.views.length = 0;
  h.failOther = false;
  h.unknown = false;
  h.failName = false;
  h.signedIn = false;
  h.styles = 'ok';
  h.failCities = false;
  h.trd = [
    { person_id: 'l3', teaching_styles: ['Sensual', 'Cha cha cha'] },
    { person_id: 'l4', teaching_styles: ['Bachata'] },
    { person_id: 'l1', teaching_styles: null },
  ];
  h.other = [
    person('p1', 'Dana', 'Paris', { city_slug: 'paris-fr' }),
    person('m1', 'Carlos', 'Madrid', { city_slug: 'madrid-es' }),
  ];
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('styles', () => {
  it('old spellings are cleaned, off-list names are listed and filter', async () => {
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(london()).toHaveLength(4));
    fireEvent.click(document.querySelector('.tc-style')!);
    const options = [...(await screen.findByRole('dialog')).querySelectorAll('.tc-two button')].map((b) => b.textContent);
    expect(options).toEqual(['All styles', 'Bachata sensual', 'Bachata', 'Cha cha cha']);
    fireEvent.click(screen.getByRole('button', { name: 'Cha cha cha' }));
    expect(london()).toEqual(['In\u00e9s X']);
    // As drawn: Other cities carry no styles, so a pick hides them.
    expect(other()).toEqual([]);
  });

  it('a failed styles read still shows the list, with no Dance style button and no error', async () => {
    h.styles = 'fail';
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(sorted(london())).toEqual(ALL));
    expect(document.querySelector('.tc-style')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a slow styles read is waited for about 2 seconds, then the list shows without them', async () => {
    h.styles = 'slow';
    vi.useFakeTimers();
    const done = vi.fn();
    void loadTeachers('london-gb').then(done);
    await vi.advanceTimersByTimeAsync(STYLES_WAIT_MS - 1);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(done.mock.calls[0][0].teachers).toHaveLength(4);
    expect(done.mock.calls[0][0].stylesMissing).toBe(true);
  });

  it('order: styles, then links or languages, then the rest; stable in a day, new the next', () => {
    const list = Array.from({ length: 30 }, (_, i) => ({ key: `t${i}`, styles: i % 3 === 0 ? ['Salsa'] : [], extra: i % 3 === 1 }));
    const keys = (day: string) => orderTeachers(list, day).map((t) => t.key);
    expect(keys('2026-12-24')).toEqual(keys('2026-12-24'));
    expect(keys('2026-12-25')).not.toEqual(keys('2026-12-24'));
    const groups = orderTeachers(list, '2026-12-24').map((t) => (t.styles.length ? 0 : t.extra ? 1 : 2));
    expect(groups).toEqual([...groups].sort());
  });
});

describe('a display name that differs from first name + surname', () => {
  it('is the name on the face', async () => {
    h.other = [person('p1', 'Dana', 'Paris', { city_slug: 'paris-fr', display_name: 'La Reina' })];
    renderAt('/city/madrid-es/teachers');
    await waitFor(() => expect(other()).toEqual(['La Reina']));
  });
});

describe('search', () => {
  it('ignores capitals and accents, and searches this city and Other cities', async () => {
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(london()).toHaveLength(4));
    search('INES');
    expect(london()).toEqual(['In\u00e9s X']);
    search('carl');
    expect(london()).toEqual([]);
    expect(other()).toEqual(['Carlos X']);
    expect(screen.getByText(/No London teacher called/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show all teachers' }));
    expect(london()).toHaveLength(4);
  });
});

describe('faces, Back and who sees what', () => {
  it('every face links to the teacher page and a tap counts as a profile view', async () => {
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(london()).toHaveLength(4));
    const links = [...document.querySelectorAll('a.cm-card:not(.s1-you)')].map((a) => a.getAttribute('href'));
    expect(sorted(links as string[])).toEqual(['/teachers/l1', '/teachers/l2', '/teachers/l3', '/teachers/l4', '/teachers/m1', '/teachers/p1']);
    const jsonLd = JSON.parse(document.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(jsonLd.itemListElement.map((i: { url: string }) => new URL(i.url).pathname)).toEqual(links);
    fireEvent.click(document.querySelector('.cm-grid a[href="/teachers/l2"]')!);
    expect(h.views).toEqual([{ personId: 'l2', profileType: 'teacher', context: 'listing:teachers' }]);
  });

  it('Back restores the style, the search and the place', async () => {
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(london()).toHaveLength(4));
    await pickStyle('Bachata');
    search('cy');
    Object.defineProperty(window, 'scrollY', { value: 320, configurable: true });
    fireEvent.click(document.querySelector('.cm-grid a[href="/teachers/l4"]')!);
    expect(await screen.findByText('teacher page')).toBeTruthy();
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    await act(async () => { nav.go!(-1); });
    await waitFor(() => expect(london()).toEqual(['Cy']));
    expect(document.querySelector('.tc-style')!.textContent).toContain('Bachata');
    expect(document.querySelector('.sb-typed')!.textContent).toContain('cy');
    await waitFor(() => expect(window.scrollTo).toHaveBeenCalledWith(0, 320));
  });

  it.each([[false, 1], [true, 0]])('signed in %s: "You?" shown %i time(s)', async (signedIn, count) => {
    h.signedIn = signedIn;
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(london()).toHaveLength(4));
    expect(document.querySelectorAll('.s1-you')).toHaveLength(count);
    expect(screen.getByRole('button', { name: /Add your styles/ })).toBeTruthy();
  });
});

describe('Other cities and cities that are not on', () => {
  it('switched-off city with teachers: the note, London, and that city first', async () => {
    renderAt('/city/madrid-es/teachers');
    expect(await screen.findByText("Madrid is not switched on yet. Teachers there are listed below London's.")).toBeTruthy();
    expect(screen.queryByText('Showing teachers in London instead.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Tell us' })).toBeTruthy();
    expect(sorted(london())).toEqual(ALL);
    expect(other()).toEqual(['Carlos X', 'Dana X']);
  });

  it('unknown city: a note and London, never blank', async () => {
    h.unknown = true;
    renderAt('/city/nowhere/teachers');
    expect(await screen.findByText('No teachers listed in that city yet. Know one?')).toBeTruthy();
    expect(sorted(london())).toEqual(ALL);
    expect(document.body.textContent).not.toContain('not switched on');
  });

  it('a failed city-name read offers Try again, not a wrong note', async () => {
    h.failName = true;
    renderAt('/city/madrid-es/teachers');
    expect((await screen.findByRole('alert')).textContent).toContain('We could not load the teachers.');
    expect(document.body.textContent).not.toContain('that city');
    h.failName = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/Madrid is not switched on yet/)).toBeTruthy();
  });

  it('a failed Other cities read leaves London and retries only itself', async () => {
    h.failOther = true;
    renderAt('/city/london-gb/teachers');
    expect(await screen.findByText('Could not load teachers in other cities.')).toBeTruthy();
    expect(sorted(london())).toEqual(ALL);
    const listCalls = () => h.calls.filter((c) => c === 'get_public_teachers_list_v1').length;
    const before = listCalls();
    h.failOther = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(other()).toHaveLength(2));
    expect(listCalls()).toBe(before);
  });

  it('a city that is on never reads Other cities', async () => {
    renderAt('/city/paris-fr/teachers');
    await waitFor(() => expect(london()).toHaveLength(4));
    expect(h.calls).not.toContain('get_public_teachers_other_cities_v1');
  });
});

describe('nothing typed or saved is lost', () => {
  it('a failed refetch of a loaded city name keeps the "Tell us" form and its text', async () => {
    const qc = newClient();
    renderAt('/city/madrid-es/teachers', qc);
    fireEvent.click(await screen.findByRole('button', { name: 'Tell us' }));
    const field = screen.getAllByRole('textbox')[0] as HTMLInputElement;
    fireEvent.change(field, { target: { value: 'Carla Ruiz' } });
    h.failName = true;
    const key = ['teachers-directory-city-name', 'madrid-es'];
    await act(async () => {
      await qc.refetchQueries({ queryKey: key });
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(qc.getQueryState(key)!.status).toBe('error');
    expect(screen.queryByText('We could not load the teachers.')).toBeNull();
    expect(field.isConnected).toBe(true);
    expect(field.value).toBe('Carla Ruiz');
  });

  it('a failed cities read still offers London in the city sheet', async () => {
    h.failCities = true;
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(london()).toHaveLength(4));
    fireEvent.click(screen.getByRole('button', { name: /Change city$/ }));
    expect([...document.querySelectorAll('.tc-row')].map((r) => r.textContent)).toEqual([expect.stringContaining('London')]);
  });

  it('a teacher save makes the list read again, so new styles show', async () => {
    h.signedIn = true;
    h.trd = [];
    const qc = newClient();
    const first = renderAt('/city/london-gb/teachers', qc);
    await waitFor(() => expect(london()).toHaveLength(4));
    expect(document.querySelector('.tc-style')).toBeNull();
    first.unmount();
    const edit = render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={['/account/t/details/styles']}><Routes><Route path="/account/t/details/:row?" element={<TeacherProfilePage />} /></Routes></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'Urban' }));
    fireEvent.click(screen.getByTestId('save'));
    await waitFor(() => expect(h.calls).toContain('save_my_role_v1'));
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    edit.unmount();
    h.trd = [{ person_id: 'l2', teaching_styles: ['Urban'] }];
    renderAt('/city/london-gb/teachers', qc);
    await waitFor(() => expect(document.querySelector('.tc-style')).not.toBeNull());
  });

  it.each(['fail', 'slow'] as const)('a list whose styles read was "%s" is read again on the next visit', async (kind) => {
    h.styles = kind;
    const qc = newClient();
    const first = renderAt('/city/london-gb/teachers', qc);
    await waitFor(() => expect(london()).toHaveLength(4), { timeout: STYLES_WAIT_MS + 1000 });
    first.unmount();
    h.styles = 'ok';
    renderAt('/city/london-gb/teachers', qc);
    await waitFor(() => expect(document.querySelector('.tc-style')).not.toBeNull());
  }, 10_000);

  it('the typed-search pill: a 44px clear button and a padded magnifier', async () => {
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = readFileSync('src/modules/teachers-directory/teachers.css', 'utf8');
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(london()).toHaveLength(4));
    search('an');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(getComputedStyle(screen.getByRole('button', { name: 'Clear search' })).width).toBe('44px');
    expect(getComputedStyle(screen.getByRole('button', { name: /now: an$/ })).paddingLeft).toBe('17px');
    sheet.remove();
  });
});

describe('server list', () => {
  it('second group headed Other cities; second-call failure returns no extra rows', async () => {
    const rows = await loadOtherCityTeacherRows();
    expect(rows).toEqual([{ name: 'Dana X', href: '/teachers/p1' }, { name: 'Carlos X', href: '/teachers/m1' }]);
    const html = renderToStaticMarkup(
      <ServerPeopleList heading="Find Teachers in London" rows={[{ name: 'Ana X', href: '/teachers/l1' }]} otherHeading="Other cities" otherRows={rows} />,
    );
    expect(html.indexOf('Find Teachers in London')).toBeLessThan(html.indexOf('Other cities'));
    expect(html).toContain('/teachers/p1');
    h.failOther = true;
    expect(await loadOtherCityTeacherRows()).toEqual([]);
  });
});

describe('links to the teacher way in (flags.teacherWayIn)', () => {
  const set = (on: boolean) => { (flags as unknown as Record<string, boolean>).teacherWayIn = on; };
  afterEach(() => set(false));
  const answerLink = () => screen.getByRole('link', { name: 'Add your styles' }).getAttribute('href');
  it.each([[true, '/teach/questions?add=1'], [false, '/teach']])('signed in, teacher and dancer switch on=%s: "Add your styles" opens %s', async (on, want) => {
    set(true);
    (flags as unknown as Record<string, boolean>).teacherDancer = on;
    onTestFinished(() => { (flags as unknown as Record<string, boolean>).teacherDancer = false; });
    h.signedIn = true;
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(london().length).toBe(4));
    expect(answerLink()).toBe(want);
  });
  it.each([[true], [false]])('on=%s: the You? card, the answer and the foot button', async (on) => {
    set(on);
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(london().length).toBe(4));
    const card = document.querySelector('.s1-you')!.getAttribute('href')!;
    if (on) {
      expect([card, answerLink()]).toEqual(['/teach', '/teach']);
    } else {
      expect(card).toMatch(/^\/auth\?/);
      expect(answerLink()).toMatch(/^\/auth\?/);
    }
  });
  it.each([[true], [false]])('on=%s: a city with nobody offers the link instead of the request form', async (on) => {
    set(on);
    renderAt('/city/madrid-es/teachers');
    if (on) {
      expect((await screen.findByRole('link', { name: 'I\u2019m not listed' })).getAttribute('href')).toBe('/teach');
      expect(screen.queryByRole('button', { name: 'Tell us' })).toBeNull();
    } else {
      expect(await screen.findByRole('button', { name: 'Tell us' })).toBeTruthy();
      expect(screen.queryByRole('link', { name: 'I\u2019m not listed' })).toBeNull();
    }
  });
});
