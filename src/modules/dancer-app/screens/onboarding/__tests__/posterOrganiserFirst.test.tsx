// @vitest-environment jsdom
/**
 * P488 signupIntentOrganiser on the poster's finished screen (OnboardingV3): Organiser ticked, alone or with
 * Teacher/DJ, ends at the organiser setup (the same landing /auth/callback gives an organiser sign-up),
 * not the dancer Home or the teacher area. Teacher only is unchanged (never the organiser setup).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen } from '@testing-library/react';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  const on: Record<string, boolean> = { dancerSignupPoster: true, organiserSelfServe: true, organiserP3: false };
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (typeof k === 'string' && k in on ? on[k] : Reflect.get(t, k)) }) };
});
// Nothing left after the four: straight to the finished screen.
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async (fn: string) => (fn === 'my_profile_missing_v2' ? { data: { profile_id: 'p1', missing: [], values: {} }, error: null } : { data: null, error: { message: 'not in this test' } }) }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('../neon/neonConfetti', () => ({ boom: vi.fn(() => 0) }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { BuyerRole, MyDancerEdit } from '@/modules/dancer-app/api/types';
import { posterInFlowMarkKey } from '@/lib/auth-otp-routing';

afterEach(async () => {
  await new Promise((r) => setTimeout(r, 100));
  cleanup();
  resetShell();
  window.localStorage.clear();
});

const DONE = { nationality: 'GB', first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', favorite_styles: ['Sensual'], dance_started_year: 2020, looking_for_partner: false, bio: 'Hi' } as Partial<MyDancerEdit>;
const ORGANISER_SETUP = 'Next: set up your organiser page';

/** Back on the finished screen (in-flow mark set, nothing left to ask): its button says where it goes. */
async function finishedWith(roles: BuyerRole[]): Promise<string> {
  window.localStorage.setItem(posterInFlowMarkKey('u-poster'), '1');
  renderInShell({ path: '/app/welcome', auth: { id: 'u-poster' }, backend: { shape: 'emptyStub', profile: makeProfile({ ...DONE, buyer_roles: roles }) } });
  await screen.findByText(/You\u2019re in!/, undefined, { timeout: 3000 });
  return screen.getByTestId('youre-in').querySelector('.go')?.textContent ?? '';
}

describe('poster finished screen: organiser setup first (P488)', () => {
  it.each<[string, BuyerRole[]]>([
    ['Organiser only', ['organiser']],
    ['Organiser + Teacher', ['organiser', 'teacher']],
    ['Organiser + DJ', ['organiser', 'dj']],
    ['Dancer + Organiser + Teacher + DJ', ['dancer', 'organiser', 'teacher', 'dj']],
  ])('%s -> the organiser setup', async (_l, roles) => {
    expect(await finishedWith(roles)).toBe(ORGANISER_SETUP);
  });
  it('Teacher only: unchanged, never the organiser setup', async () => {
    expect(await finishedWith(['dancer', 'teacher'])).not.toBe(ORGANISER_SETUP);
  });
});
