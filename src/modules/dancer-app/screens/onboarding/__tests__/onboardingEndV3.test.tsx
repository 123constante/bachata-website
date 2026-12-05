// @vitest-environment jsdom
/** Auth funnel counter on the V3 onboarding: onboarding_end ok is recorded once when the setup is finished. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: track }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('../neon/neonConfetti', () => ({ boom: vi.fn(() => 0) }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

beforeEach(() => track.mockReset());
afterEach(async () => {
  await new Promise((r) => setTimeout(r, 150));
  cleanup();
  resetShell();
});

const DONE = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', buyer_roles: ['dancer'], favorite_styles: ['Sensual'], dance_started_year: 2020, looking_for_partner: false } as Partial<MyDancerEdit>;
const bioTopUp = () => renderInShell({ path: '/app/welcome?step=bio&returnTo=/app/home', backend: { shape: 'emptyStub', profile: makeProfile({ ...DONE }) } });
// In the sequence: photo is on screen (hand-off flag set), Continue reaches the bio step.
const bioInSequence = async () => {
  window.sessionStorage.setItem('da-onboarding-v3-photo', '1');
  renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: makeProfile({ ...DONE }) } });
  await screen.findByTestId('onboarding-photo');
  fireEvent.click(screen.getByTestId('onboarding-continue'));
  await screen.findByTestId('onboarding-bio-input');
};
const ended = [[{ step: 'onboarding_end', outcome: 'ok' }]];

describe('onboarding_end (V3)', () => {
  it('records ok once when Finish ends the setup', async () => {
    await bioInSequence();
    fireEvent.click(screen.getByTestId('onboarding-finish'));
    await waitFor(() => expect(track.mock.calls).toEqual(ended));
  });

  it('records ok when the bio step is skipped', async () => {
    await bioInSequence();
    fireEvent.click(screen.getByTestId('onboarding-skip'));
    await waitFor(() => expect(track.mock.calls).toEqual(ended));
  });

  it('records nothing for a Home bio top-up (?step=bio): Finish, Skip or Back', async () => {
    for (const id of ['onboarding-finish', 'onboarding-skip', 'onboarding-back']) {
      bioTopUp();
      await screen.findByTestId('onboarding-bio-input');
      fireEvent.click(screen.getByTestId(id));
      await waitFor(() => expect(screen.queryByTestId('onboarding-bio-input')).toBeNull());
      cleanup(); resetShell();
    }
    expect(track.mock.calls).toEqual([]);
  });

  it('records nothing for a profile that is already complete', async () => {
    renderInShell({ path: '/app/welcome', backend: { shape: 'completeAllExtras' } });
    await new Promise((r) => setTimeout(r, 50));
    expect(track.mock.calls).toEqual([]);
  });
});
