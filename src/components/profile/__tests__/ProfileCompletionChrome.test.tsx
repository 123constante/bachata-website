// @vitest-environment jsdom
/**
 * The site-wide reminder: shown on every signed-in page while the profile is
 * unfinished, hidden for one page view by its close button, back on the next
 * page, and never shown once profile_complete_v1 is true. Also owns the
 * "right after sign-in, once" hop to the Finish-your-profile screen.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ProfileCompletion } from '@/lib/profileCompletion';

const h = vi.hoisted(() => ({ completion: null as unknown as ProfileCompletion, flags: { profileBannerOff: false }, allowed: false, wanted: [] as boolean[] }));
vi.mock('@/modules/dancer-app/gate/useDancerArea', () => ({
  useDancerArea: (wanted: boolean) => { h.wanted.push(wanted); return { status: 'ready', open: h.allowed, allowed: h.allowed }; },
}));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  useProfileCompletion: () => ({ ...h.completion, refetch: async () => h.completion }),
}));

import ProfileCompletionChrome from '../ProfileCompletionChrome';
import { POST_LOGIN_PROMPT_KEY, SKIP_FINISH_PROFILE_KEY, needsFinishing } from '@/lib/profileCompletion';
import type { ProfileGateValue } from '@/hooks/useAuth';

let path = '';
const Probe = () => {
  const l = useLocation();
  useEffect(() => {
    path = `${l.pathname}${l.search}`;
  });
  return null;
};

const mount = (at = '/parties', onGate?: (v: ProfileGateValue) => void) =>
  render(
    <MemoryRouter initialEntries={[at]}>
      <ProfileCompletionChrome onGate={onGate} />
      <Probe />
      <Routes>
        <Route path="*" element={<Link to="/classes">next page</Link>} />
      </Routes>
    </MemoryRouter>,
  );

const ALL = ['first_name', 'based_city_id', 'dance_role', 'avatar_url'] as const;
const SHAPES: { name: string; c: ProfileCompletion; banner: boolean }[] = [
  { name: 'complete', c: { status: 'complete', missing: [], profileId: 'p1' }, banner: false },
  { name: 'missing first name', c: { status: 'incomplete', missing: ['first_name'], profileId: 'p1' }, banner: true },
  { name: 'missing city', c: { status: 'incomplete', missing: ['based_city_id'], profileId: 'p1' }, banner: true },
  { name: 'missing dance role', c: { status: 'incomplete', missing: ['dance_role'], profileId: 'p1' }, banner: true },
  { name: 'missing photo', c: { status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' }, banner: true },
  { name: 'all missing', c: { status: 'incomplete', missing: [...ALL], profileId: 'p1' }, banner: true },
  { name: 'no profile row', c: { status: 'no_profile', missing: [...ALL], profileId: null }, banner: true },
  { name: 'loading', c: { status: 'loading', missing: [], profileId: null }, banner: false },
  { name: 'signed out', c: { status: 'signed_out', missing: [], profileId: null }, banner: false },
];

beforeEach(() => {
  sessionStorage.clear();
  path = '';
  h.flags.profileBannerOff = false;
});
afterEach(cleanup);

describe.each(SHAPES)('$name', ({ c, banner }) => {
  it('publishes the same fact to the rating card: blocked exactly when the banner shows', () => {
    h.completion = c;
    const onGate = vi.fn();
    mount('/parties', onGate);
    const value = onGate.mock.calls[onGate.mock.calls.length - 1][0] as ProfileGateValue;
    expect(value.status).toBe(c.status);
    expect(value.gateFor('/event/e1#level-rating').allowed).toBe(!needsFinishing(c));
    expect(!value.gateFor('/x').allowed).toBe(banner);
  });

  it(banner ? 'banner on screen with a way forward' : 'no banner', () => {
    h.completion = c;
    mount();
    const el = screen.queryByTestId('profile-completion-banner');
    expect(Boolean(el)).toBe(banner);
    if (!banner) return;
    if (c.status === 'incomplete') {
      expect(screen.getByRole('link', { name: 'Finish profile' }).getAttribute('href')).toBe(
        `/finish-profile?returnTo=${encodeURIComponent('/parties')}`,
      );
    } else {
      expect(screen.getByRole('link', { name: /whatsapp/i })).toBeTruthy();
    }
  });
});

describe('the photo door follows the dancer area', () => {
  const doorOf = (missing: ProfileCompletion['missing'], allowed: boolean) => {
    h.allowed = allowed;
    h.wanted = [];
    h.completion = { status: 'incomplete', missing, profileId: 'p1' };
    const onGate = vi.fn();
    mount('/parties', onGate);
    return (onGate.mock.calls.pop()![0] as ProfileGateValue).gateFor('/event/e1').href;
  };
  it('open: the photo screen; closed: the Finish screen', () => {
    expect(doorOf(['avatar_url'], true)).toMatch(/^\/app\/me\/photo\?/);
    cleanup();
    expect(doorOf(['avatar_url'], false)).toMatch(/^\/finish-profile\?/);
  });
  it('asks about the area only when just the photo is missing', () => {
    doorOf(['avatar_url'], true);
    expect(h.wanted).not.toContain(false);
    cleanup();
    doorOf(['dance_role', 'avatar_url'], true);
    expect(h.wanted).not.toContain(true);
  });
});

it('close hides it for this page view only; the next page shows it again', async () => {
  h.completion = { status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' };
  mount();
  fireEvent.click(screen.getByRole('button', { name: /hide this reminder/i }));
  expect(screen.queryByTestId('profile-completion-banner')).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'next page' }));
  await waitFor(() => expect(screen.getByTestId('profile-completion-banner')).toBeTruthy());
});

it('"Skip for now" on the screen does not hide the banner', () => {
  sessionStorage.setItem(SKIP_FINISH_PROFILE_KEY, '1');
  h.completion = { status: 'incomplete', missing: ['dance_role'], profileId: 'p1' };
  mount();
  expect(screen.getByTestId('profile-completion-banner')).toBeTruthy();
});

it('right after sign-in with an unfinished profile: one hop to the screen, keeping where they were', async () => {
  sessionStorage.setItem(POST_LOGIN_PROMPT_KEY, '1');
  h.completion = { status: 'incomplete', missing: ['dance_role', 'avatar_url'], profileId: 'p1' };
  mount('/event/e1');
  await waitFor(() => expect(path).toBe(`/finish-profile?returnTo=${encodeURIComponent('/event/e1')}`));
  expect(sessionStorage.getItem(POST_LOGIN_PROMPT_KEY)).toBeNull();
});

it('right after sign-in, but skipped this session: no hop', async () => {
  sessionStorage.setItem(POST_LOGIN_PROMPT_KEY, '1');
  sessionStorage.setItem(SKIP_FINISH_PROFILE_KEY, '1');
  h.completion = { status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' };
  mount('/event/e1');
  await waitFor(() => expect(sessionStorage.getItem(POST_LOGIN_PROMPT_KEY)).toBeNull());
  expect(path).toBe('/event/e1');
});

it('right after sign-in with a complete profile: no hop, flag cleared', async () => {
  sessionStorage.setItem(POST_LOGIN_PROMPT_KEY, '1');
  h.completion = { status: 'complete', missing: [], profileId: 'p1' };
  mount('/event/e1');
  await waitFor(() => expect(sessionStorage.getItem(POST_LOGIN_PROMPT_KEY)).toBeNull());
  expect(path).toBe('/event/e1');
});

describe('profileBannerOff switch ON', () => {
  beforeEach(() => {
    h.flags.profileBannerOff = true;
  });

  it('no banner on a normal page with an incomplete profile', () => {
    h.completion = { status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' };
    mount('/raffles');
    expect(screen.queryByTestId('profile-completion-banner')).toBeNull();
  });

  it('still publishes the incomplete gate value', () => {
    h.completion = { status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' };
    const onGate = vi.fn();
    mount('/raffles', onGate);
    const value = onGate.mock.calls[onGate.mock.calls.length - 1][0] as ProfileGateValue;
    expect(value.status).toBe('incomplete');
    expect(value.gateFor('/x').allowed).toBe(false);
  });

  it('still makes the armed post-login hop to /finish-profile', async () => {
    sessionStorage.setItem(POST_LOGIN_PROMPT_KEY, '1');
    h.completion = { status: 'incomplete', missing: ['avatar_url'], profileId: 'p1' };
    mount('/event/e1');
    await waitFor(() => expect(path).toBe(`/finish-profile?returnTo=${encodeURIComponent('/event/e1')}`));
  });
});
