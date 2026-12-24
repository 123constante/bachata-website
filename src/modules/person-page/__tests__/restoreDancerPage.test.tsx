// @vitest-environment jsdom
// dancer-restore W3: FEATURE Done when 1-5, 8, 10 on prod shapes (no photo/roots/About, hidden WhatsApp, nameless, junk styles).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
const m = vi.hoisted(() => ({ extras: vi.fn(), snap: { snapshot: null as unknown, answered: true }, row: { data: null, error: null } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false }) }));
vi.mock('@/modules/areas/home/rolesApi', () => ({ myRolesQueryKey: () => ['my-roles'], fetchMyRoles: vi.fn() }));
vi.mock('@/modules/dancer-app/api/rpc', () => ({ fetchPublicExtras: m.extras }));
vi.mock('@/modules/person-page/usePersonRoles', () => ({ usePersonSnapshot: () => m.snap }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/person-page/useRoleSwitch', () => ({ useRoleSwitch: () => null }));
vi.mock('@/lib/profileViewEmit', () => ({ emitProfileView: vi.fn() }));
vi.mock('@/lib/seo', async (orig) => ({
  ...(await orig<typeof import('@/lib/seo')>()),
  useEntitySlugOrId: () => ({ id: 'd1', slug: 'example-dancer', isLoading: false, arrivedViaUuid: false }),
  useCanonicalReplaceState: () => {},
}));
vi.mock('@/integrations/supabase/client', () => {
  const c: Record<string, unknown> = { maybeSingle: async () => m.row };
  for (const k of ['from', 'select', 'eq', 'not']) c[k] = () => c;
  return { supabase: c };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const f = await orig<typeof import('@/lib/featureFlags')>();
  return { ...f, flags: { ...f.flags, dancerRestore: true, personTemplate: true, personWorlds: false } };
});
import { flags } from '@/lib/featureFlags';
import type { DancerPublicViewModel } from '@/modules/profile/dancerPublicProfile';
import { DancerCards, cleanHref, styleFamilies } from '../restore/DancerCards';
import { RestoreDancerPage, restoreStatus, type RestoreDancerStatus } from '../restore/RestoreDancerPage';
import DancerProfile from '@/pages/DancerProfile';
const links = { instagram: null, facebook: null, website: null, email: null };
const base = {
  id: 'd1', displayName: null, avatarUrl: null, city: null, nationality: null, nationalityCode: null, yearsDancing: null, dancingStartDate: null,
  favoriteStyles: [], partnerRole: null, lookingForPartner: false, achievements: [], achievementsDated: [], achievementLines: [], favoriteSongs: [],
  partnerSearchRole: null, partnerSearchLevel: [], partnerYearsMin: null, partnerYearsMax: null, partnerPracticeGoals: [], partnerDetailsText: '',
  isVerified: false, goals: [], connectLinks: links,
} as DancerPublicViewModel;
const full: DancerPublicViewModel = {
  ...base, displayName: 'Example D.', city: 'London', nationality: 'ES', nationalityCode: 'ES', yearsDancing: '5', partnerRole: 'Follower',
  favoriteSongs: ['Example song'], favoriteStyles: ['Bachata Sensual', 'Bachata Moderna', 'Salsa On1', 'Zouk'], achievementLines: ['Example award'],
  lookingForPartner: true, partnerSearchRole: 'Leader', partnerSearchLevel: ['Improver'], partnerYearsMin: 1, partnerYearsMax: 3, partnerPracticeGoals: ['Socials'],
  connectLinks: { instagram: 'https://instagram.com/ex', facebook: 'https://facebook.com/ex', website: 'https://example.com/a/long/path', email: 'hidden@example.com' },
};
const extras = { bio: 'I love social dancing.', languages: ['en', 'es'], whatsapp: '+44 7700 900123' };
const wrap = (ui: ReactNode) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={['/dancers/example-dancer']}>{ui}</MemoryRouter>
  </QueryClientProvider>,
);
const page = (status: RestoreDancerStatus, view: DancerPublicViewModel | null, loaderPage: unknown = null, onRetry = () => {}) =>
  wrap(<RestoreDancerPage id="d1" slug="example-dancer" status={status} view={view} loaderPage={loaderPage as never} onRetry={onRetry} />);
const h2s = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent);
beforeEach(() => { m.snap = { snapshot: null, answered: true }; m.extras.mockReset().mockResolvedValue(extras); });
afterEach(cleanup);
describe('pure rules', () => {
  const G = (family: string, names: string[]) => ({ family, names });
  it.each([
    ['all bare', ['Moderna', 'Fusion', 'Dominican bachata', 'Traditional', 'Sensual'], [G('Bachata', ['Moderna', 'Fusion', 'Dominican', 'Traditional', 'Sensual'])]],
    ['mixed', ['Bachata Sensual', 'Moderna', 'Salsa On1', 'Zouk'], [G('Bachata', ['Sensual', 'Moderna']), G('Salsa', ['On1']), G('Other dances', ['Zouk'])]],
    ['all prefixed', ['Bachata Sensual', 'Bachata', 'Salsa On2', 'Salsa'], [G('Bachata', ['Sensual', 'General']), G('Salsa', ['On2', 'General'])]],
    ['with skills', ['Musicality', 'Footwork', 'Ladies styling', 'Tradicional', 'Kizomba'], [G('Bachata', ['Traditional']), G('Other dances', ['Kizomba']), G('Skills', ['Musicality', 'Footwork', 'Ladies styling'])]],
    ['junk, repeats, blanks', ['ghghg', 'ghghg', 'moderna', 'Moderna', null, ' '], [G('Bachata', ['Moderna']), G('Other dances', ['Ghghg'])]],
    ['none', [], []],
    ['inherited keys', ['constructor', '__proto__', 'toString'], [G('Other dances', ['Constructor', '__proto__', 'ToString'])]],
    ['word break', ['Bachatango', 'Salsation'], [G('Bachata', ['Bachatango']), G('Other dances', ['Salsation'])]],
    ['teacher list bachata names', ['Urban', 'BachaZouk', 'ConRi', 'Bachata'], [G('Bachata', ['Urban', 'BachaZouk', 'ConRi', 'General'])]],
    ['bare extras', ['Dominican', 'Influence', 'Body movement', 'Shines', 'Technique'], [G('Bachata', ['Dominican', 'Influence']), G('Skills', ['Body movement', 'Shines', 'Technique'])]],
  ])('styles grouped: %s', (_n, input, want) => { expect(styleFamilies(input)).toEqual(want); });
  it('Row hrefs: only http(s) (wa.me is https)', () => {
    const got = ['https://wa.me/447700900123', 'http://example.com', 'mailto:a@b.c', 'javascript:alert(1)', 'tel:+44', 'example.com', null].map(cleanHref);
    expect(got).toEqual(['https://wa.me/447700900123', 'http://example.com/', null, null, null, null, null]);
  });
  it('Done when 4 status: "Dancer not found." = missing, other error = failed', () => {
    expect([restoreStatus(true, null, false), restoreStatus(false, new Error('Dancer not found.'), false), restoreStatus(false, new Error('x'), false),
      restoreStatus(false, null, false), restoreStatus(false, null, true)]).toEqual(['loading', 'missing', 'failed', 'missing', 'ready']);
  });
});
describe('RestoreDancerPage', () => {
  it('Done when 1: Share, flag sticker, mockup order, Create your profile; loader extras used (B3)', async () => {
    page('ready', full, { extras, extrasOk: true });
    expect(screen.getByRole('button', { name: /Share/ })).toBeTruthy();
    expect(document.querySelector('[data-nationality-flag="ES"]')).toBeTruthy();
    expect(h2s()).toEqual(['Dancer', 'Styles', 'Achievements', 'About me', 'Looking for a dance partner', 'Details']);
    expect(await screen.findByRole('link', { name: 'Create your profile' })).toBeTruthy();
    expect(screen.getByText('Sensual, Moderna') && screen.getByText('1 to 3 years')).toBeTruthy();
    expect(m.extras).not.toHaveBeenCalled();
  });
  it('Done when 2: WhatsApp when on, Facebook when filled, never email; new tab; long website cut (S9)', async () => {
    page('ready', full);
    const wa = (await screen.findByText('+44 7700 900123')).closest('a')!;
    expect([wa.getAttribute('href'), wa.getAttribute('target')]).toEqual(['https://wa.me/447700900123', '_blank']);
    expect(screen.getByText('Facebook')).toBeTruthy();
    expect(document.body.textContent).not.toContain('hidden@example.com');
    expect(document.querySelector('a[href^="mailto:"], a[href^="tel:"]')).toBeNull();
    expect(screen.getByText('example.com/a/long/path').style.textOverflow).toBe('ellipsis');
  });
  it('hidden WhatsApp: no row', async () => {
    m.extras.mockResolvedValue({ ...extras, whatsapp: null });
    page('ready', full);
    await screen.findByText('I love social dancing.');
    expect(screen.queryByText('WhatsApp')).toBeNull();
  });
  it('Done when 10 / S16: extras read fails -> only About / Languages / WhatsApp hidden', async () => {
    m.extras.mockRejectedValue(new Error('rpc down'));
    page('ready', full);
    await waitFor(() => expect(m.extras).toHaveBeenCalled());
    expect(h2s()).toEqual(['Dancer', 'Styles', 'Achievements', 'Looking for a dance partner', 'Details']);
    expect(screen.queryByText('Languages')).toBeNull();
  });
  it('Done when 5: nameless, no photo, no roots, nothing filled -> one empty box, no rows', async () => {
    m.extras.mockResolvedValue({ bio: null, languages: [], whatsapp: null });
    page('ready', base);
    await waitFor(() => expect(m.extras).toHaveBeenCalled());
    expect([screen.getByRole('heading', { level: 1 }).textContent, screen.getByText('DA').textContent]).toEqual(['Dancer', 'DA']);
    expect(document.querySelector('[data-nationality-flag]')).toBeNull();
    expect(h2s()).toEqual(['Dancer']);
    expect(screen.getAllByText('No dancing details added yet.')).toHaveLength(1);
    expect(screen.queryAllByTestId('row')).toHaveLength(0);
  });
  it('S6 / S17: Team tab when the person has a team; no snapshot = no tabs', () => {
    m.snap = { snapshot: { roles: ['dancer'], organisers: [{ id: 'o1', slug: null, name: 'T' }] }, answered: true };
    page('ready', full, { extras, extrasOk: true });
    expect(screen.getByRole('link', { name: 'Team' })).toBeTruthy();
    cleanup();
    m.snap = { snapshot: null, answered: true };
    page('ready', full, { extras, extrasOk: true });
    expect(screen.queryByTestId('restore-tabs')).toBeNull();
  });
  it('Done when 4: missing = not-found box, no Share; failed = Try again; loading = skeleton only', () => {
    page('missing', null);
    expect(screen.getByText('We could not find this dancer') && !screen.queryByRole('button', { name: /Share/ })).toBe(true);
    cleanup();
    const retry = vi.fn();
    page('failed', null, null, retry);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    cleanup();
    page('loading', null);
    expect([!!screen.getByTestId('restore-loading'), h2s().length, screen.queryByTestId('join-box')]).toEqual([true, 0, null]);
  });
  const tabLabels = () => Array.from(screen.getByTestId('restore-tabs').children).map((c) => c.textContent);
  it('W3 fix 1: no Teacher tab while flags.teacherDetail is off; present when on', () => {
    m.snap = { snapshot: { roles: ['dancer', 'teacher'], heldRoles: ['dancer', 'teacher', 'dj'] }, answered: true };
    const f = flags as { teacherDetail: boolean };
    const was = f.teacherDetail;
    try {
      f.teacherDetail = false;
      page('ready', full, { extras, extrasOk: true });
      expect(tabLabels()).toEqual(['Dancer', 'DJ']);
      cleanup();
      f.teacherDetail = true;
      page('ready', full, { extras, extrasOk: true });
      expect(tabLabels()).toEqual(['Dancer', 'Teacher', 'DJ']);
    } finally { f.teacherDetail = was; }
  });
  it('W3 fix 2: with a team the order is Dancer, Teacher, DJ, Team', () => {
    m.snap = { snapshot: { roles: ['dancer'], heldRoles: ['teacher', 'dj', 'dancer'], organisers: [{ id: 'o1', slug: null, name: 'T' }] }, answered: true };
    const f = flags as { teacherDetail: boolean };
    const was = f.teacherDetail;
    try {
      f.teacherDetail = true;
      page('ready', full, { extras, extrasOk: true });
      expect(tabLabels()).toEqual(['Dancer', 'Teacher', 'DJ', 'Team']);
    } finally { f.teacherDetail = was; }
  });
  it('W3 fix 3: failed state shows no sign-up box (ready still does)', () => {
    page('failed', null);
    expect(screen.getByText('This page did not load')).toBeTruthy();
    expect(screen.queryByTestId('join-box')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Create your profile' })).toBeNull();
  });
  it('W3 fix 4: not-found keeps Back, hides only Share', () => {
    page('missing', null);
    expect(screen.getByRole('link', { name: /Back/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Share/ })).toBeNull();
  });
  it('W3 fix 6: only "looking for a partner" ticked, no partner detail -> the empty box', async () => {
    m.extras.mockResolvedValue({ bio: null, languages: [], whatsapp: null });
    page('ready', { ...base, lookingForPartner: true });
    await waitFor(() => expect(m.extras).toHaveBeenCalled());
    expect(screen.getAllByText('No dancing details added yet.')).toHaveLength(1);
    expect(h2s()).toEqual(['Dancer']);
  });
  it('a bad stored link is never an href', () => {
    wrap(<DancerCards view={{ ...base, connectLinks: { ...links, website: 'javascript:alert(1)' } }} extras={null} />);
    expect(document.querySelector('a[href^="javascript"]')).toBeNull();
  });
});
describe('DancerProfile switch (Done when 8)', () => {
  const mount = () => wrap(<Routes><Route path="/dancers/:id" element={<DancerProfile />} /></Routes>);
  it('both flags on: restore page, its not-found box for a missing dancer', async () => {
    mount();
    expect(await screen.findByText('We could not find this dancer')).toBeTruthy();
  });
  it('dancerRestore off: today, never the restore page', async () => {
    (flags as { dancerRestore: boolean }).dancerRestore = false;
    try {
      mount();
      await screen.findByText(/Back to Dancers/);
      expect(screen.queryByTestId('restore-dancer-page')).toBeNull();
    } finally { (flags as { dancerRestore: boolean }).dancerRestore = true; }
  });
});
