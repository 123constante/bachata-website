// @vitest-environment jsdom
/**
 * Organiser photo header (brief organiser-photo-header, flag organiserPhotoHeader)
 * x every shape the brief lists. Real avatar shapes (prod survey, read-only,
 * 2026-12-11): square 1409x1409, wide 1566x305 / 131x73 / 498x303 / 350x124,
 * near-square 278x247; a few organisers have no logo at all.
 *
 * Page-level cases render the real OrganiserProfile with the flag ON and OFF:
 * OFF must be the old hero (round avatar, EQ bars, wave), ON must be the photo
 * header with no EQ bars or wave, marks under the meta line, owner pencils
 * outside the moving picture layer and no pencils for a visitor.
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
import OrganiserHeroM, { FADE_BY_PX, parallaxFor, photoModeFor } from '../OrganiserHeroM';

let reducedMotion = false;
window.matchMedia = ((q: string) => ({
  matches: q.includes('reduce') ? reducedMotion : false, media: q, onchange: null, addListener: () => {}, removeListener: () => {},
  addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia;

const setScroll = (y: number) => Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true });

afterEach(() => {
  cleanup();
  feeds.user = null; feeds.fullProfile = false; feeds.photoHeader = true; feeds.mobile = true;
  feeds.ownership = { is_managed: false, i_own_it: false, my_role: null };
  reducedMotion = false; setScroll(0);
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

const pic = () => screen.getByTestId('org-photo-hero-pic');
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
    render(<OrganiserHeroM avatarUrl={LOGO} name="X" initials="X" meta={null} marks={null} bio={null} />);
    const hero = screen.getByTestId('org-photo-hero');
    expect(hero.dataset.photoMode).toBe('contain');
    expect(pic().style.aspectRatio).toBe('1 / 1');
    loadFg(w, h);
    expect(hero.dataset.photoMode).toBe(mode);
    expect(pic().style.aspectRatio).toBe('1 / 1');
  });

  it('no logo: gold initials on the gradient, same height', () => {
    render(<OrganiserHeroM avatarUrl={null} name="Bachata Playground" initials="BP" meta={null} marks={null} bio={null} />);
    expect(screen.getByTestId('org-photo-hero').dataset.photoMode).toBe('none');
    expect(screen.getByTestId('org-photo-hero-initials').textContent).toBe('BP');
    expect(pic().style.aspectRatio).toBe('1 / 1');
  });

  it('broken image URL: falls back to initials, no hole', () => {
    render(<OrganiserHeroM avatarUrl="https://example.com/broken.png" name="Bachata Playground" initials="BP" meta={null} marks={null} bio={null} />);
    fireEvent.error(screen.getByTestId('org-photo-hero-fg'));
    expect(screen.getByTestId('org-photo-hero').dataset.photoMode).toBe('none');
    expect(screen.getByTestId('org-photo-hero-initials')).toBeTruthy();
  });
});

describe('scroll: half speed, faded by 420px, from the current position', () => {
  it('pure mapping', () => {
    expect(parallaxFor(0, false)).toEqual({ transform: 'translateY(0px)', opacity: '1' });
    expect(parallaxFor(210, false)).toEqual({ transform: 'translateY(105px)', opacity: '0.5' });
    expect(parallaxFor(FADE_BY_PX, false).opacity).toBe('0');
    expect(parallaxFor(600, false)).toEqual({ transform: 'translateY(300px)', opacity: '0' });
    expect(parallaxFor(600, true)).toEqual({ transform: 'none', opacity: '1' });
  });

  it('scroll restored to 600 on mount: faded state on first paint, no jump', () => {
    setScroll(600);
    render(<OrganiserHeroM avatarUrl={LOGO} name="X" initials="X" meta={null} marks={null} bio={null} />);
    expect(pic().style.transform).toBe('translateY(300px)');
    expect(pic().style.opacity).toBe('0');
  });

  it('reduced motion: no transform and full opacity, even scrolled', () => {
    reducedMotion = true;
    setScroll(600);
    render(<OrganiserHeroM avatarUrl={LOGO} name="X" initials="X" meta={null} marks={null} bio={null} />);
    expect(pic().style.transform).toBe('none');
    expect(pic().style.opacity).toBe('1');
  });

  it('a scroll event updates the layer', async () => {
    render(<OrganiserHeroM avatarUrl={LOGO} name="X" initials="X" meta={null} marks={null} bio={null} />);
    setScroll(210);
    window.dispatchEvent(new Event('scroll'));
    await waitFor(() => expect(pic().style.opacity).toBe('0.5'));
  });
});

describe('page with the switch OFF: the old hero, untouched', () => {
  it('mobile, switch off: round avatar, EQ bars and wave, no photo header', async () => {
    feeds.photoHeader = false;
    const { container } = await renderPage();
    expect(screen.queryByTestId('org-photo-hero')).toBeNull();
    expect(container.querySelectorAll('.organiser-hero-eq-bar').length).toBe(28);
    expect(container.querySelector('header svg path')).toBeTruthy();
    expect(container.querySelector('header img[alt="Bachata Playground"]')).toBeTruthy();
  });

  it('desktop, switch ON: desktop branch unchanged (no photo header)', async () => {
    feeds.mobile = false;
    const { container } = await renderPage();
    expect(screen.queryByTestId('org-photo-hero')).toBeNull();
    expect(screen.getByTestId('hero-bio-desktop')).toBeTruthy();
    expect(container.querySelectorAll('.organiser-hero-eq-bar').length).toBe(28);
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

  it('very long name wraps balanced at the smaller size', async () => {
    await renderPage({ name: LONG_NAME });
    const h1 = screen.getByTestId('org-photo-hero-name');
    expect(h1.style.fontSize).toBe('34px');
    expect(h1.style.overflowWrap).toBe('anywhere');
  });

  it('normal name: 40px', async () => {
    await renderPage();
    expect(screen.getByTestId('org-photo-hero-name').style.fontSize).toBe('40px');
  });

  it('long bio: cut, then More (existing behaviour)', async () => {
    await renderPage({ bio: LONG_BIO });
    expect(screen.getByTestId('hero-bio')).toBeTruthy();
    expect(screen.getByTestId('hero-bio-more').textContent).toBe('More');
  });

  it('no bio: no bio paragraph and no empty gap element', async () => {
    await renderPage({ bio: null, cities: null });
    expect(screen.queryByTestId('hero-bio')).toBeNull();
  });

  it.each([
    ['none', false, false],
    ['Managed only', false, true],
    ['Full profile only', true, false],
    ['both', true, true],
  ])('marks: %s', async (_n, full, managed) => {
    feeds.fullProfile = full;
    if (managed) feeds.ownership = { is_managed: true, i_own_it: false, my_role: null };
    await renderPage();
    const hero = screen.getByTestId('org-photo-hero');
    await waitFor(() => expect(!!hero.querySelector('[data-testid="full-profile-mark"]')).toBe(full));
    // Phone hero never draws the Managed badge (brief organiser-page-look).
    expect(hero.querySelector('[data-testid="managed-badge"]')).toBeNull();
    if (full) expect(hero.querySelector('[data-testid="full-profile-mark"]')!.textContent).toBe('Full profile');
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

  it.each([0, 210])('owner sees photo, meta, name and about pencils, tappable, outside the picture layer (scroll %s)', async (y) => {
    setScroll(y);
    await renderPage({}, 'owner');
    const hero = screen.getByTestId('org-photo-hero');
    await waitFor(() => expect(hero.querySelector('[data-eip-pencil="avatar_url"]')).toBeTruthy(), { timeout: 3000 });
    for (const f of ['avatar_url', 'name', 'bio']) {
      const b = hero.querySelector(`[data-eip-pencil="${f}"]`) as HTMLButtonElement;
      expect(b, f).toBeTruthy();
      expect(pic().contains(b)).toBe(false);
      expect(b.style.width).toBe('44px');
    }
    // The meta slot carries the city pencil (at least one more pencil in the chips row).
    expect(hero.querySelectorAll('[data-eip-pencil]').length).toBeGreaterThanOrEqual(4);
    hero.querySelectorAll('[data-eip-pencil]').forEach((b) => expect(pic().contains(b)).toBe(false));
  });
});

describe('mockup match: the two causes found in the tuning round', () => {
  it('the blurred backdrop is not capped by the global img max-width (right edge stays covered)', () => {
    const { container } = render(<OrganiserHeroM avatarUrl={LOGO} name="X" initials="X" meta={null} marks={null} bio={null} />);
    const blur = container.querySelector('[data-testid="org-photo-hero-pic"] img') as HTMLImageElement;
    expect(blur.style.width).toBe('calc(100% + 80px)');
    expect(blur.style.maxWidth).toBe('none');
  });
  it('the chips row uses normal line height (spec 14px row, not 16px: the 2px drop)', () => {
    const { container } = render(<OrganiserHeroM avatarUrl={LOGO} name="X" initials="X" meta={<span>Organiser</span>} marks={null} bio={null} />);
    const row = screen.getByText('Organiser').parentElement as HTMLElement;
    expect(row.style.lineHeight).toBe('normal');
    expect(container).toBeTruthy();
  });
});
