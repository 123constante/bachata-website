// @vitest-environment jsdom
/** B52: after a `ready` check, a dropped completion refetch shows the error page, and Try again works. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ProfileCompletion } from '@/lib/profileCompletion';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'sam@example.com', user_metadata: {} } }) }));
vi.mock('@/modules/setup-profile/setupProfileApi', () => ({
  checkSetupProfile: async () => ({ outcome: 'ready', missing: [], done: false, profileId: null }),
  runSetupProfile: vi.fn(),
}));
vi.mock('@/lib/myPersona', async (orig) => ({ ...(await orig<object>()), invalidateMyPersonaCaches: async () => {} }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: vi.fn() }));
vi.mock('@/components/account/profiles/signOutToHome', () => ({
  SIGN_OUT_FAILED: 'Sign-out did not complete.',
  useSignOutToHome: () => ({ signOutToHome: vi.fn(), busy: false }),
}));

import SetupProfileScreens from '@/modules/setup-profile/SetupProfileScreens';

const answer = (status: ProfileCompletion['status']): ProfileCompletion => ({ status, missing: [], profileId: null });
const mount = (refetch: () => Promise<ProfileCompletion>) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <SetupProfileScreens gated={false} returnTo="/" onSkip={() => {}} refetchCompletion={refetch} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('SetupProfileScreens stale `ready`', () => {
  afterEach(cleanup);

  it('a refetch that answers `error` shows the error page', async () => {
    mount(vi.fn(async () => answer('error')));
    await screen.findByTestId('setup-profile-check-failed');
  });

  it.each(['no_profile', 'error'] as const)('Try again runs the stale check again (first answer %s)', async (status) => {
    const refetch = vi.fn(async () => answer(status));
    mount(refetch);
    await screen.findByTestId('setup-profile-check-failed');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(2));
    await screen.findByTestId('setup-profile-check-failed');
  });
});
