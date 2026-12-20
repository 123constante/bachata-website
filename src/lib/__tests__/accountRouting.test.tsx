// @vitest-environment jsdom
/**
 * Where the signed-in account icon goes: ONE mapping (lib/accountRouting).
 * The icon always opens /account; /account asks accountHome() and either shows
 * the dancer home or replaces itself with the organiser home. Before
 * 2026-10-11 the icon went straight to /account/o, the organiser area, for
 * everyone -- a dancer landed on organiser onboarding.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ value: { user: { id: 'me' } as unknown, isLoading: false, authStatus: 'ready' } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth.value }));
const flags = vi.hoisted(() => ({ organiserSelfServe: true, searchV5: true, rafflesPage: false }));
vi.mock('@/lib/featureFlags', () => ({ flags }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/components/search/HeaderSearch', () => ({ HeaderSearch: () => null }));
vi.mock('@/components/search/SearchTrigger', () => ({ SearchTrigger: () => null }));

import { GlobalHeader } from '@/components/GlobalHeader';
import {
  ACCOUNT_HOME_PATH,
  CONTINUE_AS_PATH,
  DANCER_HOME_PATH,
  ORGANISER_HOME_PATH,
  accountHome,
  dancerGate,
  isDancerGatedPath,
  isDancerGatedTarget,
  type DancerGateStatus,
  isAccountPath,
  isLegacyAccountLink,
  type AccountFacts,
  type AccountHome,
} from '@/lib/accountRouting';
import { ORG_PATHS } from '@/modules/organiser/shell/paths';
import { landingPathAfterAuth } from '@/lib/auth-otp-routing';
import { notNowTarget } from '@/modules/dancer-app/shell/focusChrome';

beforeEach(() => {
  auth.value = { user: { id: 'me' }, isLoading: false, authStatus: 'ready' };
});
afterEach(cleanup);

const F = (o: Partial<AccountFacts>): AccountFacts => ({ legacyParams: false, organiserCount: 0, openRequestCount: 0, ...o });

describe.each([
  ['no organiser, no request (a dancer)', F({}), 'dancer'],
  ['one organiser', F({ organiserCount: 1 }), 'organiser'],
  ['three organisers', F({ organiserCount: 3 }), 'organiser'],
  ['no organiser, an open access request', F({ openRequestCount: 1 }), 'organiser'],
  ['organiser read still loading', F({ organiserCount: undefined }), 'loading'],
  ['request read still loading, no organiser', F({ openRequestCount: undefined }), 'loading'],
  ['request read still loading, has organisers: no wait', F({ organiserCount: 2, openRequestCount: undefined }), 'organiser'],
  ['organiser read failed: cannot prove organiser', F({ organiserCount: null }), 'dancer'],
  ['request read failed, has an organiser', F({ organiserCount: 2, openRequestCount: null }), 'organiser'],
  ['old /account link with a query, still loading', F({ legacyParams: true, organiserCount: undefined }), 'organiser'],
] as [string, AccountFacts, AccountHome][])('accountHome: %s', (_name, facts, want) => {
  it(`-> ${want}`, () => expect(accountHome(facts)).toBe(want));
});


// Dancer first, then organiser (owner decision 2026-10-11).
describe.each([
  ['complete', 'pass'],
  ['signed_out', 'pass'],
  ['loading', 'wait'],
  ['incomplete', 'gate'],
  ['no_profile', 'gate'],
  ['error', 'gate'],
] as [DancerGateStatus, string][])('dancerGate(%s)', (status, want) => {
  it(`-> ${want}`, () => expect(dancerGate(status)).toBe(want));
});

describe.each([
  ['/account', true],
  ['/account/', true],
  ['/account/dancer', true],
  ['/account/o', true],
  ['/account/o/events/new', true],
  ['/account/o/team', true],
  ['/account/new', true],
  ['/account/series/s1', true],
  ['/account/team/o1', true],
  ['/Account/O', true],
  // W1 (Option B): the invite page asks the dancer questions inline and is open signed out, so it is never gated.
  ['/invite', false],
  ['/invite/abc', false],
  ['/account/attendance', false],
  ['/account/settings', false],
  ['/account/settings/ownership', false],
  ['/account/settings/delete', false],
  ['/account/deleted', false],
  ['/', false],
  ['/event/e1', false],
  ['/organiser/salsa-nights', false],
  ['/finish-profile', false],
  ['/parties', false],
  ['/accounting', false],
  ['/invites', false],
  // startOrganiserGate (2026-12-19): organiser self sign-up is organiser onboarding.
  ['/start-organiser', true],
  ['/start-organiser/', true],
  ['/Start-Organiser', true],
  ['/start-organisers', false],
  ['/start-organiser/x', false],
])('isDancerGatedPath(%j)', (path, want) => {
  it(`-> ${want}`, () => expect(isDancerGatedPath(path)).toBe(want));
});

describe.each([
  ['/account/o?add=1#x', true],
  ['/%61ccount/o', true],
  ['/organiser/salsa-nights?claim=1', true],
  ['/organiser/salsa-nights?x=1&claim=1#top', true],
  ['/organiser/salsa-nights', false],
  ['/organiser/salsa-nights?claim=0', false],
  ['/event/e1#level-rating', false],
  ['/event/e1?occ=2#level-rating', false],
  ['/start-organiser', true],
  ['/start-organiser?utm_source=x#top', true],
])('isDancerGatedTarget(%j)', (target, want) => {
  it(`-> ${want}`, () => expect(isDancerGatedTarget(target)).toBe(want));
});

describe.each([
  ['', '', false],
  ['?', '#', false],
  ['?utm_source=whatsapp&utm_medium=social', '', false],
  ['?fbclid=x', '', false],
  ['?gclid=x&mc_cid=y', '', false],
  ['?igsh=abc123', '', false],
  ['?si=xyz&srsltid=q', '', false],
  ['?from=email', '', true],
  ['?add=1', '', true],
  ['?o=org-1', '', true],
  ['?utm_source=x&from=email', '', true],
  ['?claim=1', '#top', true],
  ['', '#top', false],
  ['', '#main-content', false],
])('isLegacyAccountLink(%j, %j)', (search, hash, want) => {
  it(`-> ${want}`, () => expect(isLegacyAccountLink(search, hash)).toBe(want));
});

describe('paths', () => {
  it('ORGANISER_HOME_PATH is the organiser area Home (not a second copy that can drift)', () => {
    expect(ORGANISER_HOME_PATH).toBe(ORG_PATHS.home);
  });

  it('the sign-in landing is the Continue-as page, one copy of its path', () => {
    expect(landingPathAfterAuth({ organiserSelfServe: true, role: null, isSignup: false })).toBe(CONTINUE_AS_PATH);
  });

  it.each([
    ['/account', true],
    ['/account/attendance', true],
    [DANCER_HOME_PATH, true],
    ['/account/o', true],
    ['/account/o/events', true],
    ['/accounts', false],
    ['/event/x', false],
  ])('isAccountPath(%s) = %s', (p, want) => expect(isAccountPath(p)).toBe(want));
});

describe('the header account icon', () => {
  const icon = () => screen.queryByTestId('header-account-link');
  const mount = (at: string) => render(<MemoryRouter initialEntries={[at]}><GlobalHeader /></MemoryRouter>);

  it('opens /account, where the one mapping decides', () => {
    mount('/event/abc');
    expect(icon()?.getAttribute('href')).toBe(ACCOUNT_HOME_PATH);
  });

  it.each(['/account', '/account/attendance', '/account/o', '/account/o/team'])('is lit on %s', (at) => {
    mount(at);
    expect(icon()?.className).toContain('text-primary');
  });

  it('is not lit elsewhere', () => {
    mount('/parties');
    expect(icon()?.className).not.toContain('text-primary bg-primary/10');
  });

  it('is absent signed out', () => {
    auth.value = { user: null, isLoading: false, authStatus: 'ready' };
    mount('/');
    expect(icon()).toBeNull();
  });
});

// The focus frame's "Not now" never goes to a gated page (it would bounce straight back into setup).
describe('focusChrome notNowTarget', () => {
  it.each([
    ['?returnTo=%2Fstart-organiser', '/'],
    ['?returnTo=%2Faccount%2Fo', '/'],
    ['?returnTo=%2Fevent%2Fe1', '/event/e1'],
  ])('%s -> %s', (search, want) => expect(notNowTarget(search)).toBe(want));
});

// Review #789 S2: the restated dancer-app base cannot drift from the app's own constant.
describe('isSignedInOnlyTarget', () => {
  it('DANCER_APP_PREFIX is the dancer app base', async () => {
    const { DANCER_APP_PREFIX } = await import('@/lib/accountRouting');
    const { DANCER_APP_BASE } = await import('@/modules/dancer-app/shell/routes');
    expect(DANCER_APP_PREFIX).toBe(DANCER_APP_BASE);
  });
  it.each([
    ['/account/o', true],
    ['/account/settings?from=app', true],
    ['/APP/home', true],
    ['/app', true],
    ['/invite/abc', false],
    ['/organisers/x?claim=1', true],
    ['/event/abc', false],
    ['/apple', false],
    ['/', false],
    // Gated, but NOT signed-in-only: a signed-out visitor still reaches its email step.
    ['/start-organiser', false],
    ['/start-organiser/?x=1', false],
  ])('%s -> %s', async (target, expected) => {
    const { isSignedInOnlyTarget } = await import('@/lib/accountRouting');
    expect(isSignedInOnlyTarget(target)).toBe(expected);
  });
});
