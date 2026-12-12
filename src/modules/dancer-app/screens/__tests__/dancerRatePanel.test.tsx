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
  panel: true,
}));
vi.mock('@/modules/dancer-app/screens/nights/heldRatings', async (importOriginal) => ({ ...(await importOriginal<object>()), get RATE_PANEL_ENABLED() { return h.panel; } }));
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
import { FAKE_USER_ID as UID } from '@/modules/dancer-app/api/fixtures';
import { heldRatingsFor } from '../nights/heldRatings';

const ev = (id: string, name: string) => ({ event_id: id, name, is_cancelled: false });
const open = (profile: Parameters<typeof makeProfile>[0] = {}) => {
  vi.stubEnv('VITE_ENABLE_DANCER_RATE_AND_GROUP', 'true');
  return renderInShell({ path: '/app/nights', backend: { shape: 'emptyStub', profile: makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower', avatar_url: 'https://x.test/a.jpg', ...profile }) } });
};
const called = (fn: string) => h.calls.filter((c) => c[0] === fn);
const q = () => screen.findByTestId('rate-panel-q');
const count = () => screen.getByTestId('rate-panel-count').textContent;
const answer = async (level: string) => fireEvent.click(await screen.findByTestId(`rate-panel-${level}`));

beforeEach(() => {
  h.on = true; h.panel = true; h.going = { upcoming: [], past: [] }; h.calls = []; h.weeks = [[ev('a', 'Alpha'), ev('b', 'Beta'), ev('c', 'Gamma')]];
  h.levels = { a: null, b: null, c: null }; h.levelsFail = false; h.weekFail = []; h.rate = null;
  localStorage.clear(); sessionStorage.clear();
});
afterEach(() => { cleanup(); resetShell(); vi.unstubAllEnvs(); });

describe.each([['NightsScreen (going on)', true], ['NightsOff (going off)', false]])('rate panel via %s', (_n, going) => {
  beforeEach(() => { h.on = going; });

  it('shows the first unrated event, the three answers, Skip and "1 of 3"', async () => {
    h.levels = { a: 'mixed', b: null, c: null };
    open();
    expect((await q()).textContent).toBe('What was the dancer level at Beta?');
    expect(['Mostly beginners', 'Mixed', 'Advanced'].every((t) => screen.getByText(t))).toBe(true);
    expect(count()).toBe('1 of 2');
    expect(screen.queryByTestId('rate-row')).toBeNull();
  });

  it('Advanced saves strong, then advances', async () => {
    open();
    await q();
    await answer('strong');
    await waitFor(() => expect((screen.getByTestId('rate-panel-q')).textContent).toContain('Beta'));
    expect(called('rate_series_level_p5_v1')[0][1]).toEqual({ p_series_id: 'a', p_level: 'strong' });
    expect(count()).toBe('1 of 2');
  });

  it('Skip advances without saving; the count keeps the skipped one', async () => {
    open();
    await q();
    fireEvent.click(screen.getByTestId('rate-panel-skip'));
    await waitFor(() => expect(screen.getByTestId('rate-panel-q').textContent).toContain('Beta'));
    expect(called('rate_series_level_p5_v1')).toHaveLength(0);
    expect(count()).toBe('2 of 3');
  });

  it('a failed save stays on the same event, with the message, answers still tappable', async () => {
    h.rate = async () => ({ data: null, error: { message: 'boom' } });
    open();
    await q();
    await answer('mixed');
    await screen.findByText('Couldn\u2019t save your answer. Please try again.');
    expect(screen.getByTestId('rate-panel-q').textContent).toContain('Alpha');
    expect((screen.getByTestId('rate-panel-mixed') as HTMLButtonElement).disabled).toBe(false);
  });

  it('own event: the message shows and Skip still works', async () => {
    h.rate = async () => ({ data: null, error: { message: 'organisers cannot rate their own event' } });
    open();
    await q();
    await answer('mixed');
    await screen.findByText('You can\u2019t rate your own event.');
    fireEvent.click(screen.getByTestId('rate-panel-skip'));
    await waitFor(() => expect(screen.getByTestId('rate-panel-q').textContent).toContain('Beta'));
  });

  it('held (profile incomplete): the held message and link show, and the queue advances', async () => {
    open({ first_name: null, avatar_url: null });
    await q();
    await answer('mixed');
    await screen.findByTestId('rate-held');
    expect(screen.getByText('Finish my profile')).toBeTruthy();
    expect(screen.getByTestId('rate-panel-q').textContent).toContain('Beta');
    expect(called('rate_series_level_p5_v1')).toHaveLength(0);
    expect(heldRatingsFor(UID)).toHaveLength(1);
  });

  it('all rated: "All rated. Thanks." only after at least one was rated', async () => {
    h.weeks = [[ev('a', 'Alpha')]]; h.levels = { a: null };
    open();
    await q();
    expect(screen.queryByText('All rated. Thanks.')).toBeNull();
    await answer('mixed');
    await screen.findByText('All rated. Thanks.');
  });

  it('everything already rated on arrival: no thanks line', async () => {
    h.levels = { a: 'mixed', b: 'mixed', c: 'mixed' };
    open();
    await screen.findByTestId('rate-list');
    await waitFor(() => expect(called('series_my_levels_p5_v1').length).toBeGreaterThan(0));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText('All rated. Thanks.')).toBeNull();
    expect(screen.queryByTestId('rate-panel')).toBeNull();
  });

  it('an empty week keeps the live note and offers earlier events', async () => {
    h.weeks = [[]]; h.levels = {};
    open();
    await screen.findByText('No events to rate that week.');
    expect(screen.getByText('Show earlier events')).toBeTruthy();
  });

  it('Show earlier events keeps the current event by id', async () => {
    h.weeks = [[ev('b', 'Beta')], [ev('a', 'Alpha')]]; h.levels = { a: null, b: null };
    open();
    expect((await q()).textContent).toContain('Beta');
    fireEvent.click(await screen.findByTestId('rate-panel-skip'));
    await screen.findByText('Show earlier events');
    fireEvent.click(screen.getByText('Show earlier events'));
    await waitFor(() => expect(screen.getByTestId('rate-panel-q').textContent).toContain('Alpha'));
  });

  it('flag off: the old list', async () => {
    h.panel = false;
    open();
    expect(await screen.findAllByTestId('rate-row')).toHaveLength(3);
    expect(screen.queryByTestId('rate-panel')).toBeNull();
  });
});

describe('signed out', () => {
  it('renders nothing', () => {
    setFakeBackend(createFakeBackend({ profile: makeProfile({ based_city_id: CITY_LONDON.id }) }));
    setTestUser(null);
    const qc = new QueryClient();
    const { container } = render(
      <QueryClientProvider client={qc}><MemoryRouter><RateList hasPast={false} onSeePast={() => {}} /></MemoryRouter></QueryClientProvider>,
    );
    expect(container.innerHTML).toBe('');
  });
});
