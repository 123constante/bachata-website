// @vitest-environment jsdom
/**
 * Every way in for an organiser (docs/briefs/organiser-doors-entrances): switch off = main's target and label,
 * switch on = the front door. Paths are literals on purpose. Modules load afresh per switch state, because the
 * footer list and the P3 route table are built while their files load.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import type { ComponentType, ReactNode } from 'react';

const h = vi.hoisted(() => ({
  home: null as unknown,
  user: null as null | { id: string; email: string; user_metadata: Record<string, unknown> },
  authStatus: 'ready' as string,
  completion: 'complete' as string,
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, session: h.user ? {} : null, authStatus: h.authStatus, isLoading: h.authStatus === 'resolving' }) }));
vi.mock('@/modules/organiser/shared/selfServeApi', async (orig) => ({
  ...(await orig<object>()),
  fetchOrganiserHome: () => (h.home === 'fail' ? Promise.reject(new Error('down')) : h.home === 'slow' ? new Promise(() => {}) : Promise.resolve(h.home)),
}));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => (h.user ? <>{children}</> : <p>sign in first</p>) }));
vi.mock('@/modules/organiser/p3/onboarding/OnboardingFlow', () => ({ default: () => <p>old welcome</p> }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children, hero }: { children: ReactNode; hero?: unknown }) => <div data-hero={!!hero}>{children}</div> }));
vi.mock('@/integrations/supabase/client', () => {
  const q: Record<string, unknown> = {};
  for (const k of ['select', 'eq', 'in', 'is', 'not', 'order', 'limit', 'gte', 'lte', 'range']) q[k] = () => q;
  q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok);
  return { supabase: { from: () => q, rpc: async () => ({ data: [], error: null }), auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } } };
});
vi.mock('@/hooks/useProfileCompletion', async (orig) => ({ ...(await orig<object>()), useProfileCompletion: () => ({ status: h.completion, missing: [], refetch() {} }) }));
vi.mock('@/hooks/useMyDancerSummary', () => ({ useMyDancerSummary: () => ({ data: null, isLoading: false, isError: false, isSuccess: true, refetch() {} }) }));
vi.mock('@/hooks/useMyProfileVisibility', () => ({ useMyProfileVisibility: () => ({ status: 'visible' }) }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/modules/areas/home/AccountAreasRow', () => ({ AccountAreasRow: () => null }));
vi.mock('@/components/account/HideSurnameCard', () => ({ HideSurnameCard: () => null }));
vi.mock('@/components/account/profiles/signOutToHome', () => ({ useSignOutToHome: () => ({ signOutToHome: async () => 'ok', busy: false }) }));

const PAGE = { organisers: [{ id: 'o1', name: 'Ritmo', avatar_url: null, series: [] }], today: '2026-12-23' };
const NO_PAGE = { organisers: [], today: '2026-12-23' };
const WA = 'https://wa.me/447577576006?text=Hi!%20I\'d%20like%20to%20list%20my%20events%20on%20Bachata%20Calendar.';

const withSwitch = (door: boolean) => {
  vi.resetModules();
  vi.doMock('@/lib/featureFlags', async (orig) => {
    const m = await orig<typeof import('@/lib/featureFlags')>();
    return { ...m, flags: { ...m.flags, organiserDoor: door, organiserSelfServe: true, organiserP3: true } };
  });
};
function Landed() {
  const l = useLocation();
  return <p data-testid="landed" data-how={useNavigationType()}>{l.pathname + l.search}</p>;
}
const draw = (el: ReactNode, at = '/') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>{el}</MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  Object.assign(h, { home: NO_PAGE, user: { id: 'u1', email: 'a@b.c', user_metadata: {} }, authStatus: 'ready', completion: 'complete' });
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('public buttons', () => {
  const link = (name: string | RegExp) => screen.getByRole('link', { name });
  const said = (a: HTMLElement) => ({ to: a.getAttribute('href'), newTab: a.getAttribute('target') === '_blank' });

  it.each([
    [false, /^Get listed/, { to: WA, newTab: true }],
    [true, /^Add your events/, { to: '/add-events', newTab: false }],
  ])('footer, switch %s', async (door, name, want) => {
    withSwitch(door);
    const { FooterLinks } = await import('@/lib/contactLinks') as unknown as { FooterLinks: ComponentType };
    draw(<FooterLinks />);
    expect(said(link(name))).toEqual(want);
    expect(screen.queryByText(door ? 'Get listed' : 'Add your events')).toBeNull();
    expect(link('For organisers').getAttribute('href')).toBe('/for-organisers');
  });

  it.each([
    [false, /^List your night/, '/organisers'],
    [true, /^Add your events/, '/add-events'],
  ])('raffle band, switch %s', async (door, name, to) => {
    withSwitch(door);
    const { OrganiserCTA } = await import('@/components/raffles/RaffleInfoBands');
    draw(<OrganiserCTA />);
    expect(link(name).getAttribute('href')).toBe(to);
  });

  it.each([false, true])('/for-organisers, switch %s', async (door) => {
    withSwitch(door);
    const { default: Page } = await import('@/pages/ForOrganisers');
    draw(<Page />);
    if (door) expect(said(link('Add your events'))).toEqual({ to: '/add-events', newTab: false });
    else expect(screen.queryByText('Add your events')).toBeNull();
    expect(said(link(door ? 'message us on WhatsApp' : 'Message us on WhatsApp'))).toEqual({ to: WA, newTab: true });
    expect(!!screen.queryByText('Send us the details on WhatsApp and we add it to the calendar.')).toBe(!door);
    expect(link('Sign in').getAttribute('href')).toContain('/auth');
  });

  it.each([false, true])('/organisers, all three buttons, switch %s', async (door) => {
    withSwitch(door);
    const { default: Page } = await import('@/pages/Organisers');
    draw(<Page />);
    await waitFor(() => screen.getAllByText('Are you an organiser?'));
    if (door) {
      const all = screen.getAllByRole('link', { name: /Add your events/ });
      expect(all.map(said)).toEqual(Array(3).fill({ to: '/add-events', newTab: false }));
      expect(document.querySelector('a[href*="wa.me"]')).toBeNull();
    } else {
      expect(said(link(/List your night/))).toEqual({ to: WA, newTab: true });
      expect(said(link('Join as an organiser'))).toEqual({ to: WA, newTab: true });
      expect(said(link('Join'))).toEqual({ to: '/account/new', newTab: false });
    }
  });

  it.each([[false, false, WA], [false, true, '/account/new'], [true, false, '/add-events'], [true, true, '/add-events']])(
    'the shared target: switch %s, self-serve %s', async (door, selfServe, href) => {
      withSwitch(door);
      expect((await import('@/lib/getListedTarget')).getListedTarget(selfServe).href).toBe(href);
    });
});

describe('/account/p3/start', () => {
  const open = async (door: boolean, at: string) => {
    withSwitch(door);
    const { default: P3Routes } = await import('@/modules/organiser/p3/shell/P3Routes');
    draw(<Routes><Route path="/account/p3/*" element={<P3Routes />} /><Route path="*" element={<Landed />} /></Routes>, at);
  };
  const START = '/account/p3/start?at=find&utm_source=x';
  const OLD: Array<[string, () => void, string]> = [
    ['no page', () => {}, START],
    ['a page', () => { h.home = PAGE; }, START],
    ['a page named in the link', () => {}, '/account/p3/start?o=o1&at=review'],
    ['the page read failed', () => { h.home = 'fail'; }, START],
    ['the page read is slow', () => { h.home = 'slow'; }, START],
  ];
  it.each(OLD)('switch off, %s: the old screen', async (_n, set, at) => {
    set(); await open(false, at);
    await screen.findByText('old welcome');
  });
  it('switch off, signed out: sign in first', async () => {
    h.user = null; await open(false, START);
    await screen.findByText('sign in first');
  });
  it.each([['no page', false], ['signed out', true]])('switch on, %s: the door, query kept, replaced', async (_n, out) => {
    if (out) h.user = null;
    await open(true, START);
    const at = await screen.findByTestId('landed');
    expect(at.textContent).toBe('/add-events?at=find&utm_source=x');
    expect(at.dataset.how).toBe('REPLACE');
  });
  it.each(['teacher', 'dj', 'vendor'])('switch on, %s account with no page: the old screen', async (userType) => {
    h.user = { id: 'u1', email: 'a@b.c', user_metadata: { user_type: userType } };
    await open(true, START);
    await screen.findByText('old welcome');
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByTestId('landed')).toBeNull();
  });
  it.each(OLD.slice(1))('switch on, %s: never sent to set-up', async (_n, set, at) => {
    set(); await open(true, at);
    await screen.findByText('old welcome');
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByTestId('landed')).toBeNull();
  });
  it('switch on, sign-in not settled: waits', async () => {
    h.user = null; h.authStatus = 'resolving'; await open(true, START);
    await screen.findByText('sign in first');
    expect(screen.queryByTestId('landed')).toBeNull();
  });
});

describe('where a sign-in lands', () => {
  type Facts = import('@/lib/accountRouting').SidesFacts;
  const base: Facts = { organisers: [], dancer: 'complete', areaAllowed: true, dancerFace: null, organiserIntent: false, openRequestCount: 0, isAdmin: false, deletion: null };
  const org = [{ id: 'o1', name: 'Ritmo', avatar_url: null }];
  const START = '/account/p3/start';
  const welcome = (to: string) => `/app/welcome?returnTo=${encodeURIComponent(to)}`;
  // who, facts, main with P3 live, the switch on (P3 live or not)
  const WHO: Array<[string, Partial<Facts>, string, string]> = [
    ['new organiser, dancer done', { organiserIntent: true }, START, '/add-events'],
    ['new organiser, dancer unfinished', { organiserIntent: true, dancer: 'incomplete' }, welcome(START), '/add-events'],
    ['new organiser, no dancer row', { organiserIntent: true, dancer: 'no_profile' }, '/app/welcome', '/add-events'],
    ['open request, dancer done', { openRequestCount: 1 }, START, '/add-events'],
    ['open request, dancer unfinished', { openRequestCount: 1, dancer: 'incomplete' }, welcome(START), '/add-events'],
    ['one page', { organisers: org, dancer: 'no_profile', organiserIntent: true }, '/account/o', '/account/o'],
    ['dancer only', {}, '/app/home', '/app/home'],
    ['unfinished dancer only', { dancer: 'incomplete' }, '/app/welcome', '/app/welcome'],
    ['the page read failed', { organisers: null, organiserIntent: true }, '/account', '/account'],
    ['admin with no dancer row', { dancer: 'no_profile', organiserIntent: true, isAdmin: true }, '/', '/'],
  ];
  it.each(WHO)('%s', async (_n, facts, main, door) => {
    withSwitch(false);
    let m = await import('@/lib/auth-otp-routing');
    expect(m.continueAsLanding({ ...base, ...facts }, true)).toEqual({ kind: 'go', to: main });
    withSwitch(true);
    m = await import('@/lib/auth-otp-routing');
    for (const p3 of [true, false]) expect(m.continueAsLanding({ ...base, ...facts }, p3)).toEqual({ kind: 'go', to: door });
  });
  it.each<[string, Partial<Facts>]>([
    ['pages', { organisers: undefined, organiserIntent: true }],
    ['requests', { openRequestCount: undefined }],
    ['the deletion check', { deletion: 'loading', organiserIntent: true }],
  ])('switch on, %s still loading: waits', async (_n, facts) => {
    withSwitch(true);
    expect((await import('@/lib/auth-otp-routing')).continueAsLanding({ ...base, ...facts }, true)).toEqual({ kind: 'wait' });
  });
  it('the sign-up choice Organiser, every flag pair', async () => {
    const at = async (door: boolean, organiserSelfServe: boolean, organiserP3: boolean, role = 'organiser') => {
      withSwitch(door);
      return (await import('@/lib/auth-otp-routing')).landingPathAfterAuth({ organiserSelfServe, organiserP3, role, isSignup: true });
    };
    expect([await at(false, false, true), await at(false, true, false), await at(false, true, true)]).toEqual(['/', '/account/o', START]);
    expect([await at(true, false, true), await at(true, true, false), await at(true, true, true)]).toEqual(Array(3).fill('/add-events'));
    expect(await at(true, true, true, 'dancer')).toBe('/account/continue');
  });
  it('no dancer questions on the way: the older set-up addresses and an organiser sign-up, switch on only', async () => {
    const DOORS = ['/start-organiser', '/account/new', '/account/p3/start?at=find', '/account/o', '/account/p3'];
    for (const door of [false, true]) {
      withSwitch(door);
      const a = await import('@/lib/accountRouting');
      const m = await import('@/lib/auth-otp-routing');
      expect(a.ADD_EVENTS_PATH).toBe('/add-events');
      for (const d of DOORS) {
        expect([d, a.isDancerGatedTarget(d)]).toEqual([d, !door || d === '/account/o' || d === '/account/p3']);
        expect([d, m.headsForOrganiserDoor(d, false)]).toEqual([d, door]);
      }
      expect(a.isDancerGatedTarget('/account')).toBe(true);
      expect(a.isDancerGatedTarget('/account/o/complete')).toBe(true);
      expect(m.headsForOrganiserDoor(null, true)).toBe(door);
      expect(m.headsForOrganiserDoor('/parties', true)).toBe(door);
      expect(m.headsForOrganiserDoor('/invite/abc', true)).toBe(false);
      expect(m.headsForOrganiserDoor(null, false)).toBe(false);
    }
  });
});

describe('the dancer home panel', () => {
  const open = async (door: boolean, section: 'onboarding' | 'link' | 'hidden', failed = false) => {
    withSwitch(door);
    const { DancerHome } = await import('@/components/account/DancerHome');
    draw(<DancerHome organiserSection={section} organiserCheckFailed={failed} requests={[]} />);
  };
  it('switch off: the panel that opens in place', async () => {
    await open(false, 'onboarding');
    expect(screen.getByTestId('dancer-home-organise-toggle')).toBeTruthy();
    expect(screen.queryByTestId('dancer-home-organise-door')).toBeNull();
  });
  it('switch on, no page: a link to the door', async () => {
    await open(true, 'onboarding');
    const link = screen.getByTestId('dancer-home-organise-door');
    expect(link.getAttribute('href')).toBe('/add-events');
    within(link).getByText('I organise events');
    expect(screen.queryByTestId('dancer-home-organise')).toBeNull();
  });
  it.each([['a page', 'link', false], ['not known yet', 'hidden', false], ['a failed check', 'onboarding', true]] as const)('switch on, %s: no link to set-up', async (_n, section, failed) => {
    await open(true, section, failed);
    expect(document.querySelector('a[href="/add-events"]')).toBeNull();
  });
});
