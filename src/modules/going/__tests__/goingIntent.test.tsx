// @vitest-environment jsdom
/**
 * Job C: "I'm going" saves by itself after sign-in. One test per "what can go
 * wrong" line of the brief (1-11), driven through the REAL useNightGoing hook
 * with the RPCs mocked, so the only save path is set_my_going_v1.
 */
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

type AuthCb = (event: string, session: { user: { id: string; is_anonymous?: boolean } } | null) => void;
const h = vi.hoisted(() => ({
  rpc: vi.fn(),
  user: { id: 'u1' } as null | { id: string; is_anonymous?: boolean },
  completion: vi.fn(),
  authCb: null as null | AuthCb,
}));
vi.mock('@/lib/goingCheckin', () => ({ GOING_CHECKIN_ENABLED: true }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (fn: string, a?: unknown) => h.rpc(fn, a) }));
vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: h.user, isLoading: false }),
}));
vi.mock('@/hooks/useProfileCompletion', () => ({
  profileCompletionQueryKey: (id: string | null | undefined) => ['profile-completion', id ?? null],
  fetchProfileCompletion: () => h.completion(),
}));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({
    auth: {
      onAuthStateChange: (cb: AuthCb) => {
        h.authCb = cb;
        return { data: { subscription: { unsubscribe: () => undefined } } };
      },
    },
  }),
}));

import { useNightGoing, type GoingNightStatus, type GoingViewer } from '@/modules/going';
import {
  GOING_INTENT_KEY,
  GOING_INTENT_NEW_ACCOUNT_TTL_MS,
  GOING_INTENT_TTL_MS,
  readGoingIntent,
  useGoingIntentAutoSave,
  writeGoingIntent,
} from '@/modules/going/goingIntent';
import { GOING_COPY } from '@/modules/going/goingCopy';
import { AuthPromptModal } from '@/components/AuthPromptModal';

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const COMPLETE = { status: 'complete', missing: [], profileId: 'p1' };
const NO_PROFILE = { status: 'no_profile', missing: ['first_name'], profileId: null };

let qc: QueryClient;
let mine: string[];
let setResult: () => { data: unknown; error: unknown };
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>
    <MemoryRouter initialEntries={[`/event/x?going=${A}&intent=1`]}>{children}</MemoryRouter>
  </QueryClientProvider>
);
const sets = () => h.rpc.mock.calls.filter(([n]) => n === 'set_my_going_v1');

const usePage = ({ occ, night = 'live', viewer = { kind: 'finished' } }: { occ: string; night?: GoingNightStatus; viewer?: GoingViewer }) => {
  const g = useNightGoing({ occurrenceId: occ, night, viewer });
  useGoingIntentAutoSave({ occurrenceId: occ, night, viewer, view: g.view, mineError: g.mineError, tap: g.tap });
  return g;
};
const openPage = (p: Parameters<typeof usePage>[0]) => renderHook((q: Parameters<typeof usePage>[0]) => usePage(q), { wrapper, initialProps: p });
const settle = () => act(() => new Promise((r) => setTimeout(r, 30)));

beforeEach(() => {
  localStorage.clear();
  h.user = { id: 'u1' };
  mine = [];
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  h.completion.mockReset().mockResolvedValue(COMPLETE);
  setResult = () => ({ data: { occurrence_id: A, going: true, changed: true, going_count: 1 }, error: null });
  h.rpc.mockReset().mockImplementation(async (fn: string, a: { p_occurrence_ids?: string[] }) => {
    if (fn === 'get_nights_going_v1') return { data: (a.p_occurrence_ids ?? []).map((id) => ({ occurrence_id: id, going_count: 0, people: [] })), error: null };
    if (fn === 'get_my_going_v1') return { data: { upcoming: mine.map((occurrence_id) => ({ occurrence_id })), past: [] }, error: null };
    if (fn === 'set_my_going_v1') {
      const r = setResult();
      if (!r.error) mine.push((a as unknown as { p_occurrence_id: string }).p_occurrence_id);
      return r;
    }
    return { data: null, error: null };
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('going intent (brief job C)', () => {
  it('1. a shared or bookmarked link (no tap) saves nothing, whatever its URL says', async () => {
    openPage({ occ: A });
    await settle();
    expect(sets()).toHaveLength(0);
    expect(localStorage.getItem(GOING_INTENT_KEY)).toBeNull();
  });

  it('2. expires after 30 minutes; cleared on sign-out, "Continue browsing" and closing the pop-up', async () => {
    const now = Date.now();
    writeGoingIntent({ eventId: 'e', occurrenceId: A }, localStorage, now - GOING_INTENT_TTL_MS - 1);
    openPage({ occ: A });
    await settle();
    expect(sets()).toHaveLength(0);
    expect(localStorage.getItem(GOING_INTENT_KEY)).toBeNull();

    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    await waitFor(() => expect(h.authCb).not.toBeNull());
    act(() => h.authCb!('SIGNED_OUT', null));
    expect(readGoingIntent()).toBeNull();

    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    const onDismiss = vi.fn();
    const { getByText, unmount } = render(<MemoryRouter><AuthPromptModal open onOpenChange={() => undefined} onDismiss={onDismiss} /></MemoryRouter>);
    fireEvent.click(getByText('Continue browsing'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(2);
    unmount();
    // Other callers pass no callback: unchanged.
    const other = render(<MemoryRouter><AuthPromptModal open onOpenChange={() => undefined} /></MemoryRouter>);
    fireEvent.click(other.getByText('Continue browsing'));
  });

  it('3. saves only the night that was tapped: another night page never saves or changes it', async () => {
    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    const page = openPage({ occ: B });
    await settle();
    expect(sets()).toHaveLength(0);
    expect(readGoingIntent()?.occurrenceId).toBe(A);
    page.rerender({ occ: A });
    await waitFor(() => expect(sets()).toHaveLength(1));
    expect(sets()[0][1]).toEqual({ p_occurrence_id: A, p_going: true });
  });

  it('4. one save even with two mounts; asks a FRESH profile check; removed on success', async () => {
    qc.setQueryData(['profile-completion', 'u1'], NO_PROFILE);
    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    const one = openPage({ occ: A });
    openPage({ occ: A });
    await waitFor(() => expect(one.result.current.view.going).toBe(true));
    await settle();
    expect(h.completion).toHaveBeenCalled();
    expect(sets()).toHaveLength(1);
    expect(readGoingIntent()).toBeNull();
  });

  it('4b. a page that remounts while the profile check is in flight still saves', async () => {
    let answer: (c: unknown) => void = () => undefined;
    h.completion.mockReturnValue(new Promise((r) => { answer = r; }));
    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    const first = openPage({ occ: A });
    await waitFor(() => expect(h.completion).toHaveBeenCalled());
    openPage({ occ: A });
    await settle();
    first.unmount();
    await act(async () => answer(COMPLETE));
    await waitFor(() => expect(sets()).toHaveLength(1));
    expect(readGoingIntent()).toBeNull();
  });

  it('5. no profile after sign-in: kept (2 hours, first account only), saved once the profile is complete', async () => {
    h.completion.mockResolvedValue(NO_PROFILE);
    const t0 = Date.now();
    // Tapped 45 minutes ago: sign-up took longer than 30 minutes.
    writeGoingIntent({ eventId: 'e', occurrenceId: A }, localStorage, t0 - 45 * 60_000);
    const first = openPage({ occ: A, viewer: { kind: 'no_profile' } });
    await settle();
    expect(sets()).toHaveLength(0);
    expect(first.result.current.view.state).toBe('profile_unfinished');
    expect(readGoingIntent()).toMatchObject({ userId: 'u1', profile: 'unfinished' });
    expect(readGoingIntent(localStorage, t0 + 60 * 60_000)).not.toBeNull();
    first.unmount();

    h.completion.mockResolvedValue(COMPLETE);
    openPage({ occ: A });
    await waitFor(() => expect(sets()).toHaveLength(1));
    expect(readGoingIntent()).toBeNull();

    // Past the 2 hours: gone.
    writeGoingIntent({ eventId: 'e', occurrenceId: A }, localStorage, t0);
    expect(readGoingIntent(localStorage, t0 + GOING_INTENT_NEW_ACCOUNT_TTL_MS + 1)).toBeNull();

    // Tied to the first account: another account on the phone never saves it.
    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    localStorage.setItem(GOING_INTENT_KEY, JSON.stringify({ ...readGoingIntent(), userId: 'someone-else' }));
    openPage({ occ: A });
    await settle();
    expect(sets()).toHaveLength(1);
    expect(readGoingIntent()).toBeNull();
  });

  it.each(['ended', 'cancelled', 'not_live'] as const)('6. night %s in between: no save, the box shows that state', async (night) => {
    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    const page = openPage({ occ: A, night });
    await settle();
    expect(sets()).toHaveLength(0);
    expect(page.result.current.view.state).toBe({ ended: 'night_ended', cancelled: 'night_cancelled', not_live: 'event_not_live' }[night]);
    expect(readGoingIntent()).toBeNull();
  });

  it('7. already going: no command sent, the box says going', async () => {
    mine = [A];
    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    const page = openPage({ occ: A });
    await waitFor(() => expect(page.result.current.view.going).toBe(true));
    await settle();
    expect(sets()).toHaveLength(0);
    expect(readGoingIntent()).toBeNull();
  });

  it('8. save refused or offline: "Couldn\'t save" + the button stays; no silent retry', async () => {
    setResult = () => ({ data: null, error: { message: 'Failed to fetch', name: 'TypeError' } });
    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    const page = openPage({ occ: A });
    await waitFor(() => expect(page.result.current.view.state).toBe('error'));
    await settle();
    await settle();
    expect(sets()).toHaveLength(1);
    expect(page.result.current.view.control).toMatchObject({ enabled: true, action: 'go' });
  });

  it('9. guest session or abandoned sign-in: nothing saved', async () => {
    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    h.user = { id: 'anon', is_anonymous: true };
    openPage({ occ: A, viewer: { kind: 'anonymous' } });
    h.user = null;
    openPage({ occ: A, viewer: { kind: 'signed_out' } });
    await settle();
    expect(sets()).toHaveLength(0);
    expect(h.completion).not.toHaveBeenCalled();
  });

  it('10. storage blocked: no auto-save, and the "I\'m going" button still works', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(writeGoingIntent({ eventId: 'e', occurrenceId: A })).toBe(false);
    expect(readGoingIntent()).toBeNull();
    const page = openPage({ occ: A });
    await waitFor(() => expect(page.result.current.view.state).toBe('can_tap'));
    await settle();
    expect(sets()).toHaveLength(0);
    act(() => page.result.current.tap());
    await waitFor(() => expect(sets()).toHaveLength(1));
  });

  it('11. sign-in returns to another page: nothing saved until that night opens, and not after expiry', async () => {
    const t0 = Date.now();
    writeGoingIntent({ eventId: 'e', occurrenceId: A }, localStorage, t0 - GOING_INTENT_TTL_MS + 400);
    const other = openPage({ occ: B });
    await settle();
    expect(sets()).toHaveLength(0);
    expect(readGoingIntent()?.occurrenceId).toBe(A);
    other.unmount();
    await new Promise((r) => setTimeout(r, 500));
    openPage({ occ: A });
    await settle();
    expect(sets()).toHaveLength(0);
  });

  // hunt_w3_b26_fixed: no answer is never treated as a finished or refused tap.
  const NO_SIGNAL = { message: 'Failed to fetch', name: 'TypeError' };
  const refusal = (message: string) => ({ message });
  const CHECKS = [['answers', () => h.completion.mockResolvedValue(COMPLETE)], ['fails', () => h.completion.mockRejectedValue(new TypeError('Failed to fetch'))]] as const;
  const SAVES = [
    ['works', null, 'cleared', 'going', null],
    ['has no signal', NO_SIGNAL, 'kept', 'error', GOING_COPY.network],
    ['gets a server error', refusal('boom'), 'kept', 'error', GOING_COPY.error],
    ['is told to wait', refusal('rate_limited'), 'kept', 'rate_limited', GOING_COPY.rateLimited],
    ['is refused: profile unfinished', refusal('profile_incomplete'), 'kept', 'profile_unfinished', null],
    ['is refused: night over', refusal('night_ended'), 'cleared', 'night_ended', GOING_COPY.ended],
    ['is refused: event closed', refusal('event_not_live'), 'cleared', 'event_not_live', GOING_COPY.notLive],
    ['is refused: unknown night', refusal('not_found'), 'cleared', 'error', GOING_COPY.notFound],
  ] as const;
  const TABLE = CHECKS.flatMap(([check, arrange]) => SAVES.map((s) => [check, s[0], arrange, s] as const));

  it.each(TABLE)('12. the check %s and the save %s: one save, the tap kept only without a final answer, words shown', async (_c, _s, arrange, [, error, intent, state, words]) => {
    arrange();
    if (error) setResult = () => ({ data: null, error });
    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    const page = openPage({ occ: A, viewer: { kind: 'unknown' } });
    await waitFor(() => expect(sets()).toHaveLength(1));
    await waitFor(() => expect(page.result.current.view.state).toBe(state));
    await settle();
    expect(sets()).toHaveLength(1);
    expect(readGoingIntent() === null).toBe(intent === 'cleared');
    if (words) expect(page.result.current.view.words).toBe(words);
  });

  it.each(['online', 'focus'])('13. a kept tap is saved once when the phone says "%s"', async (event) => {
    h.completion.mockRejectedValue(new TypeError('Failed to fetch'));
    setResult = () => ({ data: null, error: NO_SIGNAL });
    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    const page = openPage({ occ: A, viewer: { kind: 'unknown' } });
    await waitFor(() => expect(page.result.current.view.state).toBe('error'));
    await settle();
    setResult = () => ({ data: { occurrence_id: A, going: true, changed: true, going_count: 1 }, error: null });
    act(() => { window.dispatchEvent(new Event(event)); });
    await waitFor(() => expect(page.result.current.view.going).toBe(true));
    await settle();
    act(() => { window.dispatchEvent(new Event(event)); });
    await settle();
    expect(sets()).toHaveLength(2);
    expect(readGoingIntent()).toBeNull();
  });

  it('14. the person taps again after a failed save: saved, and the kept tap is spent', async () => {
    setResult = () => ({ data: null, error: NO_SIGNAL });
    writeGoingIntent({ eventId: 'e', occurrenceId: A });
    const page = openPage({ occ: A });
    await waitFor(() => expect(page.result.current.view.state).toBe('error'));
    await settle();
    setResult = () => ({ data: { occurrence_id: A, going: true, changed: true, going_count: 1 }, error: null });
    act(() => page.result.current.tap());
    await waitFor(() => expect(page.result.current.view.going).toBe(true));
    await settle();
    expect(readGoingIntent()).toBeNull();
  });
});
