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
    const got = [p.nationality && 'nationality', 'looking_for_partner' in p && 'partner', (p.dance_started_year || p.not_dancing_yet) && 'start_year'];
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
const tap = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));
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
  ['poster: Finish', { v3: true, poster: true }, async () => { const r = await toBio(); await press('onboarding-finish'); return r; }],
  ['poster: bio skipped', { v3: true, poster: true }, async () => { const r = await toBio(); await press('onboarding-skip'); return r; }],
  ['poster: finished on arrival', { v3: true, poster: true }, async () => finished()],
];

describe('no onboarding ending skips the must-answer questions', () => {
  it.each(ENDINGS)('%s', async (name, flags, finish) => {
    Object.assign(on, flags);
    const { location } = await finish();
    await asked();
    expect(location()).toBe('/app/welcome');
    expect(screen.queryByRole('button', { name: 'Not now' })).toBeNull();
    await tap('United Kingdom');
    await tap('Continue');
    await tap('Under 1 year');
    await tap('Continue');
    await tap('No');
    await tap('Continue');
    // The poster's own finished screen comes after the questions, except on a plain return.
    if (flags.poster && !name.includes('arrival')) {
      const done = await screen.findByTestId('onboarding-done');
      expect(location()).toBe('/app/welcome');
      fireEvent.click(done.querySelector('.poster-signup-go') as HTMLElement);
    }
    await waitFor(() => expect(location()).toBe('/app/home'));
    expect(screen.queryByTestId('onboarding-more')).toBeNull();
  });
});

describe('a new account that started at step 1', () => {
  it('step 9 ends in the musts, then the optional ones (never the bio just skipped), then "You\'re in!"', async () => {
    Object.assign(on, { v3: true, poster: true });
    missing = ['partner'];
    const values = { languages: ['English'], dance_styles: ['Sensual'], bio: '', instagram: 'x', surname: '', phone: '', display_name: 'x', favorite_songs: ['x'], achievements: ['x'], facebook: 'x', website_url: 'x' };
    read = async () => ({ ...answer(), data: { ...answer().data, values } });
    window.sessionStorage.setItem('da-onboarding-v3-photo', '1');
    renderInShell({ path: '/app/welcome', auth: { id: 'u-new', created_at: new Date().toISOString() }, backend: { shape: 'emptyStub', profile: makeProfile({ ...DONE }) } });
    await screen.findByTestId('onboarding-photo');
    await press('onboarding-continue');
    await screen.findByTestId('onboarding-bio-input');
    await press('onboarding-skip');
    await asked();
    expect(screen.queryByRole('button', { name: /^Skip/ })).toBeNull();
    await tap('No');
    await tap('Continue');
    expect(await screen.findByText('Extra 1 of 2')).toBeTruthy();
    expect(screen.getByText('What is your surname?')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-done')).toBeNull();
    await tap('Skip the rest');
    expect((await screen.findByTestId('onboarding-done')).textContent).toMatch(/You.re in/);
  });
});

describe('the questions before leaving', () => {
  beforeEach(() => { on.v3 = true; });

  it('a start year already saved is not asked; the rest save once each, then it leaves with no entry left behind', async () => {
    missing = ['nationality', 'partner'];
    const { location } = finished();
    expect(await screen.findByText('1 of 2')).toBeTruthy();
    await tap('United Kingdom');
    const go = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(go);
    fireEvent.click(go);
    await tap('No');
    await tap('Continue');
    await waitFor(() => expect(location()).toBe('/app/home'));
    expect(saves()).toEqual([{ nationality: 'GB' }, { looking_for_partner: false }]);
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
    await tap('Under 1 year');
    await tap('Continue');
    await waitFor(() => expect(location()).toBe('/app/home'));
    expect((window.history.state as { smq?: number } | null)?.smq).toBeUndefined();
  });

  it('on the way to an organiser page: the page comes first, nothing is asked', async () => {
    const { location } = finished('/app/welcome?returnTo=%2Faccount%2Fo');
    await waitFor(() => expect(location()).toBe('/account/o'));
    expect(rpc).not.toHaveBeenCalledWith('my_profile_missing_v2', undefined);
  });

  it.each([false, true])('Back on the first question leaves for where they were going, never the finished screen (poster %s)', async (poster) => {
    on.poster = poster;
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
