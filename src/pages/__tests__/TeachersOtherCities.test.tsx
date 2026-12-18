// @vitest-environment jsdom
/** Teacher onboarding S1b: "Other cities" under London's teachers list (switch off by default). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { renderToStaticMarkup } from 'react-dom/server';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';

const h = vi.hoisted(() => ({
  calls: [] as string[],
  failOther: false,
  hold: null as Promise<void> | null,
  unknown: false,
  other: [] as Record<string, unknown>[],
}));

vi.mock('@/lib/seo', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/seo')>()), useSeo: vi.fn() }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: vi.fn() }));
vi.mock('@/lib/profileViewEmit', () => ({ emitProfileView: vi.fn() }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

const person = (id: string, first: string, city: string, style = 'Sensual') => ({
  entity_id: id, first_name: first, surname: 'X', hide_surname: false, photo_url: null, city, nationality: null,
  nationality_code: null, years_teaching: 3, teaching_styles: [style], offers_group: true, offers_private: false,
  languages: [], instagram: null, website: null,
});
const LONDON = [person('l1', 'Ana', 'London'), person('l2', 'Bea', 'London', 'Dominican')];

vi.mock('@/integrations/supabase/client', () => {
  const rows = [{ slug: 'london-gb', name: 'London' }, { slug: 'paris-fr', name: 'Paris' }];
  const builder = (filters: [string, unknown][] = []) => {
    const b: Record<string, unknown> = {
      select: () => b, order: () => b, limit: () => b,
      eq: (k: string, v: unknown) => { filters.push([k, v]); return b; },
      then: (resolve: (v: unknown) => unknown) => {
        const isActive = filters.some(([k]) => k === 'is_active');
        const data = isActive ? rows : h.unknown ? [] : [{ slug: 'madrid-es', name: 'Madrid' }];
        return Promise.resolve({ data, error: null }).then(resolve);
      },
    };
    return b;
  };
  return {
    supabase: {
      from: () => builder(),
      rpc: async (name: string) => {
        h.calls.push(name);
        if (name === 'get_public_teachers_list_v1') return { data: LONDON, error: null };
        if (name === 'get_public_teachers_other_cities_v1') {
          if (h.hold) await h.hold;
          return h.failOther ? { data: null, error: { message: 'down' } } : { data: h.other, error: null };
        }
        return { data: null, error: null };
      },
    },
  };
});

import Teachers from '@/pages/Teachers';
import ServerPeopleList from '../../../app/components/ServerPeopleList';
import { loadOtherCityTeacherRows } from '../../../app/lib/peopleListRows.trade';
import { flags as liveFlags } from '@/lib/featureFlags';

// flags is `as const`; tests flip the one flag on the same object and restore it after each test.
const flags: { -readonly [K in keyof typeof liveFlags]: (typeof liveFlags)[K] } = liveFlags;
const otherWas = flags.teacherOtherCities;

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path="/city/:slug/teachers" element={<Teachers />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const names = () => screen.queryAllByTestId('teacher-card').map((c) => c.querySelector('h3')?.textContent);
const otherCalls = () => h.calls.filter((c) => c === 'get_public_teachers_other_cities_v1').length;

beforeEach(() => {
  installJsdomPolyfills();
  h.calls.length = 0;
  h.failOther = false;
  h.hold = null;
  h.unknown = false;
  h.other = [person('m1', 'Carlos', 'Madrid'), person('p1', 'Dana', 'Paris', 'Dominican')];
  flags.teacherOtherCities = true;
});
afterEach(() => { cleanup(); flags.teacherOtherCities = otherWas; });

describe('Teachers, Other cities order', () => {
  const withSlug = (p: ReturnType<typeof person>, slug: string) => ({ ...p, city_slug: slug });
  it('off-city URL: that city\'s teachers first, the rest keep order', async () => {
    h.other = [
      withSlug(person('p1', 'Dana', 'Paris'), 'paris-fr'),
      withSlug(person('m1', 'Carlos', 'Madrid'), 'madrid-es'),
      withSlug(person('p2', 'Eli', 'Paris'), 'paris-fr'),
      withSlug(person('m2', 'Fay', 'Madrid'), 'madrid-es'),
    ];
    renderAt('/city/madrid-es/teachers');
    await waitFor(() => expect(names()).toEqual(['Ana X', 'Bea X', 'Carlos X', 'Fay X', 'Dana X', 'Eli X']));
  });

  it('no slug match: order unchanged', async () => {
    h.other = [withSlug(person('p1', 'Dana', 'Paris'), 'paris-fr'), withSlug(person('l9', 'Gus', 'Leeds'), 'leeds-gb')];
    renderAt('/city/madrid-es/teachers');
    await waitFor(() => expect(names()).toEqual(['Ana X', 'Bea X', 'Dana X', 'Gus X']));
  });
});

describe('Teachers, Other cities', () => {
  it('switch off: no call to the new RPC, London only', async () => {
    flags.teacherOtherCities = false;
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(names()).toEqual(['Ana X', 'Bea X']));
    expect(otherCalls()).toBe(0);
    expect(screen.queryByTestId('teachers-other-cities')).toBeNull();
    expect(screen.queryByTestId('teachers-london-heading')).toBeNull();
  });

  it('on: London first, then Other cities in RPC order, with the city on each card', async () => {
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(names()).toEqual(['Ana X', 'Bea X', 'Carlos X', 'Dana X']));
    expect(screen.getByTestId('teachers-london-heading').textContent).toBe('London');
    expect(screen.getByTestId('teachers-other-heading').textContent).toBe('Other cities');
    const cards = screen.getAllByTestId('teacher-card');
    expect(cards[2].textContent).toContain('Madrid');
    expect(cards[3].textContent).toContain('Paris');
  });

  it('on, no other-city rows: no section and no London heading', async () => {
    h.other = [];
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(names()).toHaveLength(2));
    await waitFor(() => expect(otherCalls()).toBe(1));
    expect(screen.queryByTestId('teachers-other-cities')).toBeNull();
    expect(screen.queryByTestId('teachers-london-heading')).toBeNull();
  });

  it('name search filters both lists', async () => {
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(screen.getByRole('button', { name: /Name/ }));
    fireEvent.change(screen.getByPlaceholderText('Search by name...'), { target: { value: 'dana' } });
    await waitFor(() => expect(names()).toEqual(['Dana X']));
  });

  it('London has no match but Other cities does: soft note, matches below', async () => {
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(screen.getByRole('button', { name: /Name/ }));
    fireEvent.change(screen.getByPlaceholderText('Search by name...'), { target: { value: 'carl' } });
    const note = await screen.findByTestId('teachers-london-nomatch');
    expect(note.textContent).toBe('No teachers match "carl" in London.');
    expect(note.className).toContain('bg-primary/10');
    const heads = screen.getAllByRole('heading', { level: 3 }).map((e) => e.textContent);
    expect(heads.indexOf('London')).toBeGreaterThanOrEqual(0);
    expect(heads.indexOf('London')).toBeLessThan(heads.indexOf('Other cities'));
    expect(screen.getByTestId('teachers-london-heading').compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(note.compareDocumentPosition(screen.getByTestId('teachers-other-heading')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(names()).toEqual(['Carlos X']);
  });

  it('both empty: today\'s message with Clear filters', async () => {
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(screen.getByRole('button', { name: /Name/ }));
    fireEvent.change(screen.getByPlaceholderText('Search by name...'), { target: { value: 'zzz' } });
    expect(await screen.findByText('No teachers match your filters.')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Clear filters' }).length).toBeGreaterThan(0);
  });

  it('other-cities read fails: London stays, retry refetches only that read', async () => {
    h.failOther = true;
    renderAt('/city/london-gb/teachers');
    const box = await screen.findByTestId('teachers-other-error');
    expect(box.textContent).toContain('Could not load teachers in other cities.');
    expect(box.className).toContain('bg-destructive/10');
    const btn = screen.getByRole('button', { name: 'Try again' });
    expect(box.contains(btn)).toBe(true);
    expect(btn.className).toContain('underline');
    expect(btn.className).not.toContain('inline-flex');
    expect(screen.getByTestId('teachers-london-heading').textContent).toBe('London');
    expect(names()).toEqual(['Ana X', 'Bea X']);
    expect(screen.queryByTestId('teachers-load-error')).toBeNull();
    const londonCalls = h.calls.filter((c) => c === 'get_public_teachers_list_v1').length;
    h.failOther = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(names()).toHaveLength(4));
    expect(h.calls.filter((c) => c === 'get_public_teachers_list_v1').length).toBe(londonCalls);
    expect(otherCalls()).toBe(2);
  });

  it('off-city URL, on: one line, Tell us kept, all other-city teachers listed', async () => {
    renderAt('/city/madrid-es/teachers');
    const note = await screen.findByTestId('teachers-city-note');
    expect(note.textContent).toContain("Madrid is not switched on yet. Teachers there are listed below London's.");
    expect(note.textContent).not.toContain('Showing teachers in London instead.');
    expect(screen.getByRole('button', { name: 'Tell us' })).toBeTruthy();
    await waitFor(() => expect(names()).toHaveLength(4));
  });

  it('off-city URL, off: the old note stays and nothing new is called', async () => {
    flags.teacherOtherCities = false;
    renderAt('/city/madrid-es/teachers');
    const note = await screen.findByTestId('teachers-city-note');
    expect(note.textContent).toContain('No teachers listed in Madrid yet. Know one?');
    await waitFor(() => expect(names()).toHaveLength(2));
    expect(otherCalls()).toBe(0);
  });

  it('a non-London active city never reads other cities', async () => {
    renderAt('/city/paris-fr/teachers');
    await waitFor(() => expect(names()).toEqual(['Ana X', 'Bea X']));
    expect(otherCalls()).toBe(0);
    expect(screen.queryByTestId('teachers-other-cities')).toBeNull();
    expect(screen.queryByTestId('teachers-london-heading')).toBeNull();
  });

  it('unknown slug, on: the old note (never "listed below"), Other cities still under London', async () => {
    h.unknown = true;
    renderAt('/city/nowhere-xx/teachers');
    const note = await screen.findByTestId('teachers-city-note');
    expect(note.textContent).not.toContain('listed below');
    expect(note.textContent).not.toContain('not switched on');
    await waitFor(() => expect(names()).toHaveLength(4));
  });

  it('read pending: London heading is there from the start (no pop-in), no section yet', async () => {
    let release = () => {};
    h.hold = new Promise<void>((r) => { release = r; });
    renderAt('/city/london-gb/teachers');
    await waitFor(() => expect(names()).toEqual(['Ana X', 'Bea X']));
    expect(screen.getByTestId('teachers-london-heading').textContent).toBe('London');
    expect(screen.queryByTestId('teachers-other-cities')).toBeNull();
    release();
    await waitFor(() => expect(names()).toHaveLength(4));
    expect(screen.getAllByTestId('teachers-london-heading')).toHaveLength(1);
  });
});

describe('server list', () => {
  it('second group headed Other cities; second-call failure returns no extra rows', async () => {
    const rows = await loadOtherCityTeacherRows();
    expect(rows).toEqual([{ name: 'Carlos X', href: '/teachers/m1' }, { name: 'Dana X', href: '/teachers/p1' }]);
    const html = renderToStaticMarkup(
      <ServerPeopleList heading="Bachata teachers in London" rows={[{ name: 'Ana X', href: '/teachers/l1' }]} otherHeading="Other cities" otherRows={rows} />,
    );
    expect(html.indexOf('Bachata teachers in London')).toBeLessThan(html.indexOf('Other cities'));
    expect(html).toContain('/teachers/p1');
    h.failOther = true;
    expect(await loadOtherCityTeacherRows()).toEqual([]);
  });

  it('switch off: no call, no group', async () => {
    flags.teacherOtherCities = false;
    expect(await loadOtherCityTeacherRows()).toEqual([]);
    expect(otherCalls()).toBe(0);
    const html = renderToStaticMarkup(<ServerPeopleList heading="H" rows={[]} otherHeading="Other cities" otherRows={[]} />);
    expect(html).not.toContain('Other cities');
  });
});
