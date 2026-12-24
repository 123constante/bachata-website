// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, configure, waitFor } from '@testing-library/react';

vi.hoisted(() => {
  vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true');
});
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
const rpc = vi.hoisted(() => vi.fn());
const getSession = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: () => ({}), auth: { getSession } } }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, FAKE_USER_ID, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import { fakeBatchSave } from '@/lib/__tests__/helpers/fakeBatch';
import { setTestUser, testAuth } from '@/modules/dancer-app/shell/testAuth';
import { HELD_RATINGS_KEY, heldRatingsFor, holdRating } from '../nights/heldRatings';

const FINISHED = { first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', dance_started_year: 2018, favorite_styles: ['sensual'], buyer_roles: ['dancer'], looking_for_partner: null } as Partial<MyDancerEdit>;
const DAY = 24 * 60 * 60 * 1000;
type Sent = { series_id: string; level: string };
/** The series asked for, across both functions (one rating uses the single one, more use the batch). */
const rated = () => rpc.mock.calls.flatMap((c) => (c[0] === 'rate_series_level_p5_v1' ? [c[1].p_series_id as string]
  : c[0] === 'rate_series_levels_batch_v1' ? (c[1].p_ratings as Sent[]).map((r) => r.series_id) : [])).sort();
/** One more than fits in a call. */
const MANY = Array.from({ length: 101 }, (_, i) => `s${100 + i}`);
const rateCalls = () => rpc.mock.calls.filter((c) => /^rate_series_level/.test(c[0])).length;
/** Every rating is saved, or answered by `answers` in order (a rejection loses the whole call). */
const allRated = (args: { p_ratings: Sent[] }, answers: Array<() => Promise<unknown>> = []) =>
  fakeBatchSave(args.p_ratings, false, () => (answers.shift()?.() ?? { data: {}, error: null }) as { data?: unknown; error?: unknown });
const other = (name: string, args: { p_ratings: Sent[] }) => (name === 'rate_series_levels_batch_v1' ? allRated(args) : Promise.resolve({ data: null, error: null }));

// Other shell RPCs share the mock, so the one-off behaviour is applied to rating calls only, in order.
const firstRate = (...impls: Array<() => Promise<unknown>>) => {
  const queue = [...impls];
  rpc.mockImplementation((name: string, args: { p_ratings: Sent[] }) => {
    if (name === 'rate_series_levels_batch_v1') return allRated(args, queue);
    return name === 'rate_series_level_p5_v1' && queue.length ? queue.shift()!() : Promise.resolve({ data: null, error: null });
  });
};

const open = (path: string, over: Partial<MyDancerEdit> = {}, enabled = true) => {
  vi.stubEnv('VITE_ENABLE_DANCER_RATE_AND_GROUP', enabled ? 'true' : 'false');
  return renderInShell({ path, backend: { shape: 'emptyStub', profile: makeProfile({ ...FINISHED, ...over }) } });
};

beforeEach(() => {
  localStorage.clear();
  rpc.mockReset();
  rpc.mockImplementation(other);
  // The client's live session follows whoever the test has signed in.
  getSession.mockReset();
  getSession.mockImplementation(async () => ({ data: { session: testAuth.user ? { user: { id: testAuth.user.id } } : null }, error: null }));
});
afterEach(() => {
  cleanup();
  resetShell();
  vi.unstubAllEnvs();
  vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true');
});

describe('held ratings', () => {
  it('switch off: nothing is sent', async () => {
    holdRating(FAKE_USER_ID, 's1', 'mixed');
    open('/app/home', {}, false);
    await new Promise((r) => setTimeout(r, 100));
    expect(rated()).toEqual([]);
    expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(1);
  });

  it('sends all three once the profile is complete, and removes them', async () => {
    ['s1', 's2', 's3'].forEach((s) => holdRating(FAKE_USER_ID, s, 'strong'));
    open('/app/home');
    await waitFor(() => expect(rated()).toHaveLength(3));
    expect(rated()).toEqual(['s1', 's2', 's3']);
    await waitFor(() => expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(0));
    expect(rateCalls()).toBe(1);
    expect(getSession).toHaveBeenCalledTimes(1);
  });

  it('each rating stands alone: saved and refused-for-good leave, profile_incomplete stays', async () => {
    ['s1', 's2', 's3'].forEach((s) => holdRating(FAKE_USER_ID, s, 'strong'));
    firstRate(() => Promise.resolve({ data: {}, error: null }), () => Promise.resolve({ data: null, error: { code: 'P0002', message: 'event not found' } }),
      () => Promise.resolve({ data: null, error: { code: '42501', message: 'profile_incomplete' } }));
    open('/app/home');
    await waitFor(() => expect(heldRatingsFor(FAKE_USER_ID).map((e) => e.seriesId)).toEqual(['s3']));
    expect(rateCalls()).toBe(1);
  });

  it('an error about the whole call (even 22023) keeps every entry', async () => {
    ['s1', 's2'].forEach((s) => holdRating(FAKE_USER_ID, s, 'strong'));
    rpc.mockResolvedValue({ data: null, error: { code: '22023', message: 'at most 100 per call' } });
    open('/app/home');
    await waitFor(() => expect(rateCalls()).toBe(1));
    await new Promise((r) => setTimeout(r, 50));
    expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(2);
  });

  it('a newer tap on the same series replaces the older one', () => {
    holdRating(FAKE_USER_ID, 's1', 'mixed');
    holdRating(FAKE_USER_ID, 's1', 'strong');
    expect(heldRatingsFor(FAKE_USER_ID).map((e) => e.level)).toEqual(['strong']);
  });

  it('an incomplete profile sends none', async () => {
    holdRating(FAKE_USER_ID, 's1', 'mixed');
    open('/app/home', { first_name: null, avatar_url: null });
    await new Promise((r) => setTimeout(r, 150));
    expect(rated()).toEqual([]);
    expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(1);
  });

  it('a refusal for good removes the entry', async () => {
    holdRating(FAKE_USER_ID, 's1', 'mixed');
    rpc.mockResolvedValue({ data: null, error: { code: 'P0002', message: 'no such series' } });
    open('/app/home');
    await waitFor(() => expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(0));
    expect(rated()).toHaveLength(1);
  });

  it('a network error keeps every entry, with no retry loop', async () => {
    holdRating(FAKE_USER_ID, 's1', 'mixed');
    holdRating(FAKE_USER_ID, 's2', 'mixed');
    firstRate(() => Promise.reject(new Error('offline')));
    open('/app/home');
    await waitFor(() => expect(rated()).toHaveLength(2));
    await new Promise((r) => setTimeout(r, 150));
    expect(rated()).toHaveLength(2);
    expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(2);
  });

  it("another person's entry is not sent", async () => {
    holdRating('someone-else', 's9', 'mixed');
    holdRating(FAKE_USER_ID, 's1', 'mixed');
    open('/app/home');
    await waitFor(() => expect(rated()).toHaveLength(1));
    expect(rated()).toEqual(['s1']);
    expect(heldRatingsFor('someone-else')).toHaveLength(1);
  });

  it('the person changes while the first call is pending: the second call is not sent, and its entry stays stored', async () => {
    MANY.forEach((s) => holdRating(FAKE_USER_ID, s, 'mixed'));
    let release: (v: unknown) => void = () => {};
    firstRate(() => new Promise((r) => { release = r; }));
    const view = open('/app/home');
    await waitFor(() => expect(rateCalls()).toBe(1));
    setTestUser({ id: 'someone-else' });
    await act(async () => { view.queryClient.setQueryData(myDancerEditKey(FAKE_USER_ID), makeProfile({ ...FINISHED, first_name: 'Bea' })); await new Promise((r) => setTimeout(r, 20)); });
    await act(async () => { release({ data: null, error: null }); });
    await new Promise((r) => setTimeout(r, 150));
    expect(rateCalls()).toBe(1);
    expect(heldRatingsFor(FAKE_USER_ID).map((e) => e.seriesId)).toEqual(['s200']);
  });

  it('a newer tap on the same event made while its send is pending survives', async () => {
    holdRating(FAKE_USER_ID, 's1', 'mixed');
    let release: (v: unknown) => void = () => {};
    firstRate(() => new Promise((r) => { release = r; }));
    open('/app/home');
    await waitFor(() => expect(rated()).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 5));
    holdRating(FAKE_USER_ID, 's1', 'strong');
    await act(async () => { release({ data: null, error: null }); });
    await new Promise((r) => setTimeout(r, 50));
    expect(heldRatingsFor(FAKE_USER_ID).map((e) => e.level)).toEqual(['strong']);
  });

  it('the same person re-renders while a send is pending: no double send, and the run carries on', async () => {
    MANY.forEach((s) => holdRating(FAKE_USER_ID, s, 'strong'));
    let release: (v: unknown) => void = () => {};
    firstRate(() => new Promise((r) => { release = r; }));
    const view = open('/app/home');
    await waitFor(() => expect(rateCalls()).toBe(1));
    await act(async () => { view.queryClient.setQueryData(myDancerEditKey(FAKE_USER_ID), makeProfile({ ...FINISHED, first_name: 'Bea' })); await new Promise((r) => setTimeout(r, 20)); });
    await act(async () => { release({ data: null, error: null }); });
    await waitFor(() => expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(0));
    expect(rated()).toEqual(MANY);
    expect(rateCalls()).toBe(2);
  });

  it('shell unmounted and another person signed in: a pending send released sends nothing more', async () => {
    MANY.forEach((s) => holdRating(FAKE_USER_ID, s, 'mixed'));
    let release: (v: unknown) => void = () => {};
    firstRate(() => new Promise((r) => { release = r; }));
    open('/app/home');
    await waitFor(() => expect(rateCalls()).toBe(1));
    cleanup();
    setTestUser({ id: 'someone-else' });
    await act(async () => { release({ data: null, error: null }); });
    await new Promise((r) => setTimeout(r, 100));
    expect(rated()).toEqual(MANY.slice(0, 100));
  });

  it('shell unmounted, storage cleared, same person signed in again: a pending send released sends nothing more', async () => {
    MANY.forEach((s) => holdRating(FAKE_USER_ID, s, 'mixed'));
    let release: (v: unknown) => void = () => {};
    firstRate(() => new Promise((r) => { release = r; }));
    open('/app/home');
    await waitFor(() => expect(rateCalls()).toBe(1));
    cleanup();
    localStorage.clear();
    await act(async () => { release({ data: null, error: null }); });
    await new Promise((r) => setTimeout(r, 100));
    expect(rated()).toEqual(MANY.slice(0, 100));
  });

  it('a failing session read stops the run and removes nothing', async () => {
    ['s1', 's2'].forEach((s) => holdRating(FAKE_USER_ID, s, 'mixed'));
    getSession.mockRejectedValue(new Error('offline'));
    open('/app/home');
    await waitFor(() => expect(getSession).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 100));
    expect(rated()).toEqual([]);
    expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(2);
  });

  it('StrictMode: exactly one call per entry', async () => {
    configure({ reactStrictMode: true });
    try {
      ['s1', 's2'].forEach((s) => holdRating(FAKE_USER_ID, s, 'strong'));
      open('/app/home');
      await waitFor(() => expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(0));
      await new Promise((r) => setTimeout(r, 100));
      expect(rated()).toEqual(['s1', 's2']);
    } finally {
      configure({ reactStrictMode: false });
    }
  });

  it('an 8 day old entry is dropped', () => {
    localStorage.setItem(HELD_RATINGS_KEY, JSON.stringify([{ userId: FAKE_USER_ID, seriesId: 's1', level: 'mixed', at: Date.now() - 8 * DAY }, { bad: true }]));
    expect(heldRatingsFor(FAKE_USER_ID)).toEqual([]);
  });
});

describe('welcome redirect for a finished profile', () => {
  it('goes Home when the partner question is unanswered (switch on)', async () => {
    const r = open('/app/welcome');
    await waitFor(() => expect(r.location()).toBe('/app/home'));
  });

  it('switch off: the partner question is still asked', async () => {
    const r = open('/app/welcome', {}, false);
    await r.findByTestId('onboarding-partner');
  });

  it('no redirect with the photo missing', async () => {
    const r = open('/app/welcome', { avatar_url: null, looking_for_partner: false });
    await r.findByTestId('onboarding-photo');
    expect(r.location()).toBe('/app/welcome');
  });

  it('?step=bio still shows the bio screen', async () => {
    const r = open('/app/welcome?step=bio');
    await r.findByTestId('onboarding-bio');
  });
});
