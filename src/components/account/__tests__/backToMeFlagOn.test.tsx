// @vitest-environment jsdom
// Flag dancerBackToMe ON: the five paths, the fallback for non-dancers, Your areas, Settings, My attendance.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const s = vi.hoisted(() => ({ user: { id: 'u1' } as { id: string } | null, orgs: 0, fail: false }));
vi.mock('@/lib/featureFlags', async (orig) => ({ ...(await orig<typeof import('@/lib/featureFlags')>()), flags: { ...(await orig<typeof import('@/lib/featureFlags')>()).flags, dancerBackToMe: true } }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: s.user, session: s.user ? {} : null, isLoading: false, authStatus: 'ready', signOut: vi.fn() }),
}));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  organiserHomeQueryKey: (id?: string) => ['organiser-home', id],
  fetchOrganiserHome: async () => {
    if (s.fail) throw new Error('boom');
    return { organisers: Array.from({ length: s.orgs }, (_, i) => ({ id: i })) };
  },
}));

import GlobalLayout from '@/components/layout/GlobalLayout';
import { AreaFrame } from '@/modules/areas/shared/AreaFrame';
import { QuietSignOut, AccountSettingsScreen } from '@/pages/AccountSettings';
import { BACK_TO_ME_PATHS } from '@/lib/accountRouting';

const wrap = (at: string, ui: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => { s.user = { id: 'u1' }; s.orgs = 0; s.fail = false; });
afterEach(cleanup);

describe('flag ON: GlobalLayout on each of the five paths', () => {
  it.each(BACK_TO_ME_PATHS.map((p) => [p]))('%s: dancer sees Back to Me and no chevron', async (path) => {
    wrap(path, <GlobalLayout breadcrumbs={[]} backHref="/app/home">x</GlobalLayout>);
    expect(await screen.findByTestId('back-to-me')).toBeTruthy();
    expect(screen.queryByLabelText('Back')).toBeNull();
  });
  it.each([
    ['organiser-only', () => { s.orgs = 2; }],
    ['signed out', () => { s.user = null; }],
    ['read failed', () => { s.fail = true; }],
  ] as const)('%s keeps the back control', async (_n, setup) => {
    setup();
    wrap('/account/attendance', <GlobalLayout breadcrumbs={[]} backHref="/app/home">x</GlobalLayout>);
    expect(await screen.findByLabelText('Back')).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId('back-to-me')).toBeNull());
    expect(screen.getByLabelText('Back')).toBeTruthy();
  });
});

describe('flag ON: Your areas (AreaFrame)', () => {
  it('dancer sees Back to Me instead of the Account link', async () => {
    wrap('/account/areas', <AreaFrame title="Your areas" back={{ to: '/account', label: 'Account' }}>x</AreaFrame>);
    expect(await screen.findByTestId('back-to-me')).toBeTruthy();
    expect(screen.queryByTestId('area-back')).toBeNull();
  });
  it('organiser-only keeps the Account link', async () => {
    s.orgs = 1;
    wrap('/account/areas', <AreaFrame title="Your areas" back={{ to: '/account', label: 'Account' }}>x</AreaFrame>);
    expect(await screen.findByTestId('area-back')).toBeTruthy();
    expect(screen.queryByTestId('back-to-me')).toBeNull();
  });
});

describe('flag ON: Settings foot and My attendance', () => {
  it('Sign out is the 44px button', () => {
    wrap('/account/settings', <QuietSignOut />);
    expect(screen.getByTestId('settings-signout').className).toContain('min-h-[44px]');
    expect(screen.getByTestId('settings-signout').className).toMatch(/border/);
  });
});

describe('flag ON: Settings opened from the app (?from=app)', () => {
  const at = '/account/settings?from=app';
  it('dancer-only sees Back to Me and not Back to Options', async () => {
    wrap(at, <AccountSettingsScreen view="delete" />);
    expect(await screen.findByTestId('back-to-me')).toBeTruthy();
    expect(screen.queryByTestId('settings-back-to-options')).toBeNull();
  });
  it('dual-role person (dancer + organiser) still has a back control', async () => {
    s.orgs = 1;
    wrap(at, <AccountSettingsScreen view="delete" />);
    expect(await screen.findByTestId('settings-back-to-options')).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId('back-to-me')).toBeNull());
    expect(screen.getByTestId('settings-back-to-options')).toBeTruthy();
  });
});

// Source-level guards (full-page renders need the whole settings/going mock stack; NOT a render test).
import { readFileSync } from 'node:fs';
describe('flag ON: page wiring (source guard)', () => {
  it('Settings hides "Back to Options" behind the flag', () => {
    expect(readFileSync('src/pages/AccountSettings.tsx', 'utf8')).toMatch(/flags\.dancerBackToMe \? <Suspense fallback=\{null\}><UnlessBackToMe>/);
  });
  it('My attendance heading is "My attendance" with the flag on', () => {
    expect(readFileSync('src/pages/MyAttendance.tsx', 'utf8')).toMatch(/flags\.dancerBackToMe \? 'My attendance'/);
  });
});
