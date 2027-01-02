// @vitest-environment jsdom
/**
 * Top of the organiser page (drawing: prototype/organiser-page) x every shape.
 * Real avatar shapes (prod survey, read-only, 2026-12-11): square 1409x1409,
 * wide 1566x305 / 131x73 / 498x303 / 350x124, near-square 278x247; a few
 * organisers have no logo at all.
 *
 * The old round hero (EQ bars, wave), the separate desktop hero and the
 * full-width photo header with its scroll fade are replaced by one layout, so the
 * tests that pinned those are replaced by "one look" and the logo tile here.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const feeds = vi.hoisted(() => ({
  entity: null as Record<string, unknown> | null,
  user: null as { id: string } | null,
  ownership: { is_managed: false, i_own_it: false, my_role: null } as Record<string, unknown>,
  fullProfile: false,
  photoHeader: true,
  mobile: true as boolean | undefined,
}));

vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  // Managed badge needs self-serve on; the photo header follows the case.
  const flags = new Proxy(real.flags, {
    get: (t, k) => (k === 'organiserPhotoHeader' ? feeds.photoHeader : k === 'organiserSelfServe' ? true : Reflect.get(t, k)),
  });
  return { ...real, flags };
});
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => feeds.mobile }));
vi.mock('@/lib/seo', async (orig) => ({
  ...(await orig<typeof import('@/lib/seo')>()),
  useEntitySlugOrId: () => ({ id: 'org-1', slug: 'org', arrivedViaUuid: false }),
  useCanonicalReplaceState: () => {},
}));
vi.mock('@/modules/profile/organiserPublicProfile', async (orig) => ({
  ...(await orig<typeof import('@/modules/profile/organiserPublicProfile')>()),
  fetchOrganiserEntity: async () => feeds.entity,
  fetchOrganiserFullProfile: async () => feeds.fullProfile,
  fetchOrganiserEvents: async () => [],
  fetchOrganiserFutureOccEvents: async () => [],
  fetchOrganiserPastOccEvents: async () => [],
}));
vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'order', 'not', 'maybeSingle']) chain[m] = () => chain;
  chain.then = (res: (v: unknown) => void) => res({ data: [], error: null });
  return { supabase: { from: () => chain, rpc: async (fn: string) => {
    if (fn === 'organiser_public_team_v1') return { data: [], error: null };
    if (fn === 'organiser_ownership_v1') return { data: feeds.ownership, error: null };
    if (fn === 'get_organiser_public_contact_v1') return { data: { contact_email: null, contact_phone: null }, error: null };
    return { data: null, error: null };
  } } };
});
vi.mock('@/hooks/useAuth', async () => ({
  useAuth: () => ({ user: feeds.user, session: null }),
  ProfileGateContext: (await import('react')).createContext(null),
}));
vi.mock('@/hooks/useLondonToday', () => ({ useLondonToday: () => '2026-12-11' }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

import OrganiserProfile from '../OrganiserProfile';
import OrganiserHeroM, { photoModeFor } from '../OrganiserHeroM';

window.matchMedia = ((q: string) => ({
  matches: false, media: q, onchange: null, addListener: () => {}, removeListener: () => {},
  addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia;

afterEach(() => {
  cleanup();
  feeds.user = null; feeds.fullProfile = false; feeds.photoHeader = true; feeds.mobile = true;
  feeds.ownership = { is_managed: false, i_own_it: false, my_role: null };
});

const LOGO = 'https://example.com/logo.png';
const ENTITY = { id: 'org-1', name: 'Bachata Playground', avatar_url: LOGO, bio: 'Socials, classes and festivals across London', socials: null, city_id: null, instagram: null, website: null, organisation_category: null, cities: { name: 'London', slug: 'london' } };
const LONG_NAME = 'The Original Bachata Sensual Dance Company of London & Surrounding Areas';
const LONG_BIO = 'Weekly bachata socials with a beginners class first, friendly crowd and a good floor. We run Friday nights in Shoreditch, monthly weekenders in Brighton and a yearly festival. Everyone is welcome, with or without a partner.';

async function renderPage(entity: Partial<typeof ENTITY> = {}, who: 'visitor' | 'owner' = 'visitor') {
  feeds.entity = { ...ENTITY, ...entity };
  if (who === 'owner') { feeds.user = { id: 'u1' }; feeds.ownership = { is_managed: true, i_own_it: true, my_role: 'owner' }; }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/organisers/org']}>
        <Routes><Route path="/organisers/:id" element={<OrganiserProfile />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  await new Promise((r) => setTimeout(r, 0));
  return view;
}

const loadFg = (w: number, h: number) => {
  const img = screen.getByTestId('org-photo-hero-fg') as HTMLImageElement;
  Object.defineProperty(img, 'naturalWidth', { value: w });
  Object.defineProperty(img, 'naturalHeight', { value: h });
  fireEvent.load(img);
};

describe('photo mode from the loaded logo (real prod sizes)', () => {
  it.each([
    ['square 1409x1409', 1409, 1409, 'cover'],
    ['near-square 278x247', 278, 247, 'cover'],
    ['wide 1566x305', 1566, 305, 'contain'],
    ['wide 131x73', 131, 73, 'contain'],
    ['wide 498x303', 498, 303, 'contain'],
    ['wide 350x124', 350, 124, 'contain'],
    ['tall-ish 300x400', 300, 400, 'contain'],
    ['no size yet', 0, 0, 'contain'],
  ])('%s -> %s', (_n, w, h, mode) => {
    expect(photoModeFor(w, h)).toBe(mode);
  });

  it.each([
    ['square', 1409, 1409, 'cover'],
    ['wide 131x73', 131, 73, 'contain'],
    ['wide 1566x305', 1566, 305, 'contain'],
    ['tall-ish', 300, 400, 'contain'],
  ])('%s: whole-logo layout until loaded, then the right mode, same box', (_n, w, h, mode) => {
    render(<OrganiserHeroM avatarUrl={LOGO} name="X" initials="X" badge={null} bio={null} />);
    const hero = screen.getByTestId('org-photo-hero');
    expect(hero.dataset.photoMode).toBe('contain');
    const img = screen.getByTestId('org-photo-hero-fg');
    expect([img.getAttribute('width'), img.getAttribute('height')]).toEqual(['150', '150']);
    loadFg(w, h);
    expect(hero.dataset.photoMode).toBe(mode);
    expect(img.style.objectFit).toBe(mode);
  });

  it('no logo: initials', () => {
    render(<OrganiserHeroM avatarUrl={null} name="Bachata Playground" initials="BP" badge={null} bio={null} />);
    expect(screen.getByTestId('org-photo-hero').dataset.photoMode).toBe('none');
    expect(screen.getByTestId('org-photo-hero-initials').textContent).toBe('BP');
  });

  it('broken image URL: falls back to initials, no hole', () => {
    render(<OrganiserHeroM avatarUrl="https://example.com/broken.png" name="Bachata Playground" initials="BP" badge={null} bio={null} />);
    fireEvent.error(screen.getByTestId('org-photo-hero-fg'));
    expect(screen.getByTestId('org-photo-hero').dataset.photoMode).toBe('none');
    expect(screen.getByTestId('org-photo-hero-initials')).toBeTruthy();
  });
});

describe('one look: the switch and the width change nothing in the top', () => {
  it.each([
    ['phone, switch off', false, true], ['phone, switch on', true, true],
    ['width unknown (server)', false, undefined], ['computer, switch off', false, false], ['computer, switch on', true, false],
  ])('%s', async (_n, photo, mobile) => {
    feeds.photoHeader = photo; feeds.mobile = mobile;
    const { container } = await renderPage();
    expect(screen.getAllByTestId('org-photo-hero').length).toBe(1);
    expect(screen.getAllByTestId('hero-bio').length).toBe(1);
    expect(container.querySelectorAll('.organiser-hero-eq-bar').length).toBe(0);
  });
});

describe('page with the switch ON (mobile)', () => {
  it('photo header replaces the round hero: no EQ bars, no wave, no Back/Share', async () => {
    const { container } = await renderPage();
    expect(screen.getByTestId('org-photo-hero')).toBeTruthy();
    expect(container.querySelectorAll('.organiser-hero-eq-bar').length).toBe(0);
    expect(container.querySelector('header svg path')).toBeNull();
    expect(screen.getByTestId('org-photo-hero-name').textContent).toBe('Bachata Playground');
    expect(screen.queryByRole('button', { name: /share/i })).toBeNull();
  });

  it('only a very long name takes the smaller size', async () => {
    const { unmount } = await renderPage({ name: LONG_NAME });
    expect(screen.getByTestId('org-photo-hero-name').classList.contains('org-name-long')).toBe(true);
    unmount();
    await renderPage();
    expect(screen.getByTestId('org-photo-hero-name').classList.contains('org-name-long')).toBe(false);
  });

  it('long bio: cut, then More (existing behaviour)', async () => {
    await renderPage({ bio: LONG_BIO });
    expect(screen.getByTestId('hero-bio')).toBeTruthy();
    expect(screen.getByTestId('hero-bio-more').textContent).toBe('More');
    expect(screen.getByTestId('hero-bio').textContent).not.toBe(LONG_BIO);
    fireEvent.click(screen.getByTestId('hero-bio-more'));
    expect(screen.getByTestId('hero-bio').textContent).toBe(LONG_BIO);
    expect(screen.getByTestId('hero-bio-more').textContent).toBe('Show less');
  });

  it('no bio: no bio paragraph and no empty gap element', async () => {
    await renderPage({ bio: null, cities: null });
    expect(screen.queryByTestId('hero-bio')).toBeNull();
  });

  it.each([
    ['unclaimed', false],
    ['managed', true],
  ])('badge: %s; the "Full profile" mark is never drawn (FEATURE.md D3)', async (_n, managed) => {
    feeds.fullProfile = true;
    if (managed) feeds.ownership = { is_managed: true, i_own_it: false, my_role: null };
    await renderPage();
    const hero = screen.getByTestId('org-photo-hero');
    await waitFor(() => expect(!!hero.querySelector('[data-testid="managed-badge"]')).toBe(managed));
    expect(hero.textContent).not.toMatch(/Full profile/);
  });

  it.each([
    ['both', {}, 'London \u00b7 Promoter'],
    ['city only', { organisation_category: null }, 'London'],
    ['category only', { cities: null, organisation_category: 'Promoter' }, 'Promoter'],
  ])('white line for a visitor: %s', async (_n, over, text) => {
    await renderPage({ organisation_category: 'Promoter', ...over });
    expect(screen.getByTestId('org-photo-hero-line').textContent).toBe(text);
    expect(screen.queryByText(/organiser\b.*\u00b7/i)).toBeNull();
  });

  it('no city and no category: no white line', async () => {
    await renderPage({ cities: null, organisation_category: null });
    expect(screen.queryByTestId('org-photo-hero-line')).toBeNull();
  });

  it('empty bio (fallback): white line, no bio paragraph', async () => {
    await renderPage({ bio: null, organisation_category: 'Promoter' });
    expect(screen.getByTestId('org-photo-hero-line').textContent).toBe('London \u00b7 Promoter');
    expect(screen.queryByTestId('hero-bio')).toBeNull();
  });

  it('the page article carries org-look when the flag is on, not when off', async () => {
    const { container, unmount } = await renderPage();
    expect(container.querySelector('article.org-look')).toBeTruthy();
    unmount();
    feeds.photoHeader = false;
    const again = await renderPage();
    expect(again.container.querySelector('article.org-look')).toBeNull();
  });

  it('owner view: no white line', async () => {
    await renderPage({ organisation_category: 'Promoter' }, 'owner');
    await waitFor(() => expect(document.querySelector('[data-eip-pencil="avatar_url"]')).toBeTruthy(), { timeout: 3000 });
    expect(screen.queryByTestId('org-photo-hero-line')).toBeNull();
  });

  it('visitor sees no pencils', async () => {
    await renderPage();
    expect(document.querySelectorAll('[data-eip-pencil]').length).toBe(0);
  });

  it('owner sees photo, meta, name and about pencils, tappable, outside the clipped logo tile', async () => {
    await renderPage({}, 'owner');
    const hero = screen.getByTestId('org-photo-hero');
    await waitFor(() => expect(hero.querySelector('[data-eip-pencil="avatar_url"]')).toBeTruthy(), { timeout: 3000 });
    for (const f of ['avatar_url', 'name', 'bio']) {
      const b = hero.querySelector(`[data-eip-pencil="${f}"]`) as HTMLButtonElement;
      expect(b, f).toBeTruthy();
      expect(b.closest('.org-logo')).toBeNull();
      expect(b.style.width).toBe('44px');
    }
    // The meta slot carries the city pencil (at least one more pencil in the chips row).
    expect(hero.querySelectorAll('[data-eip-pencil]').length).toBeGreaterThanOrEqual(4);
  });
});
