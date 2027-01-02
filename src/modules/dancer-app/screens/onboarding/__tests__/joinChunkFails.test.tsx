// @vitest-environment jsdom
/** The join's on-demand screens do not download: the person is told, keeps their place, and can try again. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => {
  vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true');
  return { down: true, missing: ['partner'] as string[] };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? true : Reflect.get(t, k)) }) };
});
vi.mock('@/lib/lazyWithRetry', async (orig) => {
  const real = await orig<typeof import('@/lib/lazyWithRetry')>();
  return {
    ...real,
    safeDynamicImport: (load: () => Promise<unknown>) => (h.down && /MoreBeforeLeaving|CreamMusts/.test(String(load)) ? Promise.reject(new Error('chunk down')) : real.safeDynamicImport(load)),
  };
});
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string) => {
    if (fn === 'my_profile_finish_save_v2') h.missing = [];
    return { data: { roles: ['dancer'], missing: h.missing, values: {} }, error: null };
  },
}));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';

afterEach(() => {
  cleanup();
  resetShell();
  localStorage.clear();
  sessionStorage.clear();
});

describe('the questions after the four do not download', () => {
  it('says so, never ends the sign-up; Back is the photo; Try again asks them', async () => {
    sessionStorage.setItem('da-onboarding-v3-photo', '1');
    const profile = makeProfile({ nationality: 'GB', first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', buyer_roles: ['dancer'] });
    const r = renderInShell({ path: '/app/welcome', auth: { id: 'u-chunk' }, backend: { shape: 'emptyStub', profile } });
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-questions-error');
    expect(screen.getByRole('alert').textContent).not.toBe('');
    expect(screen.queryByTestId('onboarding-done')).toBeNull();
    expect(r.location()).toBe('/app/welcome');

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-questions-error');

    h.down = false;
    fireEvent.click(screen.getByTestId('onboarding-questions-retry'));
    fireEvent.click(await screen.findByTestId('poster-partner-no'));
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await waitFor(() => expect(screen.getByTestId('youre-in')).toBeTruthy());
  });
});
