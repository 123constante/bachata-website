// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://night.bachatacalendar.co.uk/event/abc"}
/** The photo card and the photo pop-up on an event's own address: way back, the remembered tap, who sees what. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true }));
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ user: null as null | { id: string }, bridge: true, rpc: vi.fn() }));
vi.mock('@/hooks/useAuth', async (orig) => ({ ...(await orig<typeof import('@/hooks/useAuth')>()), useAuth: () => ({ user: h.user, isLoading: false }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (fn: string, a?: unknown) => h.rpc(fn, a) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = (await orig()) as { flags: Record<string, unknown> };
  const three = ['eventSignupQuestions', 'dancerSignupPoster', 'signinHint'];
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (three.includes(k as string) ? h.bridge : t[k as string]) }) };
});

import { ProfileGateContext } from '@/hooks/useAuth';
import { clearPersonScopedStorage } from '@/lib/personScopedStorage';
import { profileGateValue, type ProfileField } from '@/lib/profileCompletion';
import { RsvpBlock } from '@/modules/event-page/bento/blocks/RsvpBlock';
import { GOING_INTENT_KEY, readGoingIntent } from '@/modules/going/goingIntent';

const OCC = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const PATH = '/event/abc?date=2099-10-29';
const PHOTO = `/app/me/photo?return=${encodeURIComponent(`/event-return?to=${encodeURIComponent(`https://night.bachatacalendar.co.uk${PATH}`)}`)}`;
const occurrence = { occurrenceId: OCC, startsAt: '2099-10-29 21:00:00', endsAt: null, timezone: 'Europe/London', isCancelled: false, isPast: false } as never;
const PHOTO_ONLY: ProfileField[] = ['avatar_url'];

const Where = () => { const l = useLocation(); return <div data-testid="where">{`${l.pathname}${l.search}`}</div>; };
const mount = (gate: { status: 'complete' | 'incomplete' | 'no_profile'; missing?: ProfileField[] } | 'loading' | null, areaAllowed = true) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProfileGateContext.Provider value={gate === null || gate === 'loading' ? gate : profileGateValue({ status: gate.status, missing: gate.missing ?? [], profileId: 'p1' }, areaAllowed)}>
        <MemoryRouter initialEntries={[PATH]}>
          <Routes>
            <Route path="/event/:id" element={<RsvpBlock publicEventId="e1" occurrenceId={OCC} occurrence={occurrence} seriesLifecycle="live" />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </ProfileGateContext.Provider>
    </QueryClientProvider>,
  );
const go = () => screen.findByTestId('rsvp-going');

beforeEach(() => {
  h.user = { id: 'u1' };
  h.bridge = true;
  localStorage.clear();
  clearPersonScopedStorage();
  h.rpc.mockReset();
  h.rpc.mockImplementation((fn: string) => Promise.resolve({
    data: fn === 'profile_complete_v1' ? false : fn === 'going_for_nights_v1' ? { [OCC]: { going_count: 0, people: [] } } : [], error: null,
  }));
});
afterEach(cleanup);

describe('only the photo missing', () => {
  it('card under the box; its button comes back to this full address and never remembers "I\u2019m going"', async () => {
    localStorage.setItem(GOING_INTENT_KEY, JSON.stringify({ eventId: 'e1', occurrenceId: OCC, at: Date.now(), userId: 'u1', profile: 'unfinished' }));
    mount({ status: 'incomplete', missing: PHOTO_ONLY });
    fireEvent.click(await screen.findByTestId('photo-nudge-add'));
    expect(screen.getByTestId('where').textContent).toBe(PHOTO);
    expect(readGoingIntent()).toBeNull();
  });
  it('the pop-up: new words, and the tap is kept 2 hours for this account', async () => {
    mount({ status: 'incomplete', missing: PHOTO_ONLY });
    fireEvent.click(await go());
    await screen.findByText('Add your photo, then you\u2019re on the list.');
    const add = screen.getAllByRole('link', { name: 'Add my photo' }).pop()!;
    fireEvent.click(add);
    expect(screen.getByTestId('where').textContent).toBe(PHOTO);
    const i = readGoingIntent()!;
    expect(i).toMatchObject({ occurrenceId: OCC, userId: 'u1', profile: 'unfinished' });
    expect(readGoingIntent(localStorage, i.at + 119 * 60_000)).not.toBeNull();
    expect(readGoingIntent(localStorage, i.at + 121 * 60_000)).toBeNull();
  });
  it('more than the photo missing: the tap is remembered on this route too', async () => {
    mount({ status: 'incomplete', missing: ['based_city_id', 'avatar_url'] });
    fireEvent.click(await go());
    const link = [...(await screen.findByRole('dialog')).querySelectorAll('a')].pop()!;
    expect(link.getAttribute('href')).toContain('/finish-profile');
    fireEvent.click(link);
    expect(readGoingIntent()).toMatchObject({ occurrenceId: OCC, userId: 'u1', profile: 'unfinished' });
  });
  it('back with a photo after the pop-up: on the list with exactly one save', async () => {
    localStorage.setItem(GOING_INTENT_KEY, JSON.stringify({ eventId: 'e1', occurrenceId: OCC, at: Date.now() - 100 * 60_000, userId: 'u1', profile: 'unfinished' }));
    let going = false;
    const base = h.rpc.getMockImplementation()!;
    h.rpc.mockImplementation(async (fn: string, a: unknown) => {
      if (fn === 'profile_complete_v1') return { data: true, error: null };
      if (fn === '_my_dancer_profile_id_v1') return { data: 'p1', error: null };
      if (fn === 'set_my_going_v1') {
        going = true;
        return { data: { occurrence_id: OCC, going: true, changed: true, going_count: 1 }, error: null };
      }
      if (fn === 'get_my_going_v1') return { data: { upcoming: going ? [{ occurrence_id: OCC }] : [], past: [] }, error: null };
      return base(fn, a);
    });
    mount({ status: 'complete' });
    await waitFor(() => expect(h.rpc.mock.calls.filter((c) => c[0] === 'set_my_going_v1')).toHaveLength(1));
    await waitFor(() => expect(localStorage.getItem(GOING_INTENT_KEY)).toBeNull());
    expect(h.rpc.mock.calls.filter((c) => c[0] === 'set_my_going_v1')).toHaveLength(1);
  });
  it('"Continue browsing" remembers nothing', async () => {
    mount({ status: 'incomplete', missing: PHOTO_ONLY });
    fireEvent.click(await go());
    fireEvent.click(await screen.findByText('Continue browsing'));
    expect(localStorage.getItem(GOING_INTENT_KEY)).toBeNull();
  });
  it('"Not now" hides the card and leaves "I\u2019m going"', async () => {
    mount({ status: 'incomplete', missing: PHOTO_ONLY });
    fireEvent.click(await screen.findByTestId('photo-nudge-not-now'));
    expect(screen.queryByTestId('photo-nudge-card')).toBeNull();
    expect(screen.getByTestId('rsvp-going')).toBeTruthy();
  });
  it('no safe way back: today\u2019s pop-up, no card', async () => {
    h.bridge = false;
    mount({ status: 'incomplete', missing: PHOTO_ONLY });
    fireEvent.click(await go());
    expect(await screen.findByText('Add your photo to say you\u2019re going.')).toBeTruthy();
    expect(screen.queryByTestId('photo-nudge-card')).toBeNull();
  });
});

describe('dancer area closed, or not known yet', () => {
  it('today\u2019s pop-up and link, no card', async () => {
    mount({ status: 'incomplete', missing: PHOTO_ONLY }, false);
    fireEvent.click(await go());
    expect(await screen.findByText('Add your photo to say you\u2019re going.')).toBeTruthy();
    expect(screen.queryByTestId('photo-nudge-card')).toBeNull();
    expect([...document.querySelectorAll('a')].map((a) => a.getAttribute('href')).filter((x) => x?.startsWith('/app/me/photo'))).toEqual([]);
  });
});

describe('everyone else: no card', () => {
  it.each([
    ['more missing', { status: 'incomplete', missing: ['based_city_id', 'avatar_url'] }],
    ['finished', { status: 'complete' }],
    ['no profile', { status: 'no_profile' }],
  ] as const)('%s', async (_n, gate) => {
    mount(gate as never);
    await go();
    expect(screen.queryByTestId('photo-nudge-card')).toBeNull();
  });
  it('still loading: the grey box, no card', () => {
    mount('loading');
    expect(screen.queryByTestId('photo-nudge-card')).toBeNull();
  });
  it('signed out', async () => {
    h.user = null;
    mount(null);
    await go();
    expect(screen.queryByTestId('photo-nudge-card')).toBeNull();
  });
});
