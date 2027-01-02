// @vitest-environment jsdom
/** Sign-up poster question counter (OnboardingV3): v3_<step> shown once, ok once on a saved answer; q_<question> after the four, skipped on skip. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, act } from '@testing-library/react';

const state = vi.hoisted(() => {
  vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true');
  return { poster: true, track: vi.fn(), values: {} as Record<string, unknown> };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? state.poster : Reflect.get(t, k)) }) };
});
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: state.track }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async () => ({ data: { missing: [], values: state.values, roles: ['dancer'] }, error: null }) }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('../neon/neonConfetti', () => ({ boom: vi.fn(() => 0) }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

afterEach(async () => {
  await new Promise((r) => setTimeout(r, 100));
  cleanup();
  resetShell();
  window.localStorage.clear();
  window.sessionStorage.clear();
  state.poster = true;
  state.track.mockReset();
});

const NEEDS_LEAD = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: null, buyer_roles: ['dancer'] } as Partial<MyDancerEdit>;
/** Every question that can be skipped has an answer, except the bio. */
const BIO_LEFT = { languages: ['English'], dance_styles: ['Zouk'], bio: '', instagram: 'x', surname: 'x', phone: 'x', display_name: 'x', favorite_songs: ['x'], achievements: ['x'], facebook: 'x', website_url: 'x' };
const calls = () => state.track.mock.calls.map(([c]) => `${c.step}:${c.outcome}`).filter((c) => /^(v3|q)_/.test(c));
const count = (key: string) => calls().filter((c) => c === key).length;
const settle = () => new Promise((r) => setTimeout(r, 100));
const open = (over: Partial<MyDancerEdit>, path = '/app/welcome') => renderInShell({ path, auth: { id: 'u-count', created_at: new Date().toISOString() }, backend: { shape: 'emptyStub', profile: makeProfile(over) } });
const answerLead = async () => {
  fireEvent.click(await screen.findByTestId('poster-lead-both', undefined, { timeout: 3000 }));
  fireEvent.click(screen.getByTestId('onboarding-continue'));
};
/** The join on its bio question: the photo is the last of the four, nothing they must answer is left. */
const toBioQuestion = async () => {
  state.values = BIO_LEFT;
  open({ ...NEEDS_LEAD, nationality: 'GB', avatar_url: 'https://x.test/a.jpg' });
  await answerLead();
  await screen.findByTestId('onboarding-photo');
  fireEvent.click(screen.getByTestId('onboarding-continue'));
  await screen.findByTestId('youre-in');
  fireEvent.click(screen.getByRole('button', { name: 'Add more' }));
  await screen.findByText('Say a little about you');
};

/** Taps "Skip" on every optional question left. */
const skipAll = async () => {
  await waitFor(() => screen.getByRole('button', { name: 'Skip' }));
  for (let i = 0; i < 15 && screen.queryByRole('button', { name: 'Skip' }); i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await act(() => new Promise((done) => setTimeout(done, 20)));
  }
};

describe('sign-up question counter', () => {
  it('counts shown once and ok once, also after Back and re-answer', async () => {
    open(NEEDS_LEAD);
    await answerLead();
    await screen.findByTestId('onboarding-photo');
    await waitFor(() => expect(count('v3_photo:shown')).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    await screen.findByTestId('onboarding-lead');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-photo');
    await settle();
    expect(count('v3_lead:shown')).toBe(1);
    expect(count('v3_lead:ok')).toBe(1);
    expect(count('v3_photo:shown')).toBe(1);
  });

  it('a failed save sends neither ok nor skipped', async () => {
    const { backend } = open(NEEDS_LEAD);
    await screen.findByTestId('poster-lead-both', undefined, { timeout: 3000 });
    await settle();
    backend.failNextWith('unknown');
    await answerLead();
    await settle();
    await waitFor(() => expect(screen.getByTestId('onboarding-continue').textContent).toBe('Try again'));
    await settle();
    expect(calls()).toEqual(['v3_lead:shown']);
  });

  it('a counter that throws does not stop the flow', async () => {
    state.track.mockImplementation(() => {
      throw new Error('counter down');
    });
    open(NEEDS_LEAD);
    await answerLead();
    expect(await screen.findByTestId('onboarding-photo')).toBeTruthy();
  });

  it('an explicit skip sends skipped, not ok', async () => {
    await toBioQuestion();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await waitFor(() => expect(count('q_bio:skipped')).toBe(1));
    await waitFor(() => expect(screen.queryByText('Say a little about you')).toBeNull());
    expect(count('q_bio:ok')).toBe(0);
    expect(count('q_bio:shown')).toBe(1);
    expect(count('v3_photo:ok')).toBe(1);
  });

  it('an empty bio cannot be sent as an answer: only a skip is counted', async () => {
    await toBioQuestion();
    expect((screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(true);
    await skipAll();
    await waitFor(() => expect(count('q_bio:skipped')).toBe(1));
    await settle();
    expect(count('q_bio:ok')).toBe(0);
  });

  it.each([
    ['the Home bio top-up', true, '/app/welcome?step=bio'],
    ['the poster flag off', false, '/app/welcome'],
  ])('sends nothing for %s', async (_l, poster, path) => {
    state.poster = poster;
    open({ ...NEEDS_LEAD, dance_role: 'Follower', ...(poster ? {} : { dance_started_year: 2020 }) }, path);
    await waitFor(() => expect(screen.getByTestId(poster ? 'onboarding-bio' : 'onboarding-styles')).toBeTruthy(), { timeout: 3000 });
    await settle();
    expect(calls()).toEqual([]);
  });
});
