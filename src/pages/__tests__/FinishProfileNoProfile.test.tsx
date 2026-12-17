// @vitest-environment jsdom
/**
 * P491 W2: /finish-profile with NO dancer profile shows the "Set up my profile" poster screens.
 * Table: each dry-run outcome x gated / not gated, plus check error, tap error, double tap,
 * a contact answer from the tap, restore with no name, and a stale `ready`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEffect, type ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ProfileCompletion } from '@/lib/profileCompletion';
import type { SetupProfileAnswer } from '@/modules/setup-profile/setupProfileApi';

const h = vi.hoisted(() => ({
  completion: null as unknown as ProfileCompletion,
  check: vi.fn(),
  run: vi.fn(),
  refetch: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ ...h.completion, refetch: h.refetch }),
  profileCompletionQueryKey: (id: string) => ['profile-completion', id],
}));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'sam@example.com', user_metadata: {} } }),
}));
vi.mock('@/lib/saveMyDancerProfile', () => ({ saveMyDancerProfile: vi.fn() }));
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/modules/setup-profile/setupProfileApi', () => ({ checkSetupProfile: h.check, runSetupProfile: h.run }));
vi.mock('@/lib/myPersona', async (orig) => ({ ...(await orig<object>()), invalidateMyPersonaCaches: vi.fn(async () => {}) }));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
  }),
}));
vi.mock('@/components/account/profiles/signOutToHome', () => ({
  SIGN_OUT_FAILED: 'Sign-out did not complete.',
  useSignOutToHome: () => ({ signOutToHome: h.signOut, busy: false }),
}));

import { FinishProfileScreen } from '../FinishProfile';
import { NO_PROFILE_CONTACT_URL } from '@/lib/profileCompletion';

let path = '';
const Probe = () => {
  const l = useLocation();
  useEffect(() => {
    path = `${l.pathname}${l.search}`;
  });
  return null;
};
const mount = (at: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[at]}>
        <Probe />
        <Routes>
          <Route path="/finish-profile" element={<FinishProfileScreen />} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const ALL = ['first_name', 'based_city_id', 'dance_role', 'avatar_url'] as const;
const ans = (o: Partial<SetupProfileAnswer>): SetupProfileAnswer => ({ outcome: 'create', missing: [...ALL], done: false, profileId: null, ...o });

beforeEach(() => {
  path = '';
  sessionStorage.clear();
  h.completion = { status: 'no_profile', missing: [...ALL], profileId: null };
  h.check.mockReset();
  h.run.mockReset();
  h.signOut.mockReset();
  h.refetch.mockReset().mockResolvedValue(h.completion);
});
afterEach(cleanup);

const PLAIN = `/finish-profile?returnTo=${encodeURIComponent('/event/e1')}`;
const GATED = `/finish-profile?returnTo=${encodeURIComponent('/account/o')}`;

describe.each([
  ['not gated', PLAIN, false],
  ['gated', GATED, true],
])('dry-run outcomes, %s', (_n, at, gated) => {
  const leaveCheck = async () => {
    if (gated) {
      expect(screen.queryByText('Not now')).toBeNull();
      expect(screen.getByRole('link', { name: 'Back to the calendar' }).getAttribute('href')).toBe('/');
    } else {
      expect(screen.queryByText('Back to the calendar')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
      await waitFor(() => expect(path).toBe('/event/e1'));
    }
  };

  it('create: names the questions', async () => {
    h.check.mockResolvedValue(ans({ outcome: 'create' }));
    mount(at);
    await screen.findByTestId('setup-profile-create');
    expect(screen.getByText(gated ? 'Set up your profile first, then your organiser page.' : '4 quick questions: name, city, dance role and a photo.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Account settings' })).toBeTruthy();
    await leaveCheck();
  });

  it('restore: says how many questions', async () => {
    h.check.mockResolvedValue(ans({ outcome: 'restore', missing: ['based_city_id', 'dance_role'], profileId: 'p1' }));
    mount(at);
    await screen.findByTestId('setup-profile-restore');
    if (!gated) expect(screen.getByText('Your old details are still here. 2 quick questions.')).toBeTruthy();
    expect(screen.getByText('Your profile will show on the site again.')).toBeTruthy();
    await leaveCheck();
  });

  it('contact: the button opens the shared WhatsApp link in a new tab', async () => {
    h.check.mockResolvedValue(ans({ outcome: 'contact' }));
    mount(at);
    await screen.findByTestId('setup-profile-contact');
    const a = screen.getByRole('link', { name: /message us on whatsapp/i });
    expect(a.getAttribute('href')).toBe(NO_PROFILE_CONTACT_URL);
    expect(a.getAttribute('target')).toBe('_blank');
    await leaveCheck();
  });

  it('self_delete: the button goes to Account settings, which is not also listed', async () => {
    h.check.mockResolvedValue(ans({ outcome: 'self_delete' }));
    mount(at);
    await screen.findByTestId('setup-profile-delete');
    expect(screen.getByRole('link', { name: 'Open Account settings' }).getAttribute('href')).toBe('/account/settings');
    expect(screen.queryByRole('link', { name: 'Account settings' })).toBeNull();
    await leaveCheck();
  });
});

it('gated by claim=1 says organiser page; another account page says account page', async () => {
  h.check.mockResolvedValue(ans({}));
  mount(`/finish-profile?returnTo=${encodeURIComponent('/account/events?claim=1')}`);
  await screen.findByText('Set up your profile first, then your organiser page.');
  cleanup();
  mount(`/finish-profile?returnTo=${encodeURIComponent('/account/profiles')}`);
  await screen.findByText('Set up your profile first, then your account page.');
});

it('restore with no name: "Good to see you" and the wave', async () => {
  h.check.mockResolvedValue(ans({ outcome: 'restore', missing: [], profileId: 'p1' }));
  mount(PLAIN);
  await screen.findByTestId('setup-profile-restore');
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Good to see you');
  expect(screen.getByText('Your old details are still here.')).toBeTruthy();
});

it('check error: Check failed, and Try again re-runs the check', async () => {
  h.check.mockRejectedValueOnce(new Error('x')).mockResolvedValue(ans({}));
  mount(PLAIN);
  await screen.findByTestId('setup-profile-check-failed');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByTestId('setup-profile-create');
  expect(h.check).toHaveBeenCalledTimes(2);
});

it('tap error: the failed line shows and the button works again', async () => {
  h.check.mockResolvedValue(ans({}));
  h.run.mockRejectedValueOnce(new Error('x')).mockResolvedValue(ans({ outcome: 'create', done: true }));
  mount(PLAIN);
  await screen.findByTestId('setup-profile-create');
  fireEvent.click(screen.getByRole('button', { name: 'Set up my profile' }));
  await screen.findByText(/couldn.t set up your profile/);
  expect((screen.getByRole('button', { name: 'Set up my profile' }) as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Set up my profile' }));
  await waitFor(() => expect(sessionStorage.getItem('setup-profile:started')).toBe('1'));
  expect(h.refetch).toHaveBeenCalled();
});

it('double tap sends one command; the button is busy and disabled', async () => {
  h.check.mockResolvedValue(ans({}));
  let release: (a: SetupProfileAnswer) => void = () => {};
  h.run.mockReturnValue(new Promise<SetupProfileAnswer>((r) => (release = r)));
  mount(PLAIN);
  await screen.findByTestId('setup-profile-create');
  const btn = screen.getByRole('button', { name: 'Set up my profile' });
  fireEvent.click(btn);
  fireEvent.click(btn);
  const busy = (await screen.findByRole('button', { name: /Setting up/ })) as HTMLButtonElement;
  expect(busy.disabled).toBe(true);
  expect(h.run).toHaveBeenCalledTimes(1);
  release(ans({ done: true }));
});

it('a contact answer from the tap shows the contact screen and sets no marker', async () => {
  h.check.mockResolvedValue(ans({}));
  h.run.mockResolvedValue(ans({ outcome: 'contact' }));
  mount(PLAIN);
  await screen.findByTestId('setup-profile-create');
  fireEvent.click(screen.getByRole('button', { name: 'Set up my profile' }));
  await screen.findByTestId('setup-profile-contact');
  expect(sessionStorage.getItem('setup-profile:started')).toBeNull();
});

it('stale ready: refetches completion once; still no_profile shows Check failed (no loop)', async () => {
  h.check.mockResolvedValue(ans({ outcome: 'ready' }));
  mount(PLAIN);
  await screen.findByTestId('setup-profile-check-failed');
  expect(h.refetch).toHaveBeenCalledTimes(1);
});

it('sign out failure shows the one failure line', async () => {
  h.check.mockResolvedValue(ans({}));
  h.signOut.mockResolvedValue('failed');
  mount(PLAIN);
  await screen.findByTestId('setup-profile-create');
  fireEvent.click(screen.getByRole('button', { name: 'Not you? Sign out' }));
  await screen.findByText('Sign-out did not complete.');
});
