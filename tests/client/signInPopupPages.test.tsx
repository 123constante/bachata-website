// @vitest-environment jsdom
/**
 * The pages behind the sign-in popup (switch on): the event page's going box, "who's coming" and dance level, and the
 * festivals page. The real popup and hook run; only supabase and the reads are mocked. Proves the tap is held until the
 * sign-in is over, the popup outlives the session, and an unfinished profile (J3) keeps the tap.
 */
import { Suspense, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installJsdomPolyfills } from './jsdomPolyfills';

const h = vi.hoisted(() => ({
  user: null as null | Record<string, unknown>, listeners: new Set<() => void>(),
  rpc: vi.fn(), send: vi.fn(), verify: vi.fn(), accept: vi.fn(), swap: vi.fn(),
  complete: true, going: false, flags: {} as Record<string, unknown>,
}));
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  Object.assign(h.flags, real.flags, { signinPopup: true, severalEmails: false });
  return { ...real, flags: h.flags };
});
vi.mock('@/hooks/useAuth', async (orig) => {
  const { useSyncExternalStore } = await import('react');
  return {
    ...(await orig<object>()),
    useAuth: () => ({ user: useSyncExternalStore((fn) => { h.listeners.add(fn); return () => h.listeners.delete(fn); }, () => h.user), isLoading: false, authStatus: 'ready' }),
  };
});
vi.mock('@/integrations/supabase/client', async () => {
  const { withBatches } = await import('../helpers/batchRpcFake');
  return {
  supabase: { rpc: withBatches((...a: unknown[]) => (h.rpc as (...x: unknown[]) => unknown)(...a)), auth: { signInWithOtp: h.send, verifyOtp: h.verify, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
};
});

vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/lib/accountSwap', () => ({ sessionAfterSwap: h.swap }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<object>()), acceptTerms: h.accept }));
vi.mock('@/hooks/useProfileCompletion', async (orig) => ({
  ...(await orig<object>()),
  fetchProfileCompletion: async () => ({ status: h.complete ? 'complete' : 'incomplete', missing: h.complete ? [] : ['city'], profileId: 'p1' }),
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/festivalsList', async (orig) => ({
  ...(await orig<object>()),
  fetchPublicFestivalsList: async () => [
    { id: 'f1', name: 'Winter Festival', city: 'London', date: '2099-01-08', start_time: null, poster_url: null, end_date: '2099-01-10' },
    { id: 'f2', name: 'Spring Festival', city: 'London', date: '2099-03-07', start_time: null, poster_url: null, end_date: null },
  ],
}));

import { ProfileGateContext } from '@/hooks/useAuth';
import { profileGateValue } from '@/lib/profileCompletion';
import { PENDING_LEVEL_RATING_KEY } from '@/lib/pendingLevelRating';
import { GOING_INTENT_KEY } from '@/modules/going/goingIntent';
import { RsvpBlock } from '@/modules/event-page/bento/blocks/RsvpBlock';
import { LevelRatingPrompt } from '@/components/LevelRatingPrompt';
import FestivalHub from '@/pages/FestivalHub';

const OCC = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SERIES = '11111111-1111-4111-8111-111111111111';
const EMAIL = 'ada@example.com';
const KNOWN = { id: 'u1', email_confirmed_at: '2025-01-01T00:00:00Z', last_sign_in_at: '2026-12-24T00:00:00Z' };
const signIn = (user: Record<string, unknown> | null) => { h.user = user; h.listeners.forEach((fn) => fn()); };
const callsOf = (fn: string) => h.rpc.mock.calls.filter(([n]) => n === fn);
const intent = () => JSON.parse(localStorage.getItem(GOING_INTENT_KEY) ?? 'null');

const At = () => { const l = useLocation(); return <output data-testid="at">{l.pathname + l.search}</output>; };
const occurrence = { occurrenceId: OCC, startsAt: '2099-01-09 20:00:00', endsAt: '2099-01-10 01:00:00', timezone: 'Europe/London', isCancelled: false, isPast: false } as never;
const Event = () => (
  <>
    <RsvpBlock publicEventId="e1" eventName="Friday Social" occurrenceId={OCC} occurrence={occurrence} seriesLifecycle="live" />
    <LevelRatingPrompt seriesId={SERIES} />
  </>
);
const page = (path: string, gate: 'complete' | 'incomplete' = 'complete') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
    <ProfileGateContext.Provider value={profileGateValue({ status: gate, missing: gate === 'complete' ? [] : ['city'], profileId: 'p1' })}>
      <MemoryRouter initialEntries={[path]}>
        <At />
        <Suspense fallback={null}>
          <Routes>
            <Route path="/event/:id" element={<Event />} />
            <Route path="/festivals" element={<FestivalHub />} />
            <Route path="/auth/callback" element={<p>callback</p>} />
          </Routes>
        </Suspense>
      </MemoryRouter>
    </ProfileGateContext.Provider>
  </QueryClientProvider>,
);
const EVENT = `/event/night?occurrenceId=${OCC}`;
const sendCode = async () => {
  const field = await screen.findByLabelText('Your email');
  fireEvent.change(field, { target: { value: EMAIL } });
  fireEvent.submit(field.closest('form') as HTMLFormElement);
  await screen.findByText('Check your email');
};
const typeCode = () => fireEvent.change(screen.getByLabelText('Digit 1'), { target: { value: '12345678' } });
const tapGoing = async () => {
  await waitFor(() => expect(screen.getByTestId('rsvp-block').getAttribute('data-state')).toBe('signed_out'));
  fireEvent.click(await screen.findByTestId('rsvp-going'));
};

beforeEach(() => {
  installJsdomPolyfills();
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  h.user = null;
  h.complete = true;
  h.going = false;
  h.flags.severalEmails = false;
  h.send.mockResolvedValue({ error: null });
  h.verify.mockImplementation(async () => { signIn(KNOWN); return { data: { user: KNOWN }, error: null }; });
  h.accept.mockResolvedValue(true);
  h.rpc.mockImplementation(async (fn: string, a?: Record<string, unknown>) => {
    const ids = (a?.p_occurrence_ids as string[]) ?? [];
    if (fn === 'dancer_area_gate_v1') return { data: { open: true, allowed: true }, error: null };
    if (fn === 'get_nights_going_v1') return { data: ids.map((id) => ({ occurrence_id: id, going_count: 12, people: [] })), error: null };
    if (fn === 'get_nights_going_people_v1') return { data: ids.map((id) => ({ occurrence_id: id, going_count: 12, people: [{ kind: 'dancer', dancer_profile_id: null, first_name: null, photo_url: null }] })), error: null };
    if (fn === 'get_my_going_v1') return { data: { upcoming: h.going ? [{ occurrence_id: OCC, is_cancelled: false }] : [], past: [] }, error: null };
    if (fn === 'set_my_going_v1') { h.going = true; return { data: { occurrence_id: a?.p_occurrence_id, going: true, changed: true, going_count: 13 }, error: null }; }
    if (fn === 'series_level_summary_p5_v1') return { data: { series_id: SERIES, vote_count: 3, threshold: 7, counts: null, derived_level: null, my_level: null }, error: null };
    if (fn === 'event_view_p5') {
      const id = (a?.p_target as { series_id: string }).series_id;
      return { data: { occurrence_id: `occ-${id}`, occurrence_effective: { occurrence_id: `occ-${id}`, starts_at: id === 'f1' ? '2099-01-08T20:00:00' : '2099-03-07T20:00:00', ends_at: '2099-03-08T01:00:00', is_cancelled: false }, event: { lifecycle_status: 'live' } }, error: null };
    }
    return { data: {}, error: null };
  });
});
afterEach(cleanup);

describe('I\u2019m going', () => {
  it('shows the tapped night; keeps the tap only from the send; saves nothing until the hand-over', async () => {
    let accepted = (_: boolean) => {};
    h.accept.mockImplementation(() => new Promise<boolean>((r) => { accepted = r; }));
    page(EVENT);
    await tapGoing();
    await screen.findByText('8pm till 1am \u00b7 12 going');
    screen.getByText('Friday Social');
    expect(intent()).toBeNull();
    await sendCode();
    expect(intent()).toMatchObject({ occurrenceId: OCC, eventId: 'e1' });
    typeCode();
    // The session is here, the sign-in is not over: the box stays, no profile popup, nothing saved.
    await screen.findByText('Taking you back\u2026');
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(callsOf('set_my_going_v1')).toHaveLength(0);
    await act(async () => accepted(true));
    await screen.findByText('callback');
    expect(new URLSearchParams(screen.getByTestId('at').textContent?.split('?').slice(1).join('?')).get('returnTo')).toBe(EVENT);
    expect(intent()).toMatchObject({ occurrenceId: OCC });
    // Back from the callback: saved once.
    cleanup();
    page(EVENT);
    await waitFor(() => expect(callsOf('set_my_going_v1')).toHaveLength(1));
    await waitFor(() => expect(intent()).toBeNull());
    expect(callsOf('set_my_going_v1')).toHaveLength(1);
  });

  it('holds the save through an account swap', async () => {
    h.flags.severalEmails = true;
    h.swap.mockReturnValue(new Promise(() => {}));
    page(EVENT);
    await tapGoing();
    await sendCode();
    typeCode();
    await waitFor(() => expect(h.swap).toHaveBeenCalled());
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    expect(callsOf('set_my_going_v1')).toHaveLength(0);
  });

  it('closing the box forgets the tap', async () => {
    page(EVENT);
    await tapGoing();
    await sendCode();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(intent()).toBeNull();
  });

  it('signed in in another tab: the box goes and the tap is saved once', async () => {
    page(EVENT);
    await tapGoing();
    await sendCode();
    act(() => signIn(KNOWN));
    await waitFor(() => expect(callsOf('set_my_going_v1')).toHaveLength(1));
    expect(screen.queryByText('Check your email')).toBeNull();
  });

  it('J3: an account with an unfinished profile keeps the tap, and it is saved once the profile is finished', async () => {
    page(EVENT);
    await tapGoing();
    await sendCode();
    typeCode();
    await screen.findByText('callback');
    cleanup();
    h.complete = false;
    page(EVENT, 'incomplete');
    await waitFor(() => expect(intent()).toMatchObject({ occurrenceId: OCC, userId: 'u1', profile: 'unfinished' }));
    // The finish-profile prompt, opened and closed, does not lose it.
    fireEvent.click(await screen.findByTestId('rsvp-going'));
    await screen.findByRole('dialog');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(intent()).toMatchObject({ occurrenceId: OCC });
    expect(callsOf('set_my_going_v1')).toHaveLength(0);
    cleanup();
    h.complete = true;
    page(EVENT);
    await waitFor(() => expect(callsOf('set_my_going_v1')).toHaveLength(1));
  });
});

it('who\u2019s coming: one email button; the sheet closes first; no tap is kept', async () => {
  page(EVENT);
  await tapGoing();
  fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
  fireEvent.click(await screen.findByTestId('going-faces'));
  const gate = await screen.findByTestId('gate-email');
  expect(screen.queryByTestId('gate-google')).toBeNull();
  fireEvent.click(gate);
  await screen.findByText('See who\u2019s coming');
  expect(screen.queryByTestId('going-sheet')).toBeNull();
  await sendCode();
  expect(intent()).toBeNull();
});

describe('dance level', () => {
  it('no card; the answer is kept from the send, and held until the hand-over', async () => {
    let accepted = (_: boolean) => {};
    h.accept.mockImplementation(() => new Promise<boolean>((r) => { accepted = r; }));
    page(EVENT);
    fireEvent.click(await screen.findByTestId('level-rating-strong'));
    await screen.findByText('Your answer, Strong, is kept for you.');
    expect(screen.queryByText('Friday Social')).toBeNull();
    expect(localStorage.getItem(PENDING_LEVEL_RATING_KEY)).toBeNull();
    await sendCode();
    expect(localStorage.getItem(PENDING_LEVEL_RATING_KEY)).toContain('strong');
    typeCode();
    await screen.findByText('Taking you back\u2026');
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    expect(callsOf('rate_series_level_p5_v1')).toHaveLength(0);
    await act(async () => accepted(true));
    await screen.findByText('callback');
    cleanup();
    page(EVENT);
    await waitFor(() => expect(callsOf('rate_series_level_p5_v1')).toEqual([['rate_series_level_p5_v1', { p_series_id: SERIES, p_level: 'strong' }]]));
  });

  it('a session that shows up before any code is sent still saves the answer, once', async () => {
    page(EVENT);
    fireEvent.click(await screen.findByTestId('level-rating-mixed'));
    await screen.findByLabelText('Your email');
    act(() => signIn(KNOWN));
    await waitFor(() => expect(callsOf('rate_series_level_p5_v1')).toEqual([['rate_series_level_p5_v1', { p_series_id: SERIES, p_level: 'mixed' }]]));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closing forgets the answer', async () => {
    page(EVENT);
    fireEvent.click(await screen.findByTestId('level-rating-mixed'));
    await sendCode();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(localStorage.getItem(PENDING_LEVEL_RATING_KEY)).toBeNull();
  });
});

it('festivals: the tapped festival is on the card and its own night is remembered, then saved once on the way back', async () => {
  page('/festivals');
  await waitFor(() => expect(screen.getAllByTestId('festival-going-button')).toHaveLength(2));
  const second = document.querySelector('[data-festival="f2"] [data-testid="festival-going-button"]') as HTMLElement;
  await waitFor(() => expect(document.querySelector('[data-festival="f2"]')?.getAttribute('data-state')).toBe('signed_out'));
  fireEvent.click(second);
  await screen.findByText('8pm till 1am \u00b7 12 going');
  expect(screen.getByRole('dialog').textContent).toContain('Spring Festival');
  await sendCode();
  expect(intent()).toMatchObject({ occurrenceId: 'occ-f2', eventId: 'f2' });
  typeCode();
  await screen.findByText('callback');
  cleanup();
  page('/festivals');
  await waitFor(() => expect(callsOf('set_my_going_v1')).toHaveLength(1));
  expect(callsOf('set_my_going_v1')[0][1]).toMatchObject({ p_occurrence_id: 'occ-f2' });
});
