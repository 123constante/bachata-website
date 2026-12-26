// @vitest-environment jsdom
/** flags.hubDancerFields: styles, the dancer's own languages and top 2 achievements on the person hub. Off = as today. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  flags: { teacherDetail: true, hubDancerFields: false },
  extras: { data: { languages: ['en'] } as unknown, error: null as null | { message: string }, throws: false },
}));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async () => {
    if (h.extras.throws) throw new Error('network');
    return { data: h.extras.data, error: h.extras.error };
  },
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/hooks/useProfileProgramAppearances', () => ({ useProfileProgramAppearances: () => ({ data: undefined }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

import { hubAchievements, hubModel, hubStylesLine } from '../model';
import PersonHub from '../PersonHub';
import type { PersonSnapshot } from '../../reads';

const dancerRow = (o: Record<string, unknown> = {}) => ({
  id: 'p1', first_name: 'Ana', display_name: 'Ana', dance_started_year: 2015,
  favorite_styles: ['Sensual', 'Dominican'], achievements: ['Winner 2024', 'Finalist 2023', 'Third 2022'], ...o,
});
const snap = (roles: PersonSnapshot['roles'] = ['dancer']): PersonSnapshot => ({
  id: 'p1', name: 'Ana Garcia', avatarUrl: null, city: 'London', instagramUrl: null,
  roles, heldRoles: roles, djPhoto: null,
});
const DJ = { dj_name: 'DJ Ana', languages: ['fr'] };

function renderHub(person: PersonSnapshot, row: unknown, dj: unknown = null) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(['dancer-profile', person.id], row);
  if (dj) qc.setQueryData(['dj-profile', person.id], dj);
  return render(<MemoryRouter><QueryClientProvider client={qc}><PersonHub person={person} /></QueryClientProvider></MemoryRouter>);
}
afterEach(() => { cleanup(); h.flags.hubDancerFields = false; h.extras = { data: { languages: ['en'] }, error: null, throws: false }; });

describe('pure helpers', () => {
  it.each([
    [[], null], [undefined, null], [['', '  '], null], [['A'], 'A'], [['A', 'B', 'C', 'D'], 'A, B, C, D'],
    [Array.from({ length: 12 }, (_, i) => `S${i}`), 'S0, S1, S2, S3, +8 more'],
  ])('hubStylesLine %j', (inp, out) => expect(hubStylesLine(inp as string[])).toBe(out));
  it('hubAchievements trims, drops empty, first 2', () => {
    expect(hubAchievements([' a ', '', 'b', 'c'])).toEqual(['a', 'b']);
    expect(hubAchievements(Array.from({ length: 10 }, (_, i) => `x${i}`))).toHaveLength(2);
    expect(hubAchievements(null)).toEqual([]);
  });
});

describe('hubModel', () => {
  const base = { person: snap(['dancer', 'dj']), dancerRow: dancerRow(), dj: DJ, appearances: [], opts: { teacherPagesOpen: true } };
  it('off: DJ languages, no new keys', () => {
    const m = hubModel(base);
    expect(m.facts).toContain('French');
    expect('styles' in m).toBe(false);
    expect('achievements' in m).toBe(false);
  });
  it('on: the dancer\'s own languages win over the DJ record', () => {
    const m = hubModel({ ...base, ownLanguages: ['English'] });
    expect(m.facts).toContain('English');
    expect(m.facts.join()).not.toContain('French');
    expect(m.styles).toBe('Sensual, Dominican');
    expect(m.achievements).toEqual(['Winner 2024', 'Finalist 2023']);
  });
});

describe('PersonHub render', () => {
  it('off: today\'s hub (DJ languages, no styles/achievements, no extras read)', () => {
    renderHub(snap(['dancer', 'dj']), dancerRow(), DJ);
    expect(screen.getByTestId('hub-facts').textContent).toContain('French');
    expect(screen.queryByTestId('hub-styles')).toBeNull();
    expect(screen.queryByTestId('hub-achievements')).toBeNull();
  });
  it('on, full', async () => {
    h.flags.hubDancerFields = true;
    renderHub(snap(), dancerRow());
    await waitFor(() => expect(screen.getByTestId('hub-facts').textContent).toContain('English'));
    expect(screen.getByTestId('hub-styles').textContent).toBe('StylesSensualDominican');
    expect(screen.getByTestId('hub-achievements').textContent).toBe('AchievementsWinner 2024Finalist 2023');
  });
  it('on, no styles / no achievements: rows absent', async () => {
    h.flags.hubDancerFields = true;
    renderHub(snap(), dancerRow({ favorite_styles: [], achievements: null }));
    await waitFor(() => expect(screen.getByTestId('hub-facts').textContent).toContain('English'));
    expect(screen.queryByTestId('hub-styles')).toBeNull();
    expect(screen.queryByTestId('hub-achievements')).toBeNull();
  });
  it('on, 12 styles -> +N more; 10 achievements -> 2', async () => {
    h.flags.hubDancerFields = true;
    renderHub(snap(), dancerRow({ favorite_styles: Array.from({ length: 12 }, (_, i) => `S${i}`), achievements: Array.from({ length: 10 }, (_, i) => `A${i}`) }));
    await waitFor(() => screen.getByTestId('hub-styles'));
    expect(screen.getByTestId('hub-styles').textContent).toContain('+8 more');
    expect(screen.getByTestId('hub-achievements').children).toHaveLength(3);
  });
  it('on, dancer+DJ with different languages: dancer\'s own win', async () => {
    h.flags.hubDancerFields = true;
    renderHub(snap(['dancer', 'dj']), dancerRow(), DJ);
    await waitFor(() => expect(screen.getByTestId('hub-facts').textContent).toContain('English'));
    expect(screen.getByTestId('hub-facts').textContent).not.toContain('French');
  });
  it.each([['rpc error', { data: null, error: { message: 'x' }, throws: false }], ['throws', { data: null, error: null, throws: true }]])(
    'on, extras read fails (%s): hub renders without languages', async (_n, ex) => {
      h.flags.hubDancerFields = true;
      h.extras = ex as typeof h.extras;
      renderHub(snap(), dancerRow());
      await waitFor(() => screen.getByTestId('hub-styles'));
      expect(screen.getByTestId('hub-name').textContent).toBe('Ana Garcia');
      expect(screen.getByTestId('hub-facts').textContent).not.toContain('English');
    });
  it('on, not a dancer: no extras rows, DJ languages as today', () => {
    h.flags.hubDancerFields = true;
    renderHub(snap(['dj']), dancerRow(), DJ);
    expect(screen.queryByTestId('hub-styles')).toBeNull();
    expect(screen.getByTestId('hub-facts').textContent).toContain('French');
  });
  it('on, html-looking achievement shows literally; no contact text', async () => {
    h.flags.hubDancerFields = true;
    h.extras = { data: { languages: ['en'], whatsapp: '+447700900000', email: 'a@b.co', phone: '123' }, error: null, throws: false };
    renderHub(snap(), dancerRow({ achievements: ['<b>x</b>'] }));
    await waitFor(() => screen.getByTestId('hub-achievements'));
    const a = screen.getByTestId('hub-achievements');
    expect(a.textContent).toContain('<b>x</b>');
    expect(a.querySelector('b')).toBeNull();
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/447700900000|a@b\.co|@/);
  });
});
