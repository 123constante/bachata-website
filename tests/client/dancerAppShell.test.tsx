// @vitest-environment jsdom
/**
 * The dancer app's routes, gate and RedirectIfAllowed, through renderInShell
 * (the same util every wave-2 test uses). Table-driven:
 * - reachability: every route renders inside the shell for an allowed,
 *   complete person; /app redirects to /app/home; an unknown /app path too;
 * - gate matrix: signed out (NO gate request, bounced to /auth by AuthGuard),
 *   closed + unlisted, listed, open, error;
 * - RedirectIfAllowed matrix on /account, /account/dancer, /finish-profile:
 *   allowed complete -> /app/home, incomplete -> /app/welcome, organiser-type
 *   or open request or old organiser link -> the page (which sends them on),
 *   failed reads -> Try again, still deciding -> the ONE loading screen;
 * - funnel events are never sent for a signed-out visitor.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';

vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));

import { rememberHomeShape } from '@/lib/profileHomeShape';
import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { FAKE_USER_ID } from '@/modules/dancer-app/api/fixtures';
import { clearSetupMarker, writeSetupMarker } from '@/modules/setup-profile/setupMarker';
import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { DANCER_ROUTES, DANCER_TABS, activeTabFor } from '@/modules/dancer-app/shell/routes';
import { DANCER_SCREENS } from '@/modules/dancer-app/shell/DancerAppRoutes';
import { setDancerAnalyticsUser, trackDancerEvent } from '@/modules/dancer-app/analytics/events';
import { allowedRedirectTarget } from '@/modules/dancer-app/gate/redirectModel';

afterEach(() => {
  cleanup();
  resetShell();
  delete (window as { dataLayer?: unknown }).dataLayer;
});

const gateCalls = (b: ReturnType<typeof createFakeBackend>) => b.calls.filter((c) => c.fn === 'fetchGate').length;

describe('route table', () => {
  it('is exactly the INTERFACE section 5 list, each with a screen', () => {
    expect(DANCER_ROUTES.map((r) => r.path)).toEqual([
      '/app/welcome',
      '/app/home',
      '/app/nights',
      '/app/me',
      '/app/me/edit',
      '/app/me/photo',
      '/app/page',
      '/app/options',
      '/app/tickets',
    ]);
    for (const r of DANCER_ROUTES) expect(DANCER_SCREENS[r.id], r.id).toBeTruthy();
  });

  it.each([
    ['/app/home', 'home'],
    ['/app/nights', 'nights'],
    ['/app/me', 'me'],
    ['/app/me/edit', 'me'],
    ['/app/me/photo', 'me'],
    ['/app/options', 'options'],
    ['/app/welcome', null],
    ['/APP/Home/', 'home'],
  ])('active tab for %s is %s', (path, tab) => {
    expect(activeTabFor(path)).toBe(tab);
  });
});

describe('reachability: an allowed, complete person reaches every route inside the shell', () => {
  // /app/tickets is flag-gated (publicTicketing, OFF here): tests/client/dancerTicketsTab.test.tsx walks it.
  it.each(DANCER_ROUTES.filter((r) => r.id !== 'tickets').map((r) => [r.path, r.id] as const))('%s', async (path, id) => {
    const { location } = renderInShell({ path });
    expect(await screen.findByTestId(`dancer-screen-${id}`)).toBeTruthy();
    expect(screen.getByTestId('dancer-app-shell').getAttribute('data-profile')).toBe('dancer');
    // H5: /app/welcome keeps the setup frame until the profile read says the required steps are done.
    await waitFor(() => expect(screen.getByTestId('dancer-app-shell').getAttribute('data-chrome')).toBe('full'));
    // D120/D131: the "Bachata Calendar" home link is the one way to "/"; there is no Events button.
    expect(screen.getByTestId('site-home-link').getAttribute('href')).toBe('/');
    expect(screen.getByTestId('site-home-link').textContent).toBe('Bachata Calendar');
    expect(screen.queryByTestId('dancer-app-events')).toBeNull();
    expect(screen.getByTestId('dancer-app-type-label').textContent).toBe('Dancer');
    expect(DANCER_TABS.map((t) => screen.getByTestId(`dancer-app-tab-${t.id}`).getAttribute('href'))).toEqual(DANCER_TABS.map((t) => t.path));
    const current = DANCER_TABS.filter((t) => screen.getByTestId(`dancer-app-tab-${t.id}`).getAttribute('aria-current') === 'page');
    expect(current.map((t) => t.id)).toEqual(activeTabFor(path) ? [activeTabFor(path)] : []);
    expect(location()).toBe(path);
  });

  it.each(['/app', '/app/', '/app/not-a-screen'])('%s -> /app/home', async (path) => {
    const { location } = renderInShell({ path });
    expect(await screen.findByTestId('dancer-screen-home')).toBeTruthy();
    expect(location()).toBe('/app/home');
  });

  it('marks every /app page noindex', async () => {
    renderInShell({ path: '/app/me' });
    await screen.findByTestId('dancer-screen-me');
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex,nofollow');
  });
});

describe('gate matrix on /app/home', () => {
  it('signed out: NO gate request, bounced to /auth with returnTo', async () => {
    const backend = createFakeBackend({ gate: { open: true, allowed: true } });
    const { location } = renderInShell({ path: '/app/home', auth: 'signed-out', backend });
    await waitFor(() => expect(location()).toMatch(/^\/auth\?/));
    expect(location()).toContain(`returnTo=${encodeURIComponent('/app/home')}`);
    expect(gateCalls(backend)).toBe(0);
    expect(backend.calls).toEqual([]);
    expect(screen.queryByTestId('dancer-app-shell')).toBeNull();
  });

  it.each([
    ['closed + unlisted', { open: false, allowed: false }, '/account'],
    ['closed + listed', { open: false, allowed: true }, '/app/home'],
    ['open', { open: true, allowed: true }, '/app/home'],
  ])('%s -> %s', async (_label, gate, expected) => {
    const backend = createFakeBackend({ gate });
    const { location } = renderInShell({ path: '/app/home', backend });
    await waitFor(() => expect(location()).toBe(expected));
    if (expected === '/account') {
      expect(await screen.findByTestId('today-account')).toBeTruthy();
      expect(screen.queryByTestId('dancer-app-shell')).toBeNull();
    } else {
      expect(await screen.findByTestId('dancer-screen-home')).toBeTruthy();
    }
    expect(gateCalls(backend)).toBe(1);
  });

  it('gate error (every attempt fails): stays CLOSED, keeps the address, offers Try again', async () => {
    const backend = createFakeBackend({ gate: { open: true, allowed: true } });
    backend.fetchGate = () => Promise.reject(new Error('network down'));
    const { location } = renderInShell({ path: '/app/home', backend });
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(location()).toBe('/app/home');
    expect(screen.queryByTestId('dancer-app-shell')).toBeNull();
  });

  it('gate error: Try again shows and never loops; Try again asks once more and goes Home', async () => {
    const backend = createFakeBackend({ gate: { open: true, allowed: true } });
    const real = backend.fetchGate;
    let reads = 0;
    backend.fetchGate = () => { reads += 1; return Promise.reject(new Error('network down')); };
    const { location } = renderInShell({ path: '/app/home', backend });
    expect(await screen.findByText('We could not load this')).toBeTruthy();
    const settled = reads;
    await new Promise((r) => setTimeout(r, 80));
    expect(reads).toBe(settled);
    expect(location()).toBe('/app/home');
    expect(screen.queryByTestId('today-account')).toBeNull();
    backend.fetchGate = real;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(location()).toBe('/app/home'));
  });

  it('gate loading for an account known as a dancer: the /account loading shape, in the real shell', async () => {
    rememberHomeShape(FAKE_USER_ID, 'dancer');
    const backend = createFakeBackend();
    backend.fetchGate = () => new Promise(() => {});
    const { container } = renderInShell({ path: '/app/home', backend });
    expect(await screen.findByTestId('dancer-app-shell')).toBeTruthy();
    expect(container.querySelector('.pl-dancer')).toBeTruthy();
    localStorage.clear();
  });

  it('one failed gate read is retried once; a recovered read lets the person in', async () => {
    const backend = createFakeBackend({ gate: { open: false, allowed: true } });
    backend.failNextWith('unknown');
    const { location } = renderInShell({ path: '/app/home', backend });
    expect(await screen.findByTestId('dancer-screen-home')).toBeTruthy();
    expect(gateCalls(backend)).toBe(2);
    expect(location()).toBe('/app/home');
  });

  it('gate loading: no shell, no screen (a quiet placeholder)', async () => {
    const backend = createFakeBackend();
    backend.fetchGate = () => new Promise(() => {});
    renderInShell({ path: '/app/home', backend });
    expect(await screen.findByTestId('dancer-app-gate-loading')).toBeTruthy();
    expect(screen.queryByTestId('dancer-app-shell')).toBeNull();
  });
});

describe('RedirectIfAllowed on today\'s account pages', () => {
  const pages = [
    ['/account', 'account'],
    ['/account/dancer', 'account-dancer'],
    ['/finish-profile', 'finish-profile'],
  ] as const;

  describe.each(pages)('%s', (path, stub) => {
    it('signed out: today\'s page, NO gate request', async () => {
      const backend = createFakeBackend({ gate: { open: true, allowed: true } });
      const { location } = renderInShell({ path, auth: 'signed-out', backend });
      expect(await screen.findByTestId(`today-${stub}`)).toBeTruthy();
      await new Promise((r) => setTimeout(r, 20));
      expect(location()).toBe(path);
      expect(backend.calls).toEqual([]);
    });

    it('closed + unlisted: today\'s page', async () => {
      const backend = createFakeBackend({ gate: { open: false, allowed: false } });
      const { location } = renderInShell({ path, backend });
      expect(await screen.findByTestId(`today-${stub}`)).toBeTruthy();
      await waitFor(() => expect(gateCalls(backend)).toBe(1));
      await new Promise((r) => setTimeout(r, 20));
      expect(location()).toBe(path);
    });

    it('gate error (every attempt fails): Try again, never the old page (/finish-profile draws as today)', async () => {
      const backend = createFakeBackend({ gate: { open: true, allowed: true } });
      let attempts = 0;
      backend.fetchGate = () => {
        attempts += 1;
        return Promise.reject(new Error('network down'));
      };
      const { location } = renderInShell({ path, backend });
      await waitFor(() => expect(attempts).toBe(2));
      await new Promise((r) => setTimeout(r, 30));
      expect(location()).toBe(path);
      const old = path === '/finish-profile';
      expect(Boolean(screen.queryByTestId(`today-${stub}`))).toBe(old);
      expect(Boolean(screen.queryByText('We could not load this'))).toBe(!old);
    });

    it('gate loading: the loading screen, not the old page (never blank)', async () => {
      const backend = createFakeBackend();
      backend.fetchGate = () => new Promise(() => {});
      const { location } = renderInShell({ path, backend });
      expect(await screen.findByTestId('profile-loading')).toBeTruthy();
      await new Promise((r) => setTimeout(r, 30));
      expect(screen.getByTestId('profile-loading')).toBeTruthy();
      expect(screen.queryByTestId(`today-${stub}`)).toBeNull();
      expect(location()).toBe(path);
    });

    it.each([
      ['listed, complete', { open: false, allowed: true }, 'fourFieldComplete', '/app/home'],
      ['open, complete', { open: true, allowed: true }, 'fourFieldComplete', '/app/home'],
      ['listed, incomplete', { open: false, allowed: true }, 'nameCityOnly', '/app/welcome'],
      ['listed, empty stub', { open: false, allowed: true }, 'emptyStub', '/app/welcome'],
    ] as const)('%s -> %s', async (_l, gate, shape, target) => {
      const { location } = renderInShell({ path, backend: { gate, shape } });
      await waitFor(() => expect(location()).toBe(target));
    });

    it.each([
      // /account draws: the page under the loading screen (it sends them on), Try again, or loading only.
      ['organiser', { organisers: 1 }, 'leaving'],
      ['open access request', { openRequests: 1 }, 'leaving'],
      ['organiser read failed', { organisers: 'fail' as const }, 'failed'],
      ['requests read failed', { openRequests: 'fail' as const }, 'failed'],
      ['organiser read still loading', { organisers: 'pending' as const }, 'loading'],
    ])('allowed but %s: /account/dancer opens the app (it IS the dancer side); the others are not redirected here', async (_l, extra, drawn) => {
      const backend = createFakeBackend({ gate: { open: true, allowed: true } });
      const { location } = renderInShell({ path, backend, ...extra });
      await waitFor(() => expect(gateCalls(backend)).toBe(1));
      if (path === '/account/dancer') {
        // Owner report 2026-10-15: an organiser's "Your dancer profile" kept them on the old home.
        await waitFor(() => expect(location()).toBe('/app/home'));
        return;
      }
      await new Promise((r) => setTimeout(r, 30));
      expect(location()).toBe(path);
      const resolve = path === '/account';
      expect(Boolean(screen.queryByTestId(`today-${stub}`))).toBe(resolve ? drawn === 'leaving' : drawn !== 'loading');
      expect(Boolean(screen.queryByTestId('profile-loading'))).toBe(resolve || drawn === 'loading');
      expect(Boolean(screen.queryByText('We could not load this'))).toBe(resolve && drawn === 'failed');
    });

    it.each([
      ['profile check loading', 'loading' as const],
      ['no persona', 'no_profile' as const],
      ['profile check error', 'error' as const],
    ])('allowed but %s: stays on today\'s page', async (_l, profileGate) => {
      const { location } = renderInShell({ path, backend: { gate: { open: true, allowed: true } }, profileGate });
      await new Promise((r) => setTimeout(r, 30));
      expect(location()).toBe(path);
    });
  });

  it('an old organiser link (/account?add=1) is never redirected, even for an allowed non-organiser', async () => {
    const { location } = renderInShell({ path: '/account?add=1', backend: { gate: { open: true, allowed: true } } });
    await new Promise((r) => setTimeout(r, 30));
    expect(location()).toBe('/account?add=1');
  });

  // P491 walk bug: after "Set up my profile" the profile reads incomplete (then complete); the gate must leave
  // /finish-profile alone so the poster questions and "You're in" can show there.
  describe('a person who tapped "Set up my profile"', () => {
    afterEach(() => clearSetupMarker(FAKE_USER_ID));

    it.each([
      ['incomplete', 'nameCityOnly'],
      ['complete', 'fourFieldComplete'],
    ] as const)('%s: stays on /finish-profile', async (_l, shape) => {
      writeSetupMarker(FAKE_USER_ID, 'create');
      const backend = createFakeBackend({ gate: { open: true, allowed: true }, shape });
      const { location } = renderInShell({ path: '/finish-profile', backend });
      await waitFor(() => expect(gateCalls(backend)).toBe(1));
      await new Promise((r) => setTimeout(r, 100));
      expect(location()).toBe('/finish-profile');
      expect(screen.getByTestId('today-finish-profile')).toBeTruthy();
    });

    it('/account still sends them into the app', async () => {
      writeSetupMarker(FAKE_USER_ID, 'create');
      const { location } = renderInShell({ path: '/account', backend: { gate: { open: true, allowed: true }, shape: 'nameCityOnly' } });
      await waitFor(() => expect(location()).toBe('/app/welcome'));
    });
  });
});

describe('allowedRedirectTarget (the decision, as a table)', () => {
  const base = { legacyParams: false, organiserCount: 0, openRequestCount: 0, profile: 'complete' as const };
  it.each([
    ['complete non-organiser', base, '/app/home'],
    ['incomplete', { ...base, profile: 'incomplete' as const }, '/app/welcome'],
    ['no_profile', { ...base, profile: 'no_profile' as const }, null],
    ['error', { ...base, profile: 'error' as const }, null],
    ['loading', { ...base, profile: 'loading' as const }, null],
    ['no profile context', { ...base, profile: null }, null],
    ['organiser', { ...base, organiserCount: 2 }, null],
    ['open request', { ...base, openRequestCount: 1 }, null],
    ['legacy link', { ...base, legacyParams: true }, null],
    ['organiser read failed', { ...base, organiserCount: null }, null],
    ['requests read failed', { ...base, openRequestCount: null }, null],
    ['organiser read loading', { ...base, organiserCount: undefined }, null],
  ])('%s -> %s', (_l, facts, target) => {
    expect(allowedRedirectTarget(facts)).toBe(target);
  });
});

describe('funnel events', () => {
  it('trackDancerEvent sends nothing for a signed-out visitor', () => {
    window.dataLayer = [];
    setDancerAnalyticsUser(null);
    expect(trackDancerEvent('dancer_app_entered', { source: 'test' })).toBe(false);
    expect(window.dataLayer).toEqual([]);
  });

  it('sends through trackAnalyticsEvent once the shell publishes a signed-in person', async () => {
    window.dataLayer = [];
    renderInShell({ path: '/app/home' });
    await screen.findByTestId('dancer-screen-home');
    expect(trackDancerEvent('onboarding_step', { step: 'photo' })).toBe(true);
    expect(window.dataLayer).toEqual([{ event: 'onboarding_step', step: 'photo' }]);
  });

  it('a signed-out render of /app publishes nobody', async () => {
    window.dataLayer = [];
    const { location } = renderInShell({ path: '/app/home', auth: 'signed-out' });
    await waitFor(() => expect(location()).toMatch(/^\/auth/));
    expect(trackDancerEvent('feedback_sent', {})).toBe(false);
    expect(window.dataLayer).toEqual([]);
  });
});

describe('the "Dancer" label in the bar (owner 2026-12-28)', () => {
  it('hides at 320 wide only, in the bar only, so the logo shows whole', () => {
    const css = readFileSync(path.resolve(__dirname, '../../src/modules/dancer-app/theme/dancer.css'), 'utf8').replace(/\r\n/g, '\n');
    expect(css).toMatch(/@media \(max-width: 340px\) \{\n {2}\[data-profile="dancer"\] \.da-header \.da-type-label \{ display: none; \}\n\}/);
    expect(css.match(/display: none/g)).toHaveLength(1);
  });
  it('is drawn inside the bar the rule names', async () => {
    renderInShell({ path: '/app/home' });
    const label = await screen.findByTestId('dancer-app-type-label');
    expect(label.className).toBe('da-type-label');
    expect(label.closest('.da-header')).toBeTruthy();
    expect(label.closest('[data-profile="dancer"]')).toBeTruthy();
  });
});
