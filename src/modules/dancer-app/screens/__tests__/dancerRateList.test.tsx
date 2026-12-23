// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  on: true,
  going: { upcoming: [], past: [] } as unknown,
  calls: [] as Array<[string, Record<string, unknown> | undefined]>,
  weeks: [] as unknown[][],
  levels: {} as Record<string, string | null>,
  levelsFail: false,
  weekFail: [] as boolean[],
  rate: null as null | ((a: Record<string, unknown>) => Promise<unknown>),
}));
vi.mock('@/lib/goingCheckin', () => ({ get GOING_CHECKIN_ENABLED() { return h.on; } }));
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('@/contexts/CityContext', () => ({
  CityProvider: ({ children }: { children: ReactNode }) => children,
  useCity: () => ({ citySlug: 'london-gb', setCitySlug: () => {} }),
}));
const { client } = vi.hoisted(() => {
const rpc = async (fn: string, args?: Record<string, unknown>) => {
  h.calls.push([fn, args]);
  if (fn === 'get_my_going_v1') return { data: h.going, error: null };
  if (fn === 'series_level_summary_p5_v1') return { data: null, error: null };
  if (fn === 'get_calendar_events_v2') {
    const n = h.calls.filter((c) => c[0] === fn).length - 1;
    if (h.weekFail[n]) return { data: null, error: { message: 'offline' } };
    return { data: h.weeks[n] ?? [], error: null };
  }
  if (fn === 'series_my_levels_p5_v1') {
    if (h.levelsFail) return { data: null, error: { message: 'boom' } };
    const ids = (args?.p_series_ids as string[]).filter((i) => i in h.levels);
    return { data: { ok: true, levels: Object.fromEntries(ids.map((i) => [i, h.levels[i]])) }, error: null };
  }
  if (fn === 'rate_series_level_p5_v1') return h.rate ? h.rate(args ?? {}) : { data: null, error: null };
  return { data: null, error: null };
};
const client = {
  rpc,
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { slug: 'london-gb' }, error: null }) }) }) }),
  auth: { getSession: async () => ({ data: { session: null }, error: null }) },
};
  return { client };
});
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => client }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: client }));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { CITY_LONDON, FAKE_USER_ID, makeProfile } from '@/modules/dancer-app/api/fixtures';
import { setTestUser } from '@/modules/dancer-app/shell/testAuth';
import { myDancerEditKey } from '@/modules/dancer-app/api/useMyDancerEdit';
import { setFakeBackend } from '@/modules/dancer-app/api/rpc';
import { createFakeBackend } from '@/modules/dancer-app/api/fakeBackend';
import { ViewOnlyContext } from '@/modules/dancer-app/gate/viewOnly';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react';
import { RateList } from '../nights/RateList';
import { HELD_RATINGS_KEY, heldRatingsFor, holdRating } from '../nights/heldRatings';
import { PENDING_LEVEL_RATING_KEY } from '@/lib/pendingLevelRating';
import { MAX_WEEKS } from '../nights/RateList';
import { night } from '../nights/__tests__/goingShapes';

const ev = (id: string, name: string, over: Record<string, unknown> = {}) => ({ event_id: id, name, is_cancelled: false, ...over });
const open = (profile: Parameters<typeof makeProfile>[0] = {}, enabled = true) => {
  vi.stubEnv('VITE_ENABLE_DANCER_RATE_AND_GROUP', enabled ? 'true' : 'false');
  return renderInShell({ path: '/app/nights', backend: { shape: 'emptyStub', profile: makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', ...profile }) } });
};
/** RateList on its own (no auth guard around it), for the signed-out and view-only cases. */
const direct = (o: { signedOut?: boolean; viewOnly?: boolean; profileFails?: boolean }) => {
  vi.stubEnv('VITE_ENABLE_DANCER_RATE_AND_GROUP', 'true');
  setFakeBackend(createFakeBackend({ profile: makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg' }) }));
  setTestUser(o.signedOut ? null : { id: FAKE_USER_ID });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  if (o.profileFails) {
    qc.setQueryDefaults(myDancerEditKey(FAKE_USER_ID), { retryOnMount: false });
    void qc.prefetchQuery({ queryKey: myDancerEditKey(FAKE_USER_ID), queryFn: () => Promise.reject(new Error('read failed')), retry: false });
  }
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ViewOnlyContext.Provider value={o.viewOnly === true}>
          <RateList hasPast={false} onSeePast={() => {}} />
        </ViewOnlyContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const called = (fn: string) => h.calls.filter((c) => c[0] === fn);
const btn = (id: string, level: string) => screen.findByTestId(`rate-${id}-${level}`);
const names = () => screen.getAllByTestId('rate-row').map((r) => r.querySelector('.rl-name')?.textContent);

beforeEach(() => {
  h.on = true; h.going = { upcoming: [], past: [] }; h.calls = []; h.weeks = [[ev('a', 'Alpha'), ev('b', 'Beta')]];
  h.levels = { a: null, b: null }; h.levelsFail = false; h.weekFail = []; h.rate = null;
  localStorage.clear(); sessionStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); resetShell(); vi.unstubAllEnvs(); });

describe('where it shows', () => {
  it('switch off: Nights exactly as today, no list, no event read', async () => {
    open({}, false);
    await screen.findByTestId('nights-empty');
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByTestId('rate-list')).toBeNull();
    expect(called('get_calendar_events_v2')).toHaveLength(0);
  });

  it('no nights at all: the card and the list replace the empty state; past events are asked for', async () => {
    open();
    await screen.findByText('Went out lately?');
    expect(await screen.findAllByTestId('rate-row')).toHaveLength(2);
    expect(screen.queryByTestId('nights-empty')).toBeNull();
    expect(called('get_calendar_events_v2')[0][1]).toMatchObject({ p_include_past: true, city_slug_param: 'london-gb' });
  });

  it('past nights only: a button scrolls to the past section, no list, no read', async () => {
    h.going = { upcoming: [], past: [night('c', 'Gamma', -3)] };
    open();
    fireEvent.click(await screen.findByTestId('rate-past'));
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(screen.queryByTestId('rate-row')).toBeNull();
    expect(called('get_calendar_events_v2')).toHaveLength(0);
  });

  it('an upcoming night: nothing new', async () => {
    h.going = { upcoming: [night('a', 'Alpha', 2)], past: [] };
    open();
    await screen.findByTestId('nights-upcoming');
    expect(screen.queryByTestId('rate-list')).toBeNull();
  });

  it('no flash while nights load', async () => {
    open();
    expect(screen.queryByTestId('rate-list')).toBeNull();
    await screen.findByTestId('rate-list');
  });

  it('no home city: says so, links to the edit screen, reads nothing', async () => {
    open({ based_city_id: null, city_name: null });
    const note = await screen.findByTestId('rate-no-city');
    expect(note.textContent).toContain('Add your city to see events.');
    expect(note.querySelector('a')?.getAttribute('href')).toBe('/app/me/edit?focus=city');
    expect(called('get_calendar_events_v2')).toHaveLength(0);
  });
});

describe('going switch off (production today)', () => {
  it('rate switch on: the list shows, not the empty state, and no going read', async () => {
    h.on = false;
    open();
    expect(await screen.findAllByTestId('rate-row')).toHaveLength(2);
    expect(screen.queryByTestId('nights-empty')).toBeNull();
    expect(called('get_my_going_v1')).toHaveLength(0);
  });

  it('rate switch off: the empty state, no list, no going read', async () => {
    h.on = false;
    open({}, false);
    await screen.findByTestId('nights-empty');
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByTestId('rate-list')).toBeNull();
    expect(called('get_my_going_v1')).toHaveLength(0);
    expect(called('get_calendar_events_v2')).toHaveLength(0);
  });
});

describe('the list', () => {
  it('drops cancelled, shows a weekly series once, A to Z, leaves out non-public series', async () => {
    h.weeks = [[ev('z', 'Zouk Night'), ev('w', 'Weekly', { occurrence_id: '1' }), ev('w', 'Weekly', { occurrence_id: '2' }), ev('c', 'Cancelled', { is_cancelled: true }), ev('p', 'Private'), ev('a', 'alpha class', { type: 'class' })]];
    h.levels = { z: null, w: null, a: null, c: null };
    open();
    await screen.findAllByTestId('rate-row');
    expect(names()).toEqual(['alpha class', 'Weekly', 'Zouk Night']);
  });

  it('server levels and held answers show filled on return', async () => {
    h.levels = { a: 'strong', b: null };
    holdRating(FAKE_USER_ID, 'b', 'mixed');
    open();
    expect((await btn('a', 'strong')).getAttribute('aria-checked')).toBe('true');
    expect((await btn('b', 'mixed')).getAttribute('aria-checked')).toBe('true');
  });

  it('the levels read fails: error with Try again, not an unfilled list', async () => {
    h.levelsFail = true;
    h.weeks = [h.weeks[0], h.weeks[0]];
    open();
    await screen.findByText(/load the events/);
    expect(screen.queryByTestId('rate-row')).toBeNull();
    h.levelsFail = false;
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findAllByTestId('rate-row')).toHaveLength(2);
  });

  it('the profile read fails: the load error with Try again, not "Add your city"', async () => {
    direct({ profileFails: true });
    await screen.findByTestId('rate-profile-retry');
    expect(screen.queryByTestId('rate-no-city')).toBeNull();
    expect(screen.queryByText(/Add your city/)).toBeNull();
  });

  it('an empty week says so and offers more', async () => {
    h.weeks = [[]];
    open();
    await screen.findByText('No events to rate that week.');
    expect(screen.getByTestId('rate-more')).toBeTruthy();
  });
});

describe('show more', () => {
  it('adds earlier weeks without repeats, stops after 4 weeks in total', async () => {
    h.weeks = [[ev('a', 'Alpha')], [ev('a', 'Alpha'), ev('b', 'Beta')], [ev('c', 'Gamma')], [ev('d', 'Delta')]];
    h.levels = { a: null, b: null, c: null, d: null };
    open();
    for (let i = 1; i < MAX_WEEKS; i++) {
      fireEvent.click(await screen.findByTestId('rate-more'));
      await waitFor(() => expect(called('get_calendar_events_v2')).toHaveLength(i + 1));
    }
    await waitFor(() => expect(names()).toEqual(['Alpha', 'Beta', 'Delta', 'Gamma']));
    expect(screen.queryByTestId('rate-more')).toBeNull();
    const starts = called('get_calendar_events_v2').map((c) => c[1]?.range_start as string);
    expect(new Set(starts).size).toBe(4);
  });

  it('tapped twice: one read, with Loading shown', async () => {
    h.weeks = [[ev('a', 'Alpha')], [ev('b', 'Beta')]];
    open();
    const more = await screen.findByTestId('rate-more');
    fireEvent.click(more);
    fireEvent.click(more);
    await waitFor(() => expect(names()).toEqual(['Alpha', 'Beta']));
    expect(called('get_calendar_events_v2')).toHaveLength(2);
  });

  it('a failure keeps the rows already shown', async () => {
    h.weekFail = [false, true];
    open();
    fireEvent.click(await screen.findByTestId('rate-more'));
    await screen.findByText(/load the events/);
    expect(names()).toEqual(['Alpha', 'Beta']);
  });
});

describe('saving', () => {
  it('one tap saves and fills', async () => {
    open();
    fireEvent.click(await btn('a', 'mixed'));
    await screen.findByText('Rated. Tap another to change it.');
    expect(called('rate_series_level_p5_v1')[0][1]).toEqual({ p_series_id: 'a', p_level: 'mixed' });
    expect((await btn('a', 'mixed')).getAttribute('aria-checked')).toBe('true');
  });

  it('refused for an incomplete profile: held, filled, the old one-hour slot left alone', async () => {
    localStorage.setItem(PENDING_LEVEL_RATING_KEY, '{}');
    h.rate = async () => ({ data: null, error: { message: 'profile_incomplete' } });
    open();
    fireEvent.click(await btn('a', 'strong'));
    await screen.findByTestId('rate-held');
    expect(heldRatingsFor(FAKE_USER_ID).map((e) => [e.seriesId, e.level])).toEqual([['a', 'strong']]);
    expect(localStorage.getItem(PENDING_LEVEL_RATING_KEY)).toBe('{}');
    expect((await btn('a', 'strong')).getAttribute('aria-checked')).toBe('true');
  });

  it.each([
    ['only the photo missing', { avatar_url: null }, '/app/me/photo?return=%2Fapp%2Fnights'],
    ['more missing', { first_name: null, avatar_url: null }, '/app/welcome'],
  ])('%s: where "Finish my profile" goes', async (_n, profile, href) => {
    open(profile);
    fireEvent.click(await btn('a', 'mixed'));
    await screen.findByTestId('rate-held');
    expect(screen.getByText('Finish my profile').getAttribute('href')).toBe(href);
  });

  it('profile known incomplete: held with no write', async () => {
    open({ first_name: null, avatar_url: null });
    fireEvent.click(await btn('a', 'mixed'));
    await screen.findByTestId('rate-held');
    expect(called('rate_series_level_p5_v1')).toHaveLength(0);
    expect(heldRatingsFor(FAKE_USER_ID)).toHaveLength(1);
  });

  it('re-rating a held row replaces it, no duplicate', async () => {
    open({ first_name: null, avatar_url: null });
    fireEvent.click(await btn('a', 'mixed'));
    fireEvent.click(await btn('a', 'strong'));
    await waitFor(() => expect(heldRatingsFor(FAKE_USER_ID).map((e) => e.level)).toEqual(['strong']));
  });

  it('a successful save removes a held answer for that series', async () => {
    holdRating(FAKE_USER_ID, 'a', 'mixed');
    holdRating(FAKE_USER_ID, 'b', 'mixed');
    open();
    fireEvent.click(await btn('a', 'strong'));
    await screen.findByText('Rated. Tap another to change it.');
    expect(heldRatingsFor(FAKE_USER_ID).map((e) => e.seriesId)).toEqual(['b']);
    expect(localStorage.getItem(HELD_RATINGS_KEY)).toContain('"b"');
  });

  it('other failure fills nothing and can be repeated; an earlier level stays', async () => {
    h.levels = { a: 'strong', b: null };
    h.rate = async () => { throw new Error('offline'); };
    open();
    fireEvent.click(await btn('a', 'mixed'));
    await screen.findByText(/save your answer/);
    expect((await btn('a', 'strong')).getAttribute('aria-checked')).toBe('true');
    expect((await btn('a', 'mixed')).getAttribute('aria-checked')).toBe('false');
    h.rate = null;
    fireEvent.click(await btn('a', 'mixed'));
    await screen.findByText('Rated. Tap another to change it.');
    expect(called('rate_series_level_p5_v1')).toHaveLength(2);
  });

  it('own event: its own message, nothing filled', async () => {
    h.rate = async () => ({ data: null, error: { message: 'organisers cannot rate their own event' } });
    open();
    fireEvent.click(await btn('a', 'mixed'));
    await screen.findByText(/rate your own event/);
    expect((await btn('a', 'mixed')).getAttribute('aria-checked')).toBe('false');
  });

  it('two fast taps on one row: one write; the buttons are disabled while it saves', async () => {
    let release: (v: unknown) => void = () => {};
    h.rate = () => new Promise((r) => { release = r; });
    open();
    const b = await btn('a', 'mixed');
    fireEvent.click(b);
    fireEvent.click(await btn('a', 'strong'));
    expect((b as HTMLButtonElement).disabled).toBe(true);
    expect(called('rate_series_level_p5_v1')).toHaveLength(1);
    await act(async () => { release({ data: null, error: null }); });
    await screen.findByText('Rated. Tap another to change it.');
  });

  it('two rows at once: each keeps its own result', async () => {
    const waiting: Record<string, (v: unknown) => void> = {};
    h.rate = (a) => new Promise((r) => { waiting[a.p_series_id as string] = r; });
    open();
    fireEvent.click(await btn('a', 'mixed'));
    fireEvent.click(await btn('b', 'strong'));
    await waitFor(() => expect(Object.keys(waiting)).toHaveLength(2));
    await act(async () => { waiting.a({ data: null, error: null }); waiting.b({ data: null, error: { message: 'offline' } }); });
    expect((await btn('a', 'mixed')).getAttribute('aria-checked')).toBe('true');
    expect((await btn('b', 'strong')).getAttribute('aria-checked')).toBe('false');
  });

  const switchUser = (view: ReturnType<typeof open>) => {
    setTestUser({ id: 'someone-else' });
    // The tree stays mounted: nudge the profile cache RateList subscribes to, so it re-renders and reads the new user.
    act(() => { view.queryClient.setQueryData(myDancerEditKey(FAKE_USER_ID), makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id })); });
  };

  it('account switch (tree stays mounted) while a save is in flight: the late reply paints and holds nothing', async () => {
    let release: (v: unknown) => void = () => {};
    h.rate = () => new Promise((r) => { release = r; });
    const view = open();
    fireEvent.click(await btn('a', 'strong'));
    await waitFor(() => expect(called('rate_series_level_p5_v1')).toHaveLength(1));
    switchUser(view);
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    await act(async () => { release({ data: null, error: null }); });
    await new Promise((r) => setTimeout(r, 50));
    expect(heldRatingsFor('someone-else')).toEqual([]);
    expect(screen.queryByText('Rated. Tap another to change it.')).toBeNull();
  });

  it('account switch, offline reply: no failure line for the new person', async () => {
    let release: (v: unknown) => void = () => {};
    h.rate = () => new Promise((r) => { release = r; });
    const view = open();
    fireEvent.click(await btn('a', 'strong'));
    await waitFor(() => expect(called('rate_series_level_p5_v1')).toHaveLength(1));
    switchUser(view);
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    await act(async () => { release({ data: null, error: { message: 'offline' } }); });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText(/save your answer/)).toBeNull();
  });

  it('N1: a save that succeeds after the person switched still drops their held answer', async () => {
    let release: (v: unknown) => void = () => {};
    h.rate = () => new Promise((r) => { release = r; });
    holdRating(FAKE_USER_ID, 'a', 'mixed');
    const view = open();
    fireEvent.click(await btn('a', 'strong'));
    await waitFor(() => expect(called('rate_series_level_p5_v1')).toHaveLength(1));
    switchUser(view);
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    await act(async () => { release({ data: null, error: null }); });
    await waitFor(() => expect(heldRatingsFor(FAKE_USER_ID)).toEqual([]));
    expect(screen.queryByText('Rated. Tap another to change it.')).toBeNull();
  });

  it('signed out: nothing shows, nothing is read or written', async () => {
    direct({ signedOut: true });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByTestId('rate-list')).toBeNull();
    expect(called('get_calendar_events_v2')).toHaveLength(0);
    expect(called('rate_series_level_p5_v1')).toHaveLength(0);
  });

  it('view only: a tap writes nothing and holds nothing', async () => {
    direct({ viewOnly: true });
    fireEvent.click(await btn('a', 'strong'));
    await new Promise((r) => setTimeout(r, 50));
    expect(called('rate_series_level_p5_v1')).toHaveLength(0);
    expect(heldRatingsFor(FAKE_USER_ID)).toEqual([]);
    expect((await btn('a', 'strong')).getAttribute('aria-checked')).toBe('false');
  });

  it('leaving the tab and coming back shows the server level', async () => {
    h.weeks = [h.weeks[0], h.weeks[0]];
    const first = open();
    fireEvent.click(await btn('a', 'mixed'));
    await screen.findByText('Rated. Tap another to change it.');
    first.unmount();
    h.levels = { a: 'mixed', b: null };
    open();
    expect((await btn('a', 'mixed')).getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByText('Rated. Tap another to change it.')).toBeNull();
  });
});
