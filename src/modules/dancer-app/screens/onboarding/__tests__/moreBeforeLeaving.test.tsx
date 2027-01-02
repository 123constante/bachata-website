// @vitest-environment jsdom
/** Every way the onboarding ends asks the must-answer questions first when they are missing (cards, v3/neon, poster). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

const on = vi.hoisted(() => ({ v3: false, poster: false }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock('../onboardingV3Flag', () => ({ get DANCER_ONBOARDING_V3_ENABLED() { return on.v3; } }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'dancerSignupPoster' ? on.poster : Reflect.get(t, k)) }) };
});
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: rpc }));
vi.mock('@/constants/countries', () => ({ loadCountries: async () => [{ code: 'GB', name: 'United Kingdom' }] }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('../neon/neonConfetti', () => ({ boom: vi.fn(() => 0) }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, makeProfile } from '@/modules/dancer-app/api/fixtures';
import { rememberSkipped } from '@/modules/setup-profile/skippedQuestions';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';

let missing: string[] = [];
let read: () => Promise<unknown>;
const answer = () => ({ data: { profile_id: 'p1', missing: [...missing], finished: missing.length === 0, values: {}, not_saved: [] }, error: null });
const saves = () => rpc.mock.calls.filter((c) => c[0] === 'my_profile_finish_save_v2').map((c) => c[1].p_payload);

beforeEach(() => {
  on.v3 = false;
  on.poster = false;
  missing = ['nationality', 'start_year', 'partner'];
  read = async () => answer();
  window.history.replaceState(null, '');
  rpc.mockReset().mockImplementation(async (fn: string, args?: { p_payload: Record<string, unknown> }) => {
    if (fn === 'my_profile_missing_v2') return read();
    if (fn !== 'my_profile_finish_save_v2') return { data: null, error: { message: 'not in this test' } };
    const p = args!.p_payload;
    const got = [p.nationality && 'nationality', 'looking_for_partner' in p && 'partner', p.whatsapp && 'whatsapp', (p.dance_started_year || p.not_dancing_yet) && 'start_year'];
    missing = missing.filter((m) => !got.includes(m));
    return answer();
  });
});
afterEach(async () => {
  await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
  cleanup();
  resetShell();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

const DONE = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', buyer_roles: ['dancer'], favorite_styles: ['Sensual'], dance_started_year: 2020, looking_for_partner: false } as Partial<MyDancerEdit>;
const finished = (path = '/app/welcome') => renderInShell({ path, backend: { shape: 'emptyStub', profile: makeProfile({ ...DONE }) } });
const press = async (id: string) => fireEvent.click(await screen.findByTestId(id));
const tap = async (name: string) => fireEvent.click(await waitFor(() => screen.queryByRole('radio', { name }) ?? screen.getByRole('button', { name })));
const asked = () => screen.findByTestId('onboarding-more');
/** The photo hand-off's return, on to the bio step. */
const toBio = async () => {
  window.sessionStorage.setItem('da-onboarding-v3-photo', '1');
  const r = finished();
  await screen.findByTestId('onboarding-photo');
  await press('onboarding-continue');
  await screen.findByTestId('onboarding-bio-input');
  return r;
};

/** Poster: the photo hand-off's return, "Use this photo", then the questions after the four. */
const toMore = async () => {
  window.sessionStorage.setItem('da-onboarding-v3-photo', '1');
  const r = finished();
  await screen.findByTestId('onboarding-photo');
  await press('onboarding-continue');
  return r;
};

type Shell = ReturnType<typeof renderInShell>;
const ENDINGS: Array<[string, { v3: boolean; poster: boolean }, () => Promise<Shell>]> = [
  ['cards: "You\'re in"', { v3: false, poster: false }, async () => {
    const r = renderInShell({ path: '/app/welcome', backend: { shape: 'fourFieldComplete' } });
    await press('onboarding-home');
    return r;
  }],
  ['cards: "Nice work"', { v3: false, poster: false }, async () => {
    const r = renderInShell({ path: '/app/welcome', backend: { shape: 'fourFieldComplete' } });
    await press('onboarding-boost');
    fireEvent.click(await screen.findByText('Skip'));
    fireEvent.click(await screen.findByText('Skip'));
    await screen.findByTestId('onboarding-nice-card');
    await press('onboarding-home');
    return r;
  }],
  ['cards: finished on arrival', { v3: false, poster: false }, async () => renderInShell({ path: '/app/welcome', backend: { shape: 'completeAllExtras' } })],
  ['v3: Finish', { v3: true, poster: false }, async () => { const r = await toBio(); await press('onboarding-finish'); return r; }],
  ['v3: bio skipped', { v3: true, poster: false }, async () => { const r = await toBio(); await press('onboarding-skip'); return r; }],
  ['v3: finished on arrival', { v3: true, poster: false }, async () => finished()],
  ['poster: the photo is the last of the four', { v3: true, poster: true }, async () => toMore()],
  ['poster: finished on arrival', { v3: true, poster: true }, async () => finished()],
];

/** Taps "Skip" on every optional question left. */
const skipAll = async () => {
  await waitFor(() => screen.getByRole('button', { name: 'Skip' }));
  for (let i = 0; i < 15 && screen.queryByRole('button', { name: 'Skip' }); i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await act(() => new Promise((done) => setTimeout(done, 20)));
  }
};

describe('no onboarding ending skips the must-answer questions', () => {
  it.each(ENDINGS)('%s', async (name, flags, finish) => {
    Object.assign(on, flags);
    const { location } = await finish();
    await asked();
    expect(location()).toBe('/app/welcome');
    expect(screen.queryByRole('button', { name: 'Not now' })).toBeNull();
    await tap('Less than a year');
    await tap('Continue');
    await tap('No, just social dancing');
    await tap('Continue');
    // The sign-up asks the country last, and it can be skipped. Nobody else is asked it, though this (old) server list still names it.
    if (flags.poster && !name.includes('arrival')) {
      expect(await screen.findByText('Last one, optional')).toBeTruthy();
      await tap('Skip for now');
    }
    // The poster's own finished screen comes after the questions, except on a plain return.
    if (flags.poster && !name.includes('arrival')) {
      const done = await screen.findByTestId('onboarding-done');
      expect(location()).toBe('/app/welcome');
      fireEvent.click(await waitFor(() => { const go = done.querySelector('.go'); expect(go).toBeTruthy(); return go as HTMLElement; }));
    }
    await waitFor(() => expect(location()).toBe('/app/home'));
    expect(screen.queryByTestId('onboarding-more')).toBeNull();
  });
});

describe('a new account that started at question 1', () => {
  it('the photo is followed by the musts, then "You\'re in!", then the optional ones (never one skipped before), then Home', async () => {
    Object.assign(on, { v3: true, poster: true });
    missing = ['partner'];
    const values = { languages: ['English'], dance_styles: ['Sensual'], bio: '', instagram: 'x', surname: '', phone: '', display_name: 'x', favorite_songs: ['x'], achievements: ['x'], facebook: 'x', website_url: 'x' };
    read = async () => ({ ...answer(), data: { ...answer().data, values } });
    window.sessionStorage.setItem('da-onboarding-v3-photo', '1');
    const { location } = renderInShell({ path: '/app/welcome', auth: { id: 'u-new', created_at: new Date().toISOString() }, backend: { shape: 'emptyStub', profile: makeProfile({ ...DONE, nationality: 'GB' }) } });
    await screen.findByTestId('onboarding-photo');
    rememberSkipped('u-new', 'bio');
    await press('onboarding-continue');
    await asked();
    expect(screen.getByText('5 of 5')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
    await tap('No, just social dancing');
    await tap('Continue');
    expect((await screen.findByTestId('youre-in')).textContent).toMatch(/You.re in/);
    await tap('Add more');
    expect(await screen.findByText('Extra 1 of 2')).toBeTruthy();
    expect(screen.getByText('What is your surname?')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-done')).toBeNull();
    await skipAll();
    // "You're in" was shown already: on to Home, never a second one.
    await waitFor(() => expect(location()).toBe('/app/home'));
    expect(screen.queryByTestId('youre-in')).toBeNull();
  });
});

describe('the questions before leaving', () => {
  beforeEach(() => { on.v3 = true; });

  it('a start year already saved is not asked; the rest save once each, then it leaves with no entry left behind', async () => {
    missing = ['partner', 'whatsapp'];
    const { location } = finished();
    expect(await screen.findByText('1 of 2')).toBeTruthy();
    await tap('No, just social dancing');
    const go = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(go);
    fireEvent.click(go);
    fireEvent.change(await screen.findByPlaceholderText('+44 7700 900123'), { target: { value: '+447700900123' } });
    await tap('Continue');
    await waitFor(() => expect(location()).toBe('/app/home'));
    expect(saves()).toEqual([{ looking_for_partner: false }, { whatsapp: '+447700900123', show_whatsapp_publicly: true }]);
    // Back from Home cannot land on a leftover question entry.
    expect((window.history.state as { smq?: number } | null)?.smq).toBeUndefined();
  });

  it('entries left by a reload are taken away too', async () => {
    window.history.pushState({ smq: 0 }, '');
    window.history.pushState({ smq: 1 }, '');
    missing = ['start_year'];
    const { location } = finished();
    await asked();
    await waitFor(() => expect((window.history.state as { smq?: number }).smq).toBe(2));
    await tap('Less than a year');
    await tap('Continue');
    await waitFor(() => expect(location()).toBe('/app/home'));
    expect((window.history.state as { smq?: number } | null)?.smq).toBeUndefined();
  });

  it.each(['/account/o', '/invite/abc', '/event/e1?claim=1', '/start-organiser'])('on the way to %s: the must-answer ones first, never the ones to skip, then there', async (to) => {
    on.poster = true;
    missing = ['partner'];
    const { location } = finished(`/app/welcome?returnTo=${encodeURIComponent(to)}`);
    await asked();
    await tap('No, just social dancing');
    await tap('Continue');
    await waitFor(() => expect(location()).toBe(to));
  });

  it('poster: Back on the first question after the four is the photo again, and forward asks them again', async () => {
    on.poster = true;
    const { location } = await toMore();
    await asked();
    await tap('Back');
    expect(await screen.findByTestId('onboarding-photo')).toBeTruthy();
    expect(location()).toBe('/app/welcome');
    await press('onboarding-continue');
    await asked();
  });

  it.each([
    ['refused', async () => ({ data: null, error: { message: 'offline' } })],
    ['the wrong shape', async () => ({ data: { missing: null }, error: null })],
  ])('poster sign-up, the list %s: says so with Try again, never ends the sign-up', async (_n, down) => {
    on.poster = true;
    read = down;
    const { location } = await toMore();
    expect(await screen.findByTestId('onboarding-questions-error')).toBeTruthy();
    expect(location()).toBe('/app/welcome');
    expect(screen.queryByTestId('onboarding-done')).toBeNull();
    read = async () => answer();
    await tap('Try again');
    await asked();
    expect(screen.getByText('5 of 6')).toBeTruthy();
  });

  it('Back on the first question leaves for where they were going, never the finished screen (older cards)', async () => {
    const { location } = await toBio();
    await press('onboarding-skip');
    await asked();
    await tap('Back');
    await waitFor(() => expect(location()).toBe('/app/home'));
    expect(screen.queryByTestId('onboarding-done')).toBeNull();
  });

  it('nothing missing, or a failed read: straight on, never asked', async () => {
    for (const r of [async () => { missing = []; return answer(); }, async () => ({ data: null, error: { message: 'offline' } })]) {
      read = r;
      const { location } = finished();
      await waitFor(() => expect(location()).toBe('/app/home'));
      expect(screen.queryByTestId('onboarding-more')).toBeNull();
      cleanup();
      resetShell();
    }
  });

  it('while the read is open: no question and no leaving; after the cap the person carries on', async () => {
    read = () => new Promise(() => {});
    const { location } = finished();
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('my_profile_missing_v2', undefined));
    expect(screen.queryByTestId('onboarding-more')).toBeNull();
    expect(location()).toBe('/app/welcome');
    await waitFor(() => expect(location()).toBe('/app/home'), { timeout: 8000 });
  });

  it('a Home bio top-up is not an ending: it goes back without asking', async () => {
    const { location } = finished('/app/welcome?step=bio');
    await screen.findByTestId('onboarding-bio-input');
    await press('onboarding-skip');
    await waitFor(() => expect(location()).toBe('/app/home'));
    expect(rpc.mock.calls.some((c) => c[0] === 'my_profile_missing_v2')).toBe(false);
  });
});
