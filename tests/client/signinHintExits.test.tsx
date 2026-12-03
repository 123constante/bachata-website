// @vitest-environment jsdom
/**
 * signin-hint PR2: the two exits.
 *  - /auth already signed in with returnTo = an event subdomain URL: flag on, a full-page
 *    assign back to the event; an unsafe URL or flag off: today's in-app navigate.
 *  - /account for an organiser: flag on, ONE navigation straight to the final area (P3 home
 *    while P3 is live); flag off, the old /account/o hop. ?legacy=1 still reaches R1.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { useEffect } from 'react';
import { makeBackend, ROW_SHAPES, type Backend } from '../../src/pages/__tests__/helpers/dancerBackend';

const over = vi.hoisted(() => ({ v: {} as Record<string, boolean> }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig<typeof import('@/lib/featureFlags')>()).flags as Record<string, unknown>;
  return {
    ...(await orig<typeof import('@/lib/featureFlags')>()),
    flags: new Proxy(real, { get: (t, k: string) => (k in over.v ? over.v[k] : t[k]) }),
  };
});
const h = vi.hoisted(() => ({ backend: null as unknown as { client: unknown } }));
vi.mock('@/integrations/supabase/client', () => ({
  get supabase() {
    return h.backend.client;
  },
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => h.backend.client }));
const me = vi.hoisted(() => ({ signedIn: true }));
vi.mock('@/hooks/useAuth', async (orig) => ({
  ...(await orig<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: me.signedIn ? { id: 'u1', email: 'ana@example.com', is_anonymous: false } : null, session: null, isLoading: false, authStatus: 'ready' }),
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/components/ui/city-picker', () => ({ CityPicker: () => <div /> }));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));

import Auth, { eventExit } from '@/pages/Auth';
import { legacyWindowOpen } from '@/lib/organiserAreaHome';
import { londonTodayKey } from '@/lib/londonDate';
import { AccountScreen } from '@/pages/Account';

const LUX = 'https://bachataluxlounge.bachatacalendar.co.uk/?occurrenceId=369b2eea-fca3-4495-8d02-e46c46935f64';
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

let navs: string[] = [];
function Landed() {
  const l = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== 'POP') navs.push(`${l.pathname}${l.search}`);
  }, [l.pathname, l.search, type]);
  return <div data-testid="landed">{`${l.pathname}${l.search}`}</div>;
}

beforeEach(() => {
  navs = [];
  over.v = {};
  me.signedIn = true;
  h.backend = makeBackend({ row: ROW_SHAPES[1].row, organisers: 0, requests: [] }) as Backend;
  try { window.sessionStorage.clear(); } catch { /* jsdom */ }
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const renderAuth = (url: string) =>
  render(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route path="*" element={<Landed />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('/auth already signed in, returnTo = event URL', () => {
  it('flag on, valid event URL: assigns the event URL (no in-app navigate)', async () => {
    over.v = { signinHint: true, organiserSelfServe: true };
    const assign = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    renderAuth(`/auth?mode=signin&returnTo=${encodeURIComponent(LUX)}`);
    await waitFor(() => expect(assign).toHaveBeenCalledWith(LUX));
    expect(navs).toEqual([]);
  });

  it('flag on, assign throws: falls back to in-app home', async () => {
    over.v = { signinHint: true, organiserSelfServe: true };
    vi.spyOn(eventExit, 'assign').mockImplementation(() => { throw new Error('blocked'); });
    renderAuth(`/auth?mode=signin&returnTo=${encodeURIComponent(LUX)}`);
    expect((await screen.findByTestId('landed')).textContent).toBe('/');
  });

  it.each([
    'https://x.bachatacalendar.co.uk.evil.com/',
    'https://evil.com@bachataluxlounge.bachatacalendar.co.uk/',
    'javascript:alert(1)',
    'https://www.bachatacalendar.co.uk/',
  ])('flag on, unsafe %s: never assigned, today’s landing', async (bad) => {
    over.v = { signinHint: true, organiserSelfServe: true };
    const assign = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    renderAuth(`/auth?mode=signin&returnTo=${encodeURIComponent(bad)}`);
    expect((await screen.findByTestId('landed')).textContent).toBe('/account/continue');
    expect(assign).not.toHaveBeenCalled();
  });

  it('flag on, relative returnTo: today’s navigate', async () => {
    over.v = { signinHint: true, organiserSelfServe: true };
    const assign = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    renderAuth(`/auth?mode=signin&returnTo=${encodeURIComponent('/event/abc')}`);
    expect((await screen.findByTestId('landed')).textContent).toBe('/event/abc');
    expect(assign).not.toHaveBeenCalled();
  });

  it('flag off, valid event URL: today’s behaviour (dropped, signed-in landing)', async () => {
    over.v = { signinHint: false, organiserSelfServe: true };
    const assign = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    renderAuth(`/auth?mode=signin&returnTo=${encodeURIComponent(LUX)}`);
    expect((await screen.findByTestId('landed')).textContent).toBe('/account/continue');
    expect(assign).not.toHaveBeenCalled();
  });
});

describe('/auth signed out, returnTo = event URL', () => {
  it('flag on: Continue browsing goes back to the event', async () => {
    over.v = { signinHint: true, organiserSelfServe: true };
    me.signedIn = false;
    const assign = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    renderAuth(`/auth?mode=signin&returnTo=${encodeURIComponent(LUX)}`);
    const browse = await screen.findAllByRole('button', { name: /Continue browsing/ });
    browse[0].click();
    expect(assign).toHaveBeenCalledWith(LUX);
  });
});

const renderAccount = (url: string) =>
  render(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/account" element={<AccountScreen />} />
          <Route path="*" element={<Landed />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const P3_LIVE = { organiserP3: true, organiserSelfServe: true };

// [shape, organisers, open requests, flags, url, final path, navigations]
const ACCOUNT_ROWS: [string, number, number, Record<string, boolean>, string, string | null, number][] = [
  ['organiser, flag on, P3 live', 1, 0, { ...P3_LIVE, signinHint: true }, '/account', '/account/p3', 1],
  ['open request, flag on, P3 live', 0, 1, { ...P3_LIVE, signinHint: true }, '/account', '/account/p3', 1],
  ['organiser, flag on, P3 off', 1, 0, { organiserP3: false, organiserSelfServe: true, signinHint: true }, '/account', '/account/o', 1],
  ['organiser, flag on, ?o= kept', 1, 0, { ...P3_LIVE, signinHint: true }, '/account?o=org1', '/account/p3?o=org1', 1],
  ['organiser, flag off, P3 live (old R1 hop)', 1, 0, { ...P3_LIVE, signinHint: false }, '/account', '/account/o', 1],
  ['dancer, flag on: stays on /account', 0, 0, { ...P3_LIVE, signinHint: true }, '/account', null, 0],
  ['teacher with no organiser page, flag on: stays', 0, 0, { ...P3_LIVE, signinHint: true }, '/account', null, 0],
];

describe('/account organiser landing', () => {
  it.each(ACCOUNT_ROWS)('%s', async (_name, organisers, open, flagsOn, url, final, count) => {
    over.v = flagsOn;
    h.backend = makeBackend({ row: ROW_SHAPES[1].row, organisers, requests: Array.from({ length: open }, () => ({ status: 'open' })) }) as Backend;
    renderAccount(url);
    if (final) {
      expect((await screen.findByTestId('landed')).textContent).toBe(final);
    } else {
      expect(await screen.findByTestId('account-areas-row')).toBeTruthy();
      expect(screen.queryByTestId('landed')).toBeNull();
    }
    expect(navs.length).toBe(count);
  });

  // The old area is honoured only until LEGACY_UNTIL; after that P3 wins, as OrganiserRoutes decides.
  const legacyTo = (q = '') => (legacyWindowOpen(londonTodayKey()) ? `/account/o${q}` : '/account/p3');

  it('flag on, an old organiser link with ?legacy=1 reaches R1 home in one navigation', async () => {
    over.v = { ...P3_LIVE, signinHint: true };
    h.backend = makeBackend({ row: ROW_SHAPES[1].row, organisers: 1, requests: [] }) as Backend;
    renderAccount('/account?o=org1&legacy=1');
    const open = legacyWindowOpen(londonTodayKey());
    expect((await screen.findByTestId('landed')).textContent).toBe(open ? '/account/o?o=org1&legacy=1' : '/account/p3?o=org1');
    expect(navs.length).toBe(1);
  });

  it('flag on, a tab that chose the old area (sticky) still gets R1 home', async () => {
    over.v = { ...P3_LIVE, signinHint: true };
    window.sessionStorage.setItem('organiser.legacyArea', '1');
    h.backend = makeBackend({ row: ROW_SHAPES[1].row, organisers: 1, requests: [] }) as Backend;
    renderAccount('/account');
    expect((await screen.findByTestId('landed')).textContent).toBe(legacyTo());
  });
});
