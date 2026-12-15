// @vitest-environment jsdom
// dancer-restore W3: FEATURE "Done when" 1-5, 8, 10 for the dancer page, on real shapes
// (prod 2026-12-15: 104 of 256 without photo, styles like "Bachata Sensual" / bare "Bachata" / typed junk,
// 21 with About, 7 showing WhatsApp, 3 with Facebook, nameless rows).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const auth = vi.hoisted(() => ({ value: { user: null as unknown, isLoading: false } }));
const extrasRead = vi.hoisted(() => ({ fn: vi.fn() }));
const snapshot = vi.hoisted(() => ({ value: { snapshot: null as unknown, answered: true } }));
const row = vi.hoisted(() => ({ value: { data: null as unknown, error: null as unknown } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth.value }));
vi.mock('@/modules/areas/home/rolesApi', () => ({ myRolesQueryKey: ['my-roles'], fetchMyRoles: vi.fn().mockResolvedValue([]) }));
vi.mock('@/modules/dancer-app/api/rpc', () => ({ fetchPublicExtras: extrasRead.fn }));
vi.mock('@/modules/person-page/usePersonRoles', () => ({ usePersonSnapshot: () => snapshot.value }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/modules/person-page/useRoleSwitch', () => ({ useRoleSwitch: () => null }));
vi.mock('@/lib/profileViewEmit', () => ({ emitProfileView: vi.fn() }));
vi.mock('@/lib/seo', async (orig) => ({
  ...(await orig<typeof import('@/lib/seo')>()),
  useEntitySlugOrId: () => ({ id: 'd1', slug: 'example-dancer', isLoading: false, arrivedViaUuid: false }),
  useCanonicalReplaceState: () => {},
}));
vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  for (const k of ['from', 'select', 'eq', 'not']) chain[k] = () => chain;
  chain.maybeSingle = async () => row.value;
  return { supabase: chain };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: { ...m.flags, dancerRestore: true, personTemplate: true, personWorlds: false } };
});

import { flags } from '@/lib/featureFlags';
import type { DancerPublicViewModel } from '@/modules/profile/dancerPublicProfile';
import { DancerCards, cleanHref, styleFamilies } from '../restore/DancerCards';
import { RestoreDancerPage, restoreStatus, type RestoreDancerStatus } from '../restore/RestoreDancerPage';
import DancerProfile from '@/pages/DancerProfile';

const base: DancerPublicViewModel = {
  id: 'd1', displayName: 'Example D.', avatarUrl: null, city: 'London', nationality: 'ES', nationalityCode: 'ES',
  yearsDancing: '5', dancingStartDate: null, favoriteStyles: [], partnerRole: null, lookingForPartner: false,
  achievements: [], achievementsDated: [], achievementLines: [], favoriteSongs: [], partnerSearchRole: null, partnerSearchLevel: [],
  partnerYearsMin: null, partnerYearsMax: null, partnerPracticeGoals: [], partnerDetailsText: '', isVerified: false, goals: [],
  connectLinks: { instagram: null, facebook: null, website: null, email: null },
};
const full: DancerPublicViewModel = {
  ...base,
  partnerRole: 'Follower', favoriteSongs: ['Example song'], favoriteStyles: ['Bachata Sensual', 'Bachata Moderna', 'Salsa On1', 'Zouk'],
  achievementLines: ['Example social award, 2025'], lookingForPartner: true, partnerSearchRole: 'Leader', partnerSearchLevel: ['Improver'],
  partnerYearsMin: 1, partnerYearsMax: 3, partnerPracticeGoals: ['Socials'], partnerDetailsText: 'Weekends please',
  connectLinks: { instagram: 'https://instagram.com/example.dancer', facebook: 'https://facebook.com/example.dancer', website: 'https://example.com/a/very/long/path/that/goes/on', email: 'hidden@example.com' },
};
const empty: DancerPublicViewModel = { ...base, displayName: null, yearsDancing: null, nationality: null, nationalityCode: null, city: null };
const extras = { bio: 'I love social dancing.', languages: ['en', 'es'], whatsapp: '+44 7700 900123' };

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: ReactNode, path = '/dancers/example-dancer') =>
  render(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
const page = (status: RestoreDancerStatus, view: DancerPublicViewModel | null, loaderPage: unknown = null, onRetry = () => {}) =>
  wrap(<RestoreDancerPage id="d1" slug="example-dancer" status={status} view={view} loaderPage={loaderPage as never} onRetry={onRetry} />);
const headings = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent);

beforeEach(() => {
  auth.value = { user: null, isLoading: false };
  snapshot.value = { snapshot: null, answered: true };
  extrasRead.fn.mockReset();
  extrasRead.fn.mockResolvedValue(extras);
});
afterEach(cleanup);

describe('styleFamilies (S5, prod shapes)', () => {
  it('groups Bachata / Salsa / Other; bare name = General; junk = Other', () => {
    expect(styleFamilies(['Bachata Sensual', 'Bachata', 'Salsa On2', 'Salsa', 'Zouk', 'ghghg', null, '  '])).toEqual([
      { family: 'Bachata', names: ['Sensual', 'General'] },
      { family: 'Salsa', names: ['On2', 'General'] },
      { family: 'Other', names: ['Zouk', 'ghghg'] },
    ]);
    expect(styleFamilies([])).toEqual([]);
  });
});

describe('cleanHref (Row gets only http(s) / wa.me)', () => {
  it.each([
    ['https://wa.me/447700900123', 'https://wa.me/447700900123'],
    ['http://example.com', 'http://example.com/'],
    ['mailto:a@b.c', null],
    ['javascript:alert(1)', null],
    ['tel:+447700900123', null],
    ['example.com', null],
    [null, null],
  ])('%s -> %s', (raw, want) => expect(cleanHref(raw)).toBe(want));
});

describe('restoreStatus (Done when 4)', () => {
  it.each([
    [true, null, false, 'loading'],
    [false, new Error('Dancer not found.'), false, 'missing'],
    [false, new Error('network down'), false, 'failed'],
    [false, null, false, 'missing'],
    [false, null, true, 'ready'],
  ] as const)('loading=%s error=%s view=%s -> %s', (l, e, v, want) => expect(restoreStatus(l, e, v)).toBe(want));
});

describe('RestoreDancerPage', () => {
  it('Done when 1: Share, flag sticker, boxes in mockup order, Create your profile', async () => {
    page('ready', full, { extras, extrasOk: true });
    expect(screen.getByRole('button', { name: /Share/ })).toBeTruthy();
    expect(document.querySelector('[data-nationality-flag="ES"]')).toBeTruthy();
    expect(headings()).toEqual(['Dancer', 'Styles', 'Achievements', 'About me', 'Looking for a dance partner', 'Details']);
    expect(await screen.findByRole('link', { name: 'Create your profile' })).toBeTruthy();
    expect(screen.getByText('Sensual, Moderna')).toBeTruthy();
    expect(screen.getByText('1 to 3 years')).toBeTruthy();
    expect(extrasRead.fn).not.toHaveBeenCalled(); // loader extras used as they are (B3)
  });

  it('Done when 2: WhatsApp when switched on, Facebook when filled, never email; outside links open in a new tab', async () => {
    page('ready', full);
    const wa = (await screen.findByText('+44 7700 900123')).closest('a')!;
    expect(wa.getAttribute('href')).toBe('https://wa.me/447700900123');
    expect(wa.getAttribute('target')).toBe('_blank');
    expect(screen.getByText('Facebook')).toBeTruthy();
    expect(document.body.textContent).not.toContain('hidden@example.com');
    expect(document.querySelector('a[href^="mailto:"], a[href^="tel:"]')).toBeNull();
    const site = screen.getByText('example.com/a/very/long/path/that/goes/on');
    expect(site.style.textOverflow).toBe('ellipsis'); // S9
    expect(site.closest('a')!.getAttribute('href')).toBe('https://example.com/a/very/long/path/that/goes/on');
  });

  it('hidden WhatsApp (switch off): no WhatsApp row', async () => {
    extrasRead.fn.mockResolvedValue({ ...extras, whatsapp: null });
    page('ready', full);
    await screen.findByText('I love social dancing.');
    expect(screen.queryByText('WhatsApp')).toBeNull();
  });

  it('Done when 10 / S16: extras read fails -> page stays, only About / Languages / WhatsApp hidden', async () => {
    extrasRead.fn.mockRejectedValue(new Error('rpc down'));
    page('ready', full);
    await waitFor(() => expect(extrasRead.fn).toHaveBeenCalled());
    expect(headings()).toEqual(['Dancer', 'Styles', 'Achievements', 'Looking for a dance partner', 'Details']);
    expect(screen.queryByText('Languages')).toBeNull();
    expect(screen.getByText('Instagram')).toBeTruthy();
  });

  it('Done when 5: nameless, no photo, no roots, no About, nothing filled -> one empty box, no empty rows', async () => {
    extrasRead.fn.mockResolvedValue({ bio: null, languages: [], whatsapp: null });
    page('ready', empty);
    await waitFor(() => expect(extrasRead.fn).toHaveBeenCalled());
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Dancer');
    expect(screen.getByText('DA')).toBeTruthy();
    expect(document.querySelector('[data-nationality-flag]')).toBeNull();
    expect(headings()).toEqual(['Dancer']);
    expect(screen.getAllByText('No dancing details added yet.')).toHaveLength(1);
    expect(screen.queryAllByTestId('row')).toHaveLength(0);
  });

  it('S6 / S17: Team tab when the person has a team; no snapshot -> no tabs', () => {
    snapshot.value = { snapshot: { roles: ['dancer'], heldRoles: ['dancer'], organisers: [{ id: 'o1', slug: null, name: 'Team' }] }, answered: true };
    page('ready', full, { extras, extrasOk: true });
    expect(screen.getByRole('link', { name: 'Team' })).toBeTruthy();
    cleanup();
    snapshot.value = { snapshot: null, answered: true };
    page('ready', full, { extras, extrasOk: true });
    expect(screen.queryByTestId('restore-tabs')).toBeNull();
  });

  it('Done when 4: missing -> one not-found box, no Share; failed -> Try again retries', () => {
    page('missing', null);
    expect(screen.getByText('We could not find this dancer')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Share/ })).toBeNull();
    cleanup();
    const retry = vi.fn();
    page('failed', null, null, retry);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).not.toMatch(/d1|Error/);
  });

  it('loading: skeleton only, no cards, no join box', () => {
    page('loading', null);
    expect(screen.getByTestId('restore-loading')).toBeTruthy();
    expect(headings()).toEqual([]);
    expect(screen.queryByTestId('join-box')).toBeNull();
  });
});

describe('DancerCards contacts reuse buildPublicDancerPage (no second copy)', () => {
  it('bad stored link shows as text, never as href', () => {
    wrap(<DancerCards view={{ ...base, connectLinks: { ...base.connectLinks, website: 'javascript:alert(1)' } }} extras={null} />);
    expect(document.querySelector('a[href^="javascript"]')).toBeNull();
  });
});

describe('DancerProfile switch (Done when 8)', () => {
  const mountProfile = () =>
    wrap(
      <Routes>
        <Route path="/dancers/:id" element={<DancerProfile />} />
      </Routes>,
    );
  it('both flags on: the restore page, with its not-found box for a missing dancer', async () => {
    row.value = { data: null, error: null };
    mountProfile();
    expect(await screen.findByText('We could not find this dancer')).toBeTruthy();
    expect(screen.getByTestId('restore-dancer-page')).toBeTruthy();
  });
  it('dancerRestore off: never the restore page', async () => {
    (flags as { dancerRestore: boolean }).dancerRestore = false;
    try {
      row.value = { data: null, error: null };
      mountProfile();
      await waitFor(() => expect(screen.getByText(/Back to Dancers/)).toBeTruthy());
      expect(screen.queryByTestId('restore-dancer-page')).toBeNull();
    } finally {
      (flags as { dancerRestore: boolean }).dancerRestore = true;
    }
  });
});
