// @vitest-environment jsdom
/** Sign-up poster question counter (OnboardingV3): v3_<step> shown once, ok once on a saved answer, skipped on skip. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

const state = vi.hoisted(() => {
  vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true');
  return { poster: true, track: vi.fn() };
});
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? state.poster : Reflect.get(t, k)) }) };
});
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: state.track }));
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

const NEEDS_STYLES = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', buyer_roles: ['dancer'] } as Partial<MyDancerEdit>;
const calls = () => state.track.mock.calls.map(([c]) => `${c.step}:${c.outcome}`).filter((c) => c.startsWith('v3_'));
const count = (key: string) => calls().filter((c) => c === key).length;
const settle = () => new Promise((r) => setTimeout(r, 100));
const open = (over: Partial<MyDancerEdit>, path = '/app/welcome') => renderInShell({ path, auth: { id: 'u-count' }, backend: { shape: 'emptyStub', profile: makeProfile(over) } });
const answerStyles = async () => {
  fireEvent.click((await screen.findAllByTestId('poster-style', undefined, { timeout: 3000 }))[0]);
  fireEvent.click(screen.getByTestId('onboarding-continue'));
};

describe('sign-up question counter', () => {
  it('counts shown once and ok once, also after Back and re-answer', async () => {
    open(NEEDS_STYLES);
    await answerStyles();
    await screen.findByTestId('onboarding-years');
    await waitFor(() => expect(count('v3_years:shown')).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    await screen.findByTestId('onboarding-styles');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-years');
    await settle();
    expect(count('v3_styles:shown')).toBe(1);
    expect(count('v3_styles:ok')).toBe(1);
    expect(count('v3_years:shown')).toBe(1);
  });

  it('a failed save sends neither ok nor skipped', async () => {
    const { backend } = open(NEEDS_STYLES);
    await screen.findAllByTestId('poster-style', undefined, { timeout: 3000 });
    await settle();
    backend.failNextWith('unknown');
    await answerStyles();
    await settle();
    await waitFor(() => expect(screen.getByTestId('onboarding-continue').textContent).toBe('Try again'));
    await settle();
    expect(calls()).toEqual(['v3_styles:shown']);
  });

  it('a counter that throws does not stop the flow', async () => {
    state.track.mockImplementation(() => {
      throw new Error('counter down');
    });
    open(NEEDS_STYLES);
    await answerStyles();
    expect(await screen.findByTestId('onboarding-years')).toBeTruthy();
  });

  it('an explicit skip sends skipped, not ok', async () => {
    open({ ...NEEDS_STYLES, avatar_url: 'https://x.test/a.jpg', dance_started_year: 2020 });
    // styles, years, partner, photo: each answered, then the bio step offers Skip.
    await answerStyles();
    await screen.findByTestId('onboarding-years');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    fireEvent.click(await screen.findByTestId('poster-partner-no'));
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-bio');
    fireEvent.click(screen.getByTestId('onboarding-skip'));
    await waitFor(() => expect(count('v3_bio:skipped')).toBe(1));
    expect(count('v3_bio:ok')).toBe(0);
    expect(count('v3_bio:shown')).toBe(1);
  });

  it('Finish on an empty bio screen sends skipped, not ok', async () => {
    open({ ...NEEDS_STYLES, avatar_url: 'https://x.test/a.jpg', dance_started_year: 2020 });
    await answerStyles();
    await screen.findByTestId('onboarding-years');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    fireEvent.click(await screen.findByTestId('poster-partner-no'));
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-photo');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await screen.findByTestId('onboarding-bio');
    fireEvent.click(screen.getByTestId('onboarding-continue'));
    await waitFor(() => expect(count('v3_bio:skipped')).toBe(1));
    await settle();
    expect(count('v3_bio:ok')).toBe(0);
  });

  it.each([
    ['the Home bio top-up', true, '/app/welcome?step=bio'],
    ['the poster flag off', false, '/app/welcome'],
  ])('sends nothing for %s', async (_l, poster, path) => {
    state.poster = poster;
    open(poster ? NEEDS_STYLES : { ...NEEDS_STYLES, dance_started_year: 2020 }, path);
    await waitFor(() => expect(screen.getByTestId(poster ? 'onboarding-bio' : 'onboarding-styles')).toBeTruthy(), { timeout: 3000 });
    await settle();
    expect(calls()).toEqual([]);
  });
});
