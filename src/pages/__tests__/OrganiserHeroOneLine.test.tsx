// @vitest-environment jsdom
/**
 * Organiser hero: city and category once (brief organiser-hero-one-line).
 * Reuses the photo-header harness. Originally: Organiser photo header (brief organiser-photo-header, flag organiserPhotoHeader)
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


const count = (needle: string) => (document.body.textContent ?? '').split(needle).length - 1;
const LOND = 'London';
const SHAPES: Array<[string, Record<string, unknown>, string | null, string | null]> = [
  ['city+category', { organisation_category: 'Promoter' }, LOND, 'Promoter'],
  ['city only', {}, LOND, null],
  ['category only', { organisation_category: 'Promoter', cities: null }, null, 'Promoter'],
  ['neither', { cities: null }, null, null],
];
const layouts: Array<[string, boolean, boolean | undefined]> = [
  ['photo header ON', true, true], ['photo header OFF', false, true], ['desktop', false, false],
];

describe.each(layouts)('%s, empty bio, visitor', (_n, photo, mobile) => {
  it.each(SHAPES)('%s: city and category appear once', async (_s, ent, city, cat) => {
    feeds.photoHeader = photo; feeds.mobile = mobile;
    await renderPage({ bio: '', ...ent } as never);
    const header = document.querySelector('header') as HTMLElement;
    const text = header.textContent ?? '';
    if (city) expect(text.split(city).length - 1).toBe(1);
    if (cat) expect(text.split(cat).length - 1).toBe(1);
    if (city && cat) expect(text).toContain(`${city} \u00b7 ${cat}`);
  });
});

describe.each(layouts)('%s, with a bio, visitor', (_n, photo, mobile) => {
  it.each(['short bio here', LONG_BIO])('eyebrow stays and bio shown (%#)', async (bio) => {
    feeds.photoHeader = photo; feeds.mobile = mobile;
    await renderPage({ bio, organisation_category: 'Promoter' } as never);
    const text = (document.querySelector('header') as HTMLElement).textContent ?? '';
    // Photo header: white line is City \u00b7 Category; the other layouts keep the eyebrow.
    expect(text).toContain(photo ? 'London \u00b7 Promoter' : 'Promoter \u00b7 London');
    expect(screen.getAllByTestId(mobile === false ? 'hero-bio-desktop' : 'hero-bio').length).toBe(1);
  });
});

describe.each(layouts)('%s, empty bio, owner', (_n, photo, mobile) => {
  it('no fallback line under the name', async () => {
    feeds.photoHeader = photo; feeds.mobile = mobile;
    await renderPage({ bio: '', organisation_category: 'Promoter' } as never, 'owner');
    await waitFor(() => expect(document.querySelector('[data-eip-pencil]')).toBeTruthy(), { timeout: 3000 });
    expect(screen.queryByTestId('hero-bio')).toBeNull();
    expect(screen.queryByTestId('hero-bio-desktop')).toBeNull();
    expect(count('London \u00b7 Promoter')).toBe(0);
  });
});

describe('phone look class on the article (flag, not useIsMobile)', () => {
  it.each([[true, true], [false, false]])('flag %s, useIsMobile false: org-look %s', async (flag, has) => {
    feeds.photoHeader = flag; feeds.mobile = false;
    await renderPage();
    const article = document.querySelector('article') as HTMLElement;
    expect(article.classList.contains('org-look')).toBe(has);
  });
});
