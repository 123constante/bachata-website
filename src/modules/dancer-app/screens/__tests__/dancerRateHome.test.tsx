// @vitest-environment jsdom
/** S4b: Home "Rate an event" card, held votes from past nights (one store), group city line. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { CardView } from '../tickets/model';

const h = vi.hoisted(() => ({
  loading: false,
  rateRpc: [] as Array<{ data: unknown; error: { message: string } | null }>,
  rateCalls: 0,
  cities: [] as unknown[],
  hold: null as null | Promise<void>,
}));
vi.mock('../nights/partyWeekPickerLazy', () => ({ PartyWeekPicker: () => <section data-testid="party-week-picker" /> }));
vi.mock('../tickets/useTicketCard', () => ({ useTicketCard: () => ({ view: { kind: 'none' } as CardView, retry: () => undefined }) }));
vi.mock('../nights/useMyNights', () => ({
  useMyNights: () => ({ on: true, isLoading: false, isError: false, retry: () => undefined, todayKey: '2026-12-01', nights: { upcoming: [], past: [] }, goingCount: 0 }),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', is_anonymous: false } }) }));
vi.mock('../../api/useMyDancerEdit', () => ({
  useMyDancerEdit: () => ({ data: { based_city_id: 'c-lon', city_name: 'London' } }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: async (fn: string) => {
      if (fn === 'series_level_summary_p5_v1') return { data: { series_id: 's1', vote_count: 0, threshold: 5, counts: null, derived_level: null, my_level: null }, error: null };
      if (fn === 'rate_series_level_p5_v1') { h.rateCalls += 1; return h.rateRpc.length > 1 ? h.rateRpc.shift() : h.rateRpc[0]; }
      return { data: null, error: null };
    },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string) => {
    if (fn === 'get_party_week_v1') {
      const dates = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'];
      return { data: { ok: true, hidden: false, today: dates[0], days: dates.map((date, i) => ({ date, state: i === 0 ? 'in' : 'none', city_id: i === 0 ? 'c-lon' : null, city_name: i === 0 ? 'London' : null, chat_id: null, closes_at: null })) }, error: null };
    }
    return { data: { ok: true, muted: false, unread: 0 }, error: null };
  },
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ from: () => ({ select: () => ({ eq: () => ({ order: async () => { if (h.hold) await h.hold; return { data: h.cities, error: null }; } }) }) }) }),
}));

import PosterHomePlain from '../home/poster/PosterHomePlain';
import PartyWeekPicker from '../nights/PartyWeekPicker';
import { LevelVote } from '../nights/LevelVote';
import { holdRating, heldRatingsFor } from '../nights/heldRatings';
import { PENDING_LEVEL_RATING_KEY } from '@/lib/pendingLevelRating';
import { CITY_LONDON, makeProfile } from '../../api/fixtures';

const PROFILE = makeProfile({ first_name: 'Ana', based_city_id: CITY_LONDON.id });
const DAY = 24 * 60 * 60 * 1000;
const flag = (on: boolean) => vi.stubEnv('VITE_ENABLE_DANCER_RATE_AND_GROUP', on ? 'true' : 'false');
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const home = (o: { rate?: ReactNode; focusLoading?: boolean } = {}) => render(
  <QueryClientProvider client={client()}>
    <MemoryRouter initialEntries={['/app']}>
      <Routes>
        <Route path="/app" element={<PosterHomePlain profile={PROFILE} went={13} night={null} goingCount={null} focusLoading={o.focusLoading ?? false} rate={o.rate ?? null} />} />
        <Route path="/app/nights" element={<div data-testid="nights-route" />} />
        <Route path="*" element={<div data-testid="other-route" />} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(() => { localStorage.clear(); h.rateCalls = 0; h.rateRpc = [{ data: null, error: null }]; h.cities = []; h.hold = null; flag(true); vi.stubEnv('VITE_ENABLE_PARTY_WEEK', 'true'); vi.stubEnv('VITE_ENABLE_PARTY_CHAT', 'true'); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe('Home invite card', () => {
  it('1 switch off: no card', () => {
    flag(false);
    home();
    expect(screen.queryByTestId('rate-invite')).toBeNull();
  });

  it('2 "Rate last night" showing: no invite', () => {
    home({ rate: <a data-testid="rate-node" href="/app/nights">Rate last night</a> });
    expect(screen.getByTestId('rate-node')).toBeTruthy();
    expect(screen.queryByTestId('rate-invite')).toBeNull();
  });

  it('3 Home loading: no card, then it appears', () => {
    const view = home({ focusLoading: true });
    expect(screen.queryByTestId('rate-invite')).toBeNull();
    view.rerender(
      <QueryClientProvider client={client()}>
        <MemoryRouter><PosterHomePlain profile={PROFILE} went={13} night={null} goingCount={null} focusLoading={false} rate={null} /></MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText('Went out lately?')).toBeTruthy();
    expect(screen.getByText('Rate the dancing at the events you went to.')).toBeTruthy();
  });

  it('shows just above the group box', () => {
    home();
    const card = screen.getByTestId('rate-invite');
    const box = screen.getByTestId('party-week-picker');
    expect(card.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('4 the button goes to Nights', () => {
    home();
    fireEvent.click(screen.getByRole('link', { name: 'Rate an event' }));
    expect(screen.getByTestId('nights-route')).toBeTruthy();
  });
});

describe('LevelVote held answers', () => {
  const vote = (complete = false) => (
    <QueryClientProvider client={client()}>
      <MemoryRouter><LevelVote seriesId="s1" profileComplete={complete} /></MemoryRouter>
    </QueryClientProvider>
  );
  const refused = { data: null, error: { message: 'profile_incomplete' } };
  const tap = async (level: string) => fireEvent.click(await screen.findByTestId(`vote-s1-${level}`));

  it('1 switch off: nothing in the held store; the one-slot store is used as before', async () => {
    flag(false);
    h.rateRpc = [refused];
    render(vote());
    await tap('mixed');
    await screen.findByTestId('level-vote-held');
    expect(heldRatingsFor('u1')).toHaveLength(0);
    expect(localStorage.getItem(PENDING_LEVEL_RATING_KEY)).not.toBeNull();
  });

  it('5 held vote: in the 7 day store for this user, one-slot store empty', async () => {
    h.rateRpc = [refused];
    render(vote());
    await tap('mixed');
    await screen.findByTestId('level-vote-held');
    expect(screen.getByText(/Finish your profile to rate\./)).toBeTruthy();
    const held = heldRatingsFor('u1');
    expect(held.map((e) => [e.seriesId, e.level])).toEqual([['s1', 'mixed']]);
    expect(held[0].at).toBeGreaterThan(Date.now() - DAY);
    expect(localStorage.getItem(PENDING_LEVEL_RATING_KEY)).toBeNull();
  });

  it('6 a second held tap on the same series replaces the first level', async () => {
    h.rateRpc = [refused];
    render(vote());
    await tap('mixed');
    await screen.findByTestId('level-vote-held');
    await tap('strong');
    await waitFor(() => expect(h.rateCalls).toBe(2));
    await waitFor(() => expect(heldRatingsFor('u1').map((e) => e.level)).toEqual(['strong']));
  });

  it('offline when the profile is finished: the stashed vote is kept, not sent', async () => {
    flag(false);
    h.rateRpc = [refused];
    const view = render(vote(false));
    await tap('mixed');
    await screen.findByTestId('level-vote-held');
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    view.rerender(vote(true));
    await new Promise((r) => setTimeout(r, 60));
    expect(h.rateCalls).toBe(1);
    expect(localStorage.getItem(PENDING_LEVEL_RATING_KEY)).not.toBeNull();
    vi.restoreAllMocks();
  });

  it('7 saved vote and failed vote: nothing held', async () => {
    h.rateRpc = [{ data: null, error: null }];
    const a = render(vote());
    await tap('mixed');
    await waitFor(() => expect(h.rateCalls).toBe(1));
    expect(heldRatingsFor('u1')).toHaveLength(0);
    a.unmount();
    h.rateRpc = [{ data: null, error: { message: 'network down' } }];
    render(vote());
    await tap('strong');
    await screen.findByRole('alert');
    expect(heldRatingsFor('u1')).toHaveLength(0);
    expect(localStorage.getItem(PENDING_LEVEL_RATING_KEY)).toBeNull();
  });

  it('8 profile completed later: LevelVote does not replay; the held store (existing sender) owns it, so one send', async () => {
    h.rateRpc = [refused];
    const view = render(vote(false));
    await tap('mixed');
    await screen.findByTestId('level-vote-held');
    expect(h.rateCalls).toBe(1);
    view.rerender(vote(true));
    await new Promise((r) => setTimeout(r, 60));
    expect(h.rateCalls).toBe(1);
    expect(heldRatingsFor('u1')).toHaveLength(1);
    // The existing sender sends held entries once and removes them; a stale entry is not sent twice by LevelVote.
    holdRating('u1', 's1', 'mixed');
    expect(heldRatingsFor('u1')).toHaveLength(1);
  });
});

describe('Group city line', () => {
  const LON = { id: 'c-lon', name: 'London' };
  const MAN = { id: 'c-man', name: 'Manchester' };
  const picker = () => render(
    <QueryClientProvider client={client()}>
      <MemoryRouter><PartyWeekPicker where="home" /></MemoryRouter>
    </QueryClientProvider>,
  );
  const pickBox = async () => (await screen.findByTestId('party-pick-in')).textContent ?? '';
  const label = () => screen.getByTestId('party-day-2026-12-01').getAttribute('aria-label') ?? '';


  it('9 one city: no city name', async () => {
    h.cities = [LON];
    picker();
    const text = await pickBox();
    await waitFor(() => expect(label()).not.toContain('London'));
    expect(text).not.toContain('London group');
  });

  it('9 two cities: name shown in text and aria label', async () => {
    h.cities = [LON, MAN];
    picker();
    await waitFor(() => expect(label()).toContain("you're in London"));
    expect(await pickBox()).toContain('London group');
  });

  it('9 cities still loading: no city name, then the name appears', async () => {
    h.cities = [LON, MAN];
    let release: () => void = () => {};
    h.hold = new Promise<void>((r) => { release = r; });
    picker();
    const text = await pickBox();
    expect(label()).not.toContain('London');
    expect(text).not.toContain('London group');
    release();
    await waitFor(() => expect(label()).toContain('London'));
  });
});
