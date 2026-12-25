// @vitest-environment jsdom
/**
 * W2b: Home (/app/home) and Nights (/app/nights), every screen x every shape.
 * The server is a small in-memory fake behind the SAME client modules the app
 * uses (getSupabase / supabase.rpc), so the real mapper, the real level-vote
 * hook and the real pendingLevelRating are exercised. Going P2: the nights are
 * get_my_going_v1's (going only; the fake splits upcoming / past by date the way
 * the RPC does, past most recent first).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';

vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true })); // these specs exercise the check-in surfaces
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));

const h = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  votes: {} as Record<string, string>,
  rateCalls: [] as Array<[string, string]>,
  serverComplete: true,
  events: [] as string[],
  calendar: [] as Record<string, unknown>[],
  city: 'london-gb' as string | null,
  attendanceFails: false,
  rpc: null as unknown as (fn: string, args?: Record<string, unknown>) => Promise<unknown>,
}));
h.rpc = async (fn, args) => {
  if (fn === 'get_my_going_v1') {
    if (h.attendanceFails) return { data: null, error: { message: 'boom' } };
    const t = londonTodayKey();
    const key = (r: Record<string, unknown>) => String(r.occurrence_date);
    return {
      data: {
        upcoming: h.rows.filter((r) => key(r) >= t).sort((a, b) => key(a).localeCompare(key(b))),
        past: h.rows.filter((r) => key(r) < t).sort((a, b) => key(b).localeCompare(key(a))),
      },
      error: null,
    };
  }
  if (fn === 'series_level_summary_p5_v1') {
    const id = String(args?.p_series_id);
    return { data: { series_id: id, vote_count: 1, threshold: 7, counts: null, derived_level: null, my_level: h.votes[id] ?? null }, error: null };
  }
  if (fn === 'series_my_levels_p5_v1') {
    const ids = (args?.p_series_ids ?? []) as string[];
    return { data: { ok: true, levels: Object.fromEntries(ids.map((id) => [id, h.votes[id] ?? null])) }, error: null };
  }
  if (fn === 'rate_series_level_p5_v1') {
    if (!h.serverComplete) return { data: null, error: { message: 'profile_incomplete' } };
    h.rateCalls.push([String(args?.p_series_id), String(args?.p_level)]);
    h.votes[String(args?.p_series_id)] = String(args?.p_level);
    return { data: null, error: null };
  }
  return { data: null, error: { message: `unexpected rpc ${fn}` } };
};


// cities.id -> slug (Home's What's On and Browse events use the dancer's own city, audit M20).
const citiesFrom = () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { slug: 'london-gb' }, error: null }) }) }) });
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ rpc: (f: string, a?: Record<string, unknown>) => h.rpc(f, a), from: citiesFrom }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (f: string, a?: Record<string, unknown>) => h.rpc(f, a) } }));
vi.mock('@/contexts/CityContext', () => ({
  CityProvider: ({ children }: { children: ReactNode }) => children,
  useCity: () => ({ citySlug: h.city, setCitySlug: () => {} }),
}));
vi.mock('@/hooks/useCalendarEventsRpc', () => ({
  useCalendarEvents: ({ enabled }: { enabled?: boolean }) => ({ data: enabled === false ? undefined : h.calendar, isLoading: false, isError: false }),
}));
vi.mock('@/lib/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/analytics')>()),
  trackAnalyticsEvent: (name: string) => { h.events.push(name); },
}));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { DANCER_SHAPES, DANCER_SHAPE_NAMES, FAKE_PROFILE_ID, makeProfile, CITY_LONDON } from '@/modules/dancer-app/api/fixtures';
import { addDaysToKey, londonTodayKey } from '@/lib/londonDate';
import { PENDING_LEVEL_RATING_KEY } from '@/lib/pendingLevelRating';
import { HIDDEN_STATE_LINE } from '@/modules/dancer-app/copy/sharedCopy';
import { GOING_COPY } from '@/modules/going';

const today = londonTodayKey();
const day = (n: number) => addDaysToKey(today, n);
let occ = 0;
/** One get_my_going_v1 night of series (public event) `id`, `n` days from today, 9 PM London, no zone. */
const row = (id: string, name: string, n: number, over: Record<string, unknown> = {}) => ({
  occurrence_id: `occ-${(occ += 1)}`, public_event_id: id, event_title: name, occurrence_date: day(n), starts_at_local: `${day(n)}T21:00:00`,
  venue_id: 'v1', venue_name: 'Camden Club', event_lifecycle: 'live', night_lifecycle: 'scheduled', is_cancelled: false, ...over,
});

beforeEach(() => {
  h.rows = []; h.votes = {}; h.rateCalls = []; h.serverComplete = true; h.events = []; h.calendar = []; h.city = 'london-gb'; h.attendanceFails = false;
  localStorage.clear(); sessionStorage.clear();
});
afterEach(() => { cleanup(); resetShell(); });

const home = (opts: Parameters<typeof renderInShell>[0] = {}) => renderInShell({ path: '/app/home', ...opts });
const nights = (opts: Parameters<typeof renderInShell>[0] = {}) => renderInShell({ path: '/app/nights', ...opts });

describe('Home x attendance shapes', () => {
  // F7 + Going P2: `count` is the "Upcoming nights" tile = the count over get_my_going_v1's
  // upcoming list (not cancelled); the tile === strip table is in dancer-app/__tests__/b1bFinishFixes.
  const cases: Array<{ name: string; rows: () => Record<string, unknown>[]; hero: RegExp | null; count: string; nudge: boolean }> = [
    { name: 'no nights', rows: () => [], hero: null, count: '0', nudge: false },
    { name: 'one upcoming', rows: () => [row('s1', 'Soho Sensual', 4)], hero: /Soho Sensual/, count: '1', nudge: false },
    { name: 'one upcoming, cancelled (no hero, not counted)', rows: () => [row('s2', 'Camden Social', 3, { is_cancelled: true, night_lifecycle: 'cancelled' })], hero: null, count: '0', nudge: false },
    { name: 'past unrated, 2 days ago (nudge)', rows: () => [row('s3', 'Last Thursday', -2)], hero: null, count: '0', nudge: true },
    { name: 'past unrated, 7 days ago (nudge)', rows: () => [row('s3', 'Last Thursday', -7)], hero: null, count: '0', nudge: true },
    { name: 'past unrated, 8 days ago (no nudge)', rows: () => [row('s3', 'Last Thursday', -8)], hero: null, count: '0', nudge: false },
    { name: 'past cancelled (no nudge)', rows: () => [row('s3', 'Last Thursday', -2, { is_cancelled: true, night_lifecycle: 'cancelled' })], hero: null, count: '0', nudge: false },
    { name: 'past rated (no nudge)', rows: () => { h.votes.s3 = 'mixed'; return [row('s3', 'Last Thursday', -2)]; }, hero: null, count: '0', nudge: false },
    { name: 'past, event since ended (no nudge)', rows: () => [row('s3', 'Old Series', -2, { event_lifecycle: 'ended' })], hero: null, count: '0', nudge: false },
  ];
  it.each(cases)('$name', async (c) => {
    h.rows = c.rows();
    home();
    // Option A Home: the next night going ahead is ONE list row (home-row-going); no hero, no count tile.
    await screen.findByTestId('home-list');
    if (c.hero) {
      await waitFor(() => expect(screen.getByTestId('home-row-going').textContent).toMatch(c.hero!));
    } else {
      await waitFor(() => expect(screen.queryByTestId('home-row-going')?.textContent ?? '').not.toMatch(/Soho Sensual|Camden Social|Last Thursday|Old Series/));
      await waitFor(() => expect(screen.queryByText(/Your booked nights\./)).toBeNull());
    }
    // D130: no Browse events control anywhere on Home.
    expect(screen.queryAllByRole('link', { name: /browse events/i })).toHaveLength(0);
    if (c.nudge) expect(await screen.findByTestId('rate-nudge')).toBeTruthy();
    else expect(screen.queryByTestId('rate-nudge')).toBeNull();
  });

  it('shows no fake numbers and no dead "Coming soon" tiles (audit M19)', async () => {
    home();
    await screen.findByTestId('home-list');
    expect(screen.queryByTestId('tile-partners')).toBeNull();
    expect(screen.queryByTestId('tile-views')).toBeNull();
    expect(screen.queryByText(/12 views|coming soon/i)).toBeNull();
  });

  it('the Going row names the NEXT night, not a later one', async () => {
    h.rows = [row('later', 'Later', 9), row('soon', 'Sooner', 2)];
    home();
    await screen.findByTestId('home-list');
    await waitFor(() => expect(screen.getByTestId('home-row-going').textContent).toMatch(/Sooner/));
    expect(screen.getByTestId('home-row-going').textContent).not.toMatch(/Later/);
  });
});

describe('Home x profile shapes', () => {
  it.each(DANCER_SHAPE_NAMES.filter((n) => DANCER_SHAPES[n].signedIn))('renders for shape %s without throwing', async (shape) => {
    home({ backend: { shape } });
    await screen.findByTestId('dancer-screen-home');
    await waitFor(() => expect(document.querySelector('.pl-dancer')).toBeNull());
    expect(screen.queryByText(/Loading your home/)).toBeNull();
  });

  it('unfinished profile: the checklist shows the server-side steps and one next step', async () => {
    home({ backend: { profile: makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id }) } });
    const list = await screen.findByTestId('home-checklist');
    expect(list.textContent).toMatch(/How you dance \u00B7 next/);
    expect(screen.getByTestId('home-next-step').textContent).toBe('Choose how you dance');
  });

  it('no profile: the Message us control itself (Options cannot load without a profile)', async () => {
    home({ backend: { profile: null } });
    const m = await screen.findByTestId('home-claim-card');
    expect(within(m).getByRole('link', { name: 'Message us on WhatsApp' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
    expect(within(m).getByTestId('claim-button')).toBeTruthy();
    expect(within(m).queryByRole('link', { name: 'Options' })).toBeNull();
  });

  it('paused profile: hidden banner links to account settings', async () => {
    home({ backend: { profile: makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, is_active: false }) } });
    const b = await screen.findByTestId('paused-banner');
    expect(b.textContent).toContain(HIDDEN_STATE_LINE);
    expect(within(b).getByRole('link').getAttribute('href')).toBe('/account/settings?from=app') // review #789 S1;
  });

  it('active profile: no hidden banner', async () => {
    home();
    await screen.findByTestId('home-list');
    expect(screen.queryByTestId('paused-banner')).toBeNull();
  });

  it('linked-from-admin: notice on first visit, gone once dismissed, stays gone', async () => {
    const profile = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, linked_from_admin: true });
    const first = home({ backend: { profile } });
    fireEvent.click(await screen.findByRole('button', { name: 'Got it' }));
    expect(screen.queryByTestId('linked-notice')).toBeNull();
    first.unmount(); resetShell();
    home({ backend: { profile } });
    await screen.findByTestId('home-list');
    expect(screen.queryByTestId('linked-notice')).toBeNull();
  });

  it('not linked: no notice', async () => {
    home();
    await screen.findByTestId('home-list');
    expect(screen.queryByTestId('linked-notice')).toBeNull();
  });
});

describe('analytics', () => {
  it('dancer_app_entered fires once per session for a signed-in person', async () => {
    const r = home();
    await screen.findByTestId('home-list');
    r.unmount(); resetShell();
    home();
    await screen.findByTestId('home-list');
    expect(h.events.filter((e) => e === 'dancer_app_entered')).toHaveLength(1);
  });
  it('never for a signed-out visitor', async () => {
    home({ auth: 'signed-out' });
    await waitFor(() => expect(screen.queryByTestId('dancer-screen-home')).toBeNull());
    expect(h.events).toEqual([]);
  });
});

describe('Nights', () => {
  it('empty states name controls that exist', async () => {
    nights();
    // Audit L22: zero nights is ONE state (Going P2: going only, the module's words).
    const empty = await screen.findByTestId('nights-empty');
    expect(empty.textContent).toContain(GOING_COPY.myUpcomingEmpty);
    expect(within(empty).queryAllByRole('link')).toHaveLength(0);
    expect(empty.textContent).toMatch(/Bachata Calendar link at the top left/);
  });

  it('upcoming and past lists with status pills', async () => {
    h.rows = [row('a', 'Alpha', 3), row('b', 'Beta', 5, { is_cancelled: true, night_lifecycle: 'cancelled' }), row('c', 'Gamma', -20)];
    nights();
    const up = await screen.findByTestId('nights-upcoming');
    expect(within(up).getAllByTestId('night-row').map((r) => r.textContent)).toEqual([
      expect.stringMatching(/Alpha.*Going/), expect.stringMatching(/Beta.*Cancelled/),
    ]);
    expect(within(screen.getByTestId('nights-past')).getAllByTestId('night-row')).toHaveLength(1);
  });

  it('the same night reads the same on Home and Nights (one mapper)', async () => {
    h.rows = [row('a', 'Alpha Social', 3)];
    const n = nights();
    const nightRow = (await screen.findAllByTestId('night-row'))[0].textContent ?? '';
    n.unmount(); resetShell();
    home();
    await screen.findByTestId('home-list');
    const going = await screen.findByTestId('home-row-going');
    await waitFor(() => expect(going.textContent).toContain('Alpha Social'));
    // Home keeps the name only (the time and venue live on Nights): the name is the shared bit.
    expect(nightRow).toContain('Alpha Social');
  });

  it('attendance failure: error with retry, no fake empty state', async () => {
    h.attendanceFails = true;
    nights();
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn.t load your nights/);
    expect(screen.queryByTestId('nights-upcoming-empty')).toBeNull();
  });

  it('vote: answer, then "You said", then a second vote REPLACES the first (per series)', async () => {
    h.rows = [row('s1', 'Wk 1', -2), row('s1', 'Wk 1', -9), row('s1', 'Wk 1', -16)];
    nights();
    await waitFor(() => expect(screen.getAllByTestId('night-row')).toHaveLength(3));
    // Review N10: the vote is series-wide, so ONE prompt per series (on its most recent past night).
    const votes = await screen.findAllByTestId('level-vote');
    expect(votes).toHaveLength(1);
    fireEvent.click(within(votes[0]).getByRole('radio', { name: 'Mixed' }));
    await waitFor(() => expect(screen.getAllByText('You said: Mixed')).toHaveLength(1));
    fireEvent.click(screen.getAllByRole('button', { name: 'Change' })[0]);
    fireEvent.click(screen.getAllByRole('radio', { name: 'Strong' })[0]);
    await waitFor(() => expect(screen.getAllByText('You said: Strong')).toHaveLength(1));
    expect(h.rateCalls).toEqual([['s1', 'mixed'], ['s1', 'strong']]);
    expect(Object.keys(h.votes)).toEqual(['s1']);
  });

  it('upcoming nights carry no vote', async () => {
    h.rows = [row('a', 'Alpha', 3)];
    nights();
    await screen.findAllByTestId('night-row');
    expect(screen.queryByTestId('level-vote')).toBeNull();
  });

  it('nudge disappears after voting on Nights', async () => {
    h.rows = [row('s9', 'Last night', -1)];
    const r = home();
    const nudge = await screen.findByTestId('rate-nudge');
    expect(nudge.getAttribute('href')).toBe('/app/nights?focus=s9');
    fireEvent.click(screen.getByTestId('dancer-app-tab-nights'));
    const vote = await screen.findByTestId('level-vote');
    expect(r.location()).toBe('/app/nights');
    fireEvent.click(within(vote).getByRole('radio', { name: 'Strong' }));
    await screen.findByText('You said: Strong');
    fireEvent.click(screen.getByTestId('dancer-app-tab-home'));
    await screen.findByTestId('home-list');
    await waitFor(() => expect(screen.queryByTestId('rate-nudge')).toBeNull());
  });

  it('focus param marks that night', async () => {
    h.rows = [row('s1', 'One', -2), row('s2', 'Two', -3)];
    renderInShell({ path: '/app/nights?focus=s2' });
    const rows = await screen.findAllByTestId('night-row');
    expect(rows.map((r) => r.getAttribute('data-focused'))).toEqual([null, 'true']);
  });

  it('incomplete profile: the vote is HELD, then replays once the profile completes', async () => {
    h.serverComplete = false;
    h.rows = [row('s1', 'Held night', -2)];
    const incomplete = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id, dance_role: 'Follower' });
    const r = nights({ backend: { profile: incomplete } });
    fireEvent.click(await screen.findByRole('radio', { name: 'Mixed' }));
    const held = await screen.findByTestId('level-vote-held');
    expect(held.textContent).toMatch(/Finish your profile to rate/);
    expect(within(held).getByRole('link', { name: 'Finish my profile' }).getAttribute('href')).toBe('/app/me/photo?return=%2Fapp%2Fnights'); // only the photo missing (photo nudge J6)
    expect(localStorage.getItem(PENDING_LEVEL_RATING_KEY)).toContain('"mixed"');
    expect(h.rateCalls).toEqual([]);
    // finish onboarding: the profile becomes complete on the server, the vote replays
    h.serverComplete = true;
    await r.backend.saveMyDancerProfile({ avatar_url: 'https://img.example/a.jpg' });
    expect(r.backend.current()?.complete).toBe(true);
    await (r.queryClient as QueryClient).invalidateQueries({ queryKey: ['my-dancer-edit'] });
    await waitFor(() => expect(h.rateCalls).toEqual([['s1', 'mixed']]));
    await screen.findByText('You said: Mixed');
    expect(localStorage.getItem(PENDING_LEVEL_RATING_KEY)).toBeNull();
    expect(FAKE_PROFILE_ID).toBeTruthy();
  });
});
