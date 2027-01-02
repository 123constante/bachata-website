// @vitest-environment jsdom
/**
 * Bring-back (flags.resumeOnSignIn): sign-in door x account state x destination, one row each, at /auth/callback, where
 * every door ends. Paths are literals on purpose: the test must not share the code's constants.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({
  poster: true,
  resume: true,
  bridge: true,
  allowed: true as boolean | 'fail',
  missing: [] as string[],
  door: false,
  completion: 'incomplete' as 'incomplete' | 'complete' | 'throw' | 'hang',
  restore: null as string | null,
  arm: false,
  hint: false,
  teacherDancer: false,
  terms: vi.fn(),
  /** my_profile_missing_v2: the musts missing and the optional answers held; null = refused, 'hang' = never answers. */
  more: null as { missing: string[]; values: Record<string, unknown> } | 'hang' | null,
}));
const getSession = vi.hoisted(() => vi.fn());
const maybeSingle = vi.hoisted(() => vi.fn());
const rpcLoose = vi.hoisted(() => vi.fn());
const NEW_ACCOUNT = { email_confirmed_at: '2026-12-16T09:00:00Z', last_sign_in_at: '2026-12-16T09:00:05Z' };
const OLD_ACCOUNT = { email_confirmed_at: '2026-01-01T09:00:00Z', last_sign_in_at: '2026-12-16T09:00:05Z' };
const user = vi.hoisted(() => ({ id: 'u1', user_metadata: {} as Record<string, unknown>, email_confirmed_at: '', last_sign_in_at: '' }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: vi.fn(async () => ({ data: { organisers: [] }, error: null })),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
    auth: { getSession, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose }));
vi.mock('@/lib/claimMyDancerProfile', () => ({
  claimAtSignIn: async () => ({ status: 'no_match', profileId: null }),
  shouldArmFinishHop: () => h.arm,
}));
vi.mock('@/lib/claimMyOrganisers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/claimMyOrganisers')>()),
  claimOrganisersAtSignIn: async () => [],
}));
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: async () => 'p1' }));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: async () => h.restore }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/lib/termsConsent', () => ({ acceptTerms: h.terms }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  fetchProfileCompletion: async () => {
    if (h.completion === 'throw') throw new Error('boom');
    if (h.completion === 'hang') return new Promise(() => {});
    return { status: h.completion, missing: h.missing, profileId: 'p1' };
  },
}));
vi.mock('@/lib/featureFlags', () => ({ flags: { organiserSelfServe: true, get dancerSignupPoster() { return h.poster; }, signinDoors: false, get resumeOnSignIn() { return h.resume; }, get eventSignupQuestions() { return h.bridge; }, get organiserDoor() { return h.door; }, get signinHint() { return h.hint; }, get teacherDancer() { return h.teacherDancer; } } }));
const teach = vi.hoisted(() => ({ due: vi.fn() }));
vi.mock('@/modules/teacher-way-in/journeyDoor', () => ({ journeyDue: teach.due }));
vi.mock('@/modules/teacher-claim/claimAnyoneFlag', () => ({ CLAIM_ANYONE_ENABLED: false }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import AuthCallback from '../AuthCallback';
import { eventExit } from '@/lib/authRouting';
import { clearPersonScopedStorage } from '@/lib/personScopedStorage';
import { readSkipped, rememberSkipped } from '@/modules/setup-profile/skippedQuestions';

const QUESTIONS = ['first_name', 'dance_role', 'avatar_url'];
let n = 0;
const COMPLETE_ROW = { id: 'p1', first_name: 'Ana', based_city_id: 'c1', dance_role: 'Follower' };

function Landed() {
  const l = useLocation();
  return <div data-testid="landed">{l.pathname + l.search}</div>;
}
const mount = (entry: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="*" element={<Landed />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const landed = async () => (await waitFor(() => screen.getByTestId('landed'))).textContent;

beforeEach(() => {
  h.poster = true; h.resume = true; h.bridge = true; h.allowed = true; h.missing = QUESTIONS; h.door = false; h.completion = 'incomplete'; h.restore = null; h.arm = false; h.hint = false; h.teacherDancer = false; h.terms.mockReset().mockResolvedValue(true); h.more = null;
  teach.due.mockReset().mockResolvedValue(null);
  n += 1;
  Object.assign(user, OLD_ACCOUNT, { id: `u${n}`, user_metadata: {} });
  localStorage.clear(); sessionStorage.clear();
  getSession.mockResolvedValue({ data: { session: { user } } });
  maybeSingle.mockResolvedValue({ data: COMPLETE_ROW, error: null });
  rpcLoose.mockReset().mockImplementation(async (name: string) => name === 'my_profile_missing_v2'
    ? h.more === 'hang' ? new Promise(() => {}) : h.more ? { data: { profile_id: 'p1', not_saved: [], ...h.more }, error: null } : { data: null, error: { message: 'offline' } }
    : name === 'dancer_area_gate_v1'
    ? h.allowed === 'fail' ? { data: null, error: { message: 'boom' } } : { data: { open: false, allowed: h.allowed }, error: null }
    : { data: { roles: [], declined: [], changed: true }, error: null });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const cb = (returnTo: string | null, extra = '') => `/auth/callback?x=1${extra}${returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ''}`;
const ask = (returnTo: string | null) => `/app/welcome?${returnTo ? `returnTo=${encodeURIComponent(returnTo)}&` : ''}resume=1`;
const photo = (after: string, back?: string) => `/app/me/photo?return=${encodeURIComponent(after)}${back ? `&back=${encodeURIComponent(back)}` : ''}`;
const EVENT = 'https://thursday.bachatacalendar.co.uk/';
const BRIDGE = `/event-return?to=${encodeURIComponent(EVENT)}`;
const CLAIM = `/claim/${'a'.repeat(64)}`;

type Row = [door: string, state: string, heading: string, at: string, want: string, set?: () => void];
const photoOnly = () => { h.missing = ['avatar_url']; };
const complete = () => { h.completion = 'complete'; };
const mustsLeft = () => { complete(); h.more = { missing: ['nationality'], values: {} }; };
const first = () => Object.assign(user, NEW_ACCOUNT);
const thin = () => maybeSingle.mockResolvedValue({ data: { id: 'p1', first_name: null, based_city_id: null, dance_role: null }, error: null });
const ROWS: Row[] = [
  ['/auth code', 'unfinished', 'a page', cb('/event/e1', '&mode=signin'), ask('/event/e1')],
  ['/auth code', 'unfinished', 'nowhere', cb(null, '&mode=signin'), ask('/account/continue')],
  ['/auth code', 'empty stub', 'nowhere', cb(null, '&mode=signin'), ask('/'), thin],
  ['/auth code', 'empty stub', 'a page', cb('/event/e1', '&mode=signin'), ask('/event/e1'), thin],
  ['/auth code', 'only the photo missing', 'a page', cb('/event/e1', '&mode=signin'), photo('/event/e1'), photoOnly],
  ['/auth code', 'only the photo missing', 'nowhere', cb(null, '&mode=signin'), photo('/account/continue', '/app/home'), photoOnly],
  ['/auth code', 'only the photo missing', 'the photo screen', cb('/app/me/photo', '&mode=signin'), '/app/me/photo', photoOnly],
  ['/auth code', 'complete', 'a page', cb('/event/e1', '&mode=signin'), '/event/e1', complete],
  ['/auth code', 'runs a page', 'nowhere', cb(null, '&mode=signin'), ask('/account/continue'), () => { h.door = true; user.user_metadata = { user_type: 'organiser' }; }],
  ['/auth code', 'hidden', 'a page', cb('/event/e1', '&mode=signin'), '/account/restore', () => { h.restore = '/account/restore'; }],
  ['/auth code', 'dancer area closed to them', 'a page', cb('/event/e1', '&mode=signin'), '/event/e1', () => { h.allowed = false; }],
  ['/auth code', 'gate read failed', 'a page', cb('/event/e1', '&mode=signin'), '/event/e1', () => { h.allowed = 'fail'; }],
  ['/auth code', 'completeness read failed', 'a page', cb('/event/e1', '&mode=signin'), '/event/e1', () => { h.completion = 'throw'; }],
  ['/auth code', 'unfinished', 'the setup, with its own way back', cb('/app/welcome?returnTo=%2Fevent%2Fe1'), ask('/event/e1')],
  ['/auth code', 'unfinished', 'finish-profile, with its own way back', cb('/finish-profile?returnTo=%2Fevent%2Fe1'), ask('/event/e1')],
  ['/auth code', 'unfinished', 'off-site', cb('https://evil.example/x', '&mode=signin'), ask('/account/continue')],
  ['popup', 'unfinished', 'the event\'s own address', cb(EVENT, '&mode=signin'), ask(BRIDGE), () => { h.hint = true; }],
  ['popup', 'only the photo missing', 'the event\'s own address', cb(EVENT, '&mode=signin'), photo(BRIDGE), () => { h.hint = true; photoOnly(); }],
  ['popup', 'unfinished', 'a festival page', cb('/festival/f1?day=2'), ask('/festival/f1?day=2')],
  ['magic link', 'unfinished', 'a stored page', cb(null), ask('/event/e9'), () => localStorage.setItem('auth_pending_return_to', '/event/e9')],
  ['My tickets', 'unfinished', 'tickets', cb('/account/my-tickets', '&mode=signin'), ask('/account/my-tickets')],
  ['reminder email', 'unfinished', 'the email\'s link', cb('/app/welcome?r=tok'), '/app/welcome?r=tok'],
  ['reminder email', 'first sign-in', 'the email\'s link', cb('/app/welcome?r=tok'), '/app/welcome?r=tok', first],
  ['/auth code', 'first sign-in', 'a page', cb('/event/e1'), '/app/welcome?returnTo=%2Fevent%2Fe1', first],
  ['/auth code', 'first sign-in', 'the setup, with its own way back', cb('/app/welcome?returnTo=%2Fevent%2Fe1'), '/app/welcome?returnTo=%2Fevent%2Fe1', first],
  ['claim link', 'unfinished', 'the claim', cb(CLAIM), CLAIM],
  ['teacher claim link', 'unfinished', 'the claim', cb('/claim/teacher-link/abc'), '/claim/teacher-link/abc'],
  ['claim card', 'unfinished', 'the page to claim', cb('/organisers/o1?claim=1'), '/organisers/o1?claim=1'],
  ['organiser door', 'unfinished', '/add-events', cb('/add-events'), '/add-events', () => { h.door = true; }],
  ['organiser invite', 'unfinished', '/invite', cb('/invite?token=t1'), '/invite?token=t1'],
  ['door invite', 'unfinished', 'a door', cb('/door/8b1f6f0e-3c59-4c57-9f0f-1a2b3c4d5e6f'), '/door/8b1f6f0e-3c59-4c57-9f0f-1a2b3c4d5e6f'],
  ['class invite', 'unfinished', 'a class invite', cb('/join/class/t1'), '/join/class/t1'],
  ['ambassador link', 'unfinished', 'an ambassador link', cb('/join/a/c1'), '/join/a/c1'],
  ['ticket checkout', 'unfinished', 'their tickets', cb('/app/tickets', '&mode=tickets'), '/app/tickets'],
  ['ticket box sign-in', 'musts left', 'the event they are buying for', cb('/event/e1?buying=1', '&mode=signin'), '/event/e1?buying=1', mustsLeft],
  ['teacher way in', 'musts left', '/teach', cb('/teach', '&mode=signin'), '/teach', mustsLeft],
];

describe('resume at sign-in: door x account state x destination', () => {
  it.each(ROWS)('%s, %s, heading to %s', async (_door, _state, _to, at, want, set) => {
    set?.();
    mount(at);
    expect(await landed()).toBe(want);
  });

  it.each(ROWS.filter((r) => r[1] !== 'first sign-in' && r[1] !== 'hidden'))('switch off = today: %s, %s, heading to %s', async (_door, _state, _to, at, _want, set) => {
    h.resume = false;
    set?.();
    const leave = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    mount(at);
    if (at.includes(encodeURIComponent(EVENT))) await waitFor(() => expect(leave).toHaveBeenCalledWith(expect.stringContaining(EVENT)));
    else expect(await landed()).not.toContain('resume=1');
    expect(rpcLoose).not.toHaveBeenCalledWith('dancer_area_gate_v1');
    leave.mockRestore();
  });

  it('ticket box sign-in on an event subdomain: straight back to buying, no question', async () => {
    h.hint = true;
    mustsLeft();
    const leave = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    mount(cb(`${EVENT}?buying=1`, '&mode=signin'));
    await waitFor(() => expect(leave).toHaveBeenCalledWith(`${EVENT}?buying=1`));
    leave.mockRestore();
  });
  it('the bridge switched off: the event itself, never lost', async () => {
    h.hint = true;
    h.bridge = false;
    const leave = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    mount(cb(EVENT, '&mode=signin'));
    await waitFor(() => expect(leave).toHaveBeenCalledWith(EVENT));
    leave.mockRestore();
  });

  it('a slow completeness read keeps today\'s landing', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.completion = 'hang';
    mount(cb('/event/e1'));
    await vi.advanceTimersByTimeAsync(4100);
    expect(await landed()).toBe('/event/e1');
  });

  it('once per sign-in: the callback opened again does not ask again, the next sign-in does', async () => {
    mount(cb('/event/e1'));
    expect(await landed()).toBe(ask('/event/e1'));
    cleanup();
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/event/e1');
    cleanup();
    user.last_sign_in_at = '2026-12-20T09:00:00Z';
    mount(cb('/event/e1'));
    expect(await landed()).toBe(ask('/event/e1'));
  });

  it('a teacher with a compulsory blank is left to the teacher journey: straight to where they were going', async () => {
    h.teacherDancer = true;
    teach.due.mockResolvedValue({ hasRole: true, missing: ['whatsapp'] });
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/event/e1');
  });

  it('a teacher with a blank who also runs a page keeps the organiser landing', async () => {
    h.teacherDancer = true;
    h.door = true;
    user.user_metadata = { user_type: 'organiser' };
    teach.due.mockResolvedValue({ hasRole: true, missing: ['whatsapp'], organiser: true });
    mount(cb(null, '&mode=signin'));
    expect(await landed()).toBe('/account/continue');
  });

  it.each([['nothing to ask, or the read failed', async () => null], ['a slow read', () => new Promise(() => {})]])('teacher journey on, %s: the bring-back as before', async (_n, read) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.teacherDancer = true;
    teach.due.mockImplementation(read);
    mount(cb('/event/e1'));
    await vi.advanceTimersByTimeAsync(4100);
    expect(await landed()).toBe(ask('/event/e1'));
  });

  it('teacher journey switched off: never asked about, the bring-back as before', async () => {
    teach.due.mockResolvedValue({ hasRole: true, missing: ['whatsapp'] });
    mount(cb('/event/e1'));
    expect(await landed()).toBe(ask('/event/e1'));
    expect(teach.due).not.toHaveBeenCalled();
  });

  it.each([CLAIM, '/claim/teacher-link/abc', '/invite?token=t1', '/join/class/t1', '/door/8b1f6f0e-3c59-4c57-9f0f-1a2b3c4d5e6f'])('teacher journey on, heading to %s: lands there, nothing read', async (to) => {
    h.teacherDancer = true;
    teach.due.mockResolvedValue({ hasRole: true, missing: ['whatsapp'] });
    mount(cb(to));
    expect(await landed()).toBe(to);
    expect(teach.due).not.toHaveBeenCalled();
  });

  const ALL = { languages: ['English'], dance_styles: ['Sensual'], bio: 'x', instagram: 'x', surname: 'x', phone: 'x', display_name: 'x', favorite_songs: ['x'], achievements: ['x'], facebook: 'x', website_url: 'x' };
  const MUSTS = () => { h.completion = 'complete'; h.more = { missing: ['nationality', 'whatsapp'], values: ALL }; };
  const OPTIONAL = () => { h.completion = 'complete'; h.more = { missing: [], values: { ...ALL, bio: '', surname: '' } }; };
  const NOTHING = () => { h.completion = 'complete'; h.more = { missing: [], values: ALL }; };
  const FAILED = () => { h.completion = 'complete'; h.more = null; };
  const SETS: Array<[string, () => void, boolean]> = [['musts only', MUSTS, true], ['optional only', OPTIONAL, true], ['nothing', NOTHING, false], ['failed read', FAILED, false]];
  const more = (to: string | null) => `/app/welcome?${to ? `returnTo=${encodeURIComponent(to)}&` : ''}ask=signin`;
  const T64 = 'a'.repeat(64);
  /** Where they were going, where that lands by itself, and where the questions send them after. null = never interrupted. */
  const PLACES: Array<[string, string, string, string | null, (() => void)?]> = [
    ['a page', cb('/event/e1'), '/event/e1', '/event/e1'],
    ['the calendar', cb('/'), '/', '/'],
    ['nowhere', cb(null, '&mode=signin'), '/account/continue', '/account/continue'],
    ['a festival page', cb('/festival/f1?day=2'), '/festival/f1?day=2', '/festival/f1?day=2'],
    ['a stored page', cb(null), '/event/e9', '/event/e9', () => localStorage.setItem('auth_pending_return_to', '/event/e9')],
    ['the setup, with a way back', cb('/finish-profile?returnTo=%2Fevent%2Fe1'), '/finish-profile?returnTo=%2Fevent%2Fe1', '/event/e1'],
    ['a page of an organiser, to read', cb('/organisers/o1'), '/organisers/o1', '/organisers/o1'],
    ['tickets', cb('/app/tickets?o=1'), '/app/tickets?o=1', null],
    ['ticket checkout', cb('/app/home', '&mode=tickets'), '/app/home', null],
    ['My tickets', cb('/account/my-tickets'), '/account/my-tickets', null],
    ['a stored My tickets', cb(null), '/account/my-tickets', null, () => localStorage.setItem('auth_pending_return_to', '/account/my-tickets')],
    ['a ticket link', cb(`/t/${T64}`), `/t/${T64}`, null],
    ['a door', cb('/door/8b1f6f0e-3c59-4c57-9f0f-1a2b3c4d5e6f'), '/door/8b1f6f0e-3c59-4c57-9f0f-1a2b3c4d5e6f', null],
    ['a door invite', cb(`/door/join/${T64}`), `/door/join/${T64}`, null],
    ['a raffle door', cb(`/raffle/door/${T64}`), `/raffle/door/${T64}`, null],
    ['a raffle win', cb('/raffle/win/tok?again=1'), '/raffle/win/tok?again=1', null],
    ['a raffle winner who cannot come', cb('/dashboard/cant-come?w=1'), '/dashboard/cant-come?w=1', null],
    ['a claim link', cb(CLAIM), CLAIM, null],
    ['a teacher claim link', cb('/claim/teacher-link/abc'), '/claim/teacher-link/abc', null],
    ['a page to claim', cb('/organisers/o1?claim=1'), '/organisers/o1?claim=1', null],
    ['an organiser invite', cb('/invite?token=t1'), '/invite?token=t1', null],
    ['a class invite', cb('/join/class/t1'), '/join/class/t1', null],
    ['an ambassador link', cb('/join/a/c1'), '/join/a/c1', null],
    ['the organiser door', cb('/add-events'), '/add-events', null],
    ['the older organiser setup', cb('/start-organiser'), '/start-organiser', null],
    ['organiser home', cb('/account/o'), '/account/o', null],
    ['an organiser\'s own page', cb('/account/p3?o=o1'), '/account/p3?o=o1', null],
    ['an organiser account, nowhere', cb(null, '&mode=signin'), '/account/continue', null, () => { user.user_metadata = { user_type: 'organiser' }; }],
    ['the teacher area', cb('/account/t/classes'), '/account/t/classes', null],
    ['the DJ area', cb('/account/dj'), '/account/dj', null],
    ['the reminder email', cb('/app/welcome?r=tok'), '/app/welcome?r=tok', null],
    ['a hidden account', cb('/event/e1'), '/account/restore', null, () => { h.restore = '/account/restore'; }],
    ['the dancer area closed to them', cb('/event/e1'), '/event/e1', null, () => { h.allowed = false; }],
  ];
  const CELLS = PLACES.flatMap(([place, at, plain, then, prep]) => SETS.map(([name, set, left]) => [place, name, at, left && then ? more(then) : plain, () => { prep?.(); set(); }] as const));

  it.each(CELLS)('the four basics done, heading to %s, %s', async (_p, _s, at, want, set) => {
    set();
    mount(at);
    expect(await landed()).toBe(want);
  });

  it.each(CELLS.filter((c) => c[0] === 'a page' || c[0] === 'tickets'))('a first sign-in, the basics done, heading to %s, %s: the same', async (_p, _s, at, want, set) => {
    first();
    set();
    mount(at);
    expect(await landed()).toBe(want);
  });

  it('only the photo missing, then more: the photo screen first, then the rest, then the page', async () => {
    photoOnly();
    h.more = { missing: ['partner'], values: ALL };
    mount(cb('/event/e1'));
    expect(await landed()).toBe(photo(more('/event/e1'), '/event/e1'));
  });
  it('only the photo missing, then more, heading to tickets or an organiser page: the photo alone, as before', async () => {
    for (const to of ['/account/my-tickets', '/account/o?o=o1']) {
      photoOnly();
      h.more = { missing: ['partner'], values: ALL };
      user.last_sign_in_at = `2026-12-20T09:00:0${to.length % 10}Z`;
      mount(cb(to));
      expect(await landed()).not.toContain('ask%3Dsignin');
      cleanup();
    }
  });
  it('the event\'s own address rides over the bridge', async () => {
    h.hint = true;
    MUSTS();
    mount(cb(EVENT, '&mode=signin'));
    expect(await landed()).toBe(more(BRIDGE));
  });
  it('a read slower than 6 seconds: where they were going, and a late answer moves nobody', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.completion = 'complete';
    h.more = 'hang';
    mount(cb('/event/e1'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(screen.queryByTestId('landed')).toBeNull();
    await vi.advanceTimersByTimeAsync(1200);
    expect(await landed()).toBe('/event/e1');
  });
  it('one sign-in asks once; the next one asks again', async () => {
    MUSTS();
    for (const [stamp, want] of [['a', more('/event/e1')], ['a', '/event/e1'], ['b', more('/event/e1')]]) {
      user.last_sign_in_at = `2026-12-20T09:00:0${stamp === 'a' ? 1 : 2}Z`;
      mount(cb('/event/e1'));
      expect(await landed()).toBe(want);
      cleanup();
    }
  });
  // Owner 2027-01-02 (brief signup-basics-lock, point 6): was "no optional question returns"; now every new sign-in asks all that is left.
  it('"Skip" or "Not now" on each, signed in again on this device: all that is left is asked again, but not the country', async () => {
    OPTIONAL();
    rememberSkipped(user.id, 'bio', 'surname', 'nationality');
    clearPersonScopedStorage();
    mount(cb('/event/e1'));
    expect(await landed()).toBe(more('/event/e1'));
    expect(readSkipped(user.id)).toEqual(['nationality']);
    // Skipped again, then the same sign-in's callback opened again: not asked, and what was skipped stays skipped.
    rememberSkipped(user.id, 'bio', 'surname');
    cleanup();
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/event/e1');
    expect(readSkipped(user.id)).toEqual(['nationality', 'bio', 'surname']);
  });
  it('only the country left: not asked', async () => {
    h.completion = 'complete'; h.missing = [];
    h.more = { missing: ['nationality'], values: ALL };
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/event/e1');
  });
  it('a sign-in with no time on it is still asked the next time', async () => {
    MUSTS();
    user.last_sign_in_at = '';
    mount(cb('/event/e1'));
    expect(await landed()).toBe(more('/event/e1'));
    expect(Object.keys(localStorage).filter((k) => k.startsWith('resume_asked'))).toEqual([]);
  });
  it('the bring-back switched off: still asked; the sign-up poster off: nothing is read', async () => {
    h.resume = false;
    MUSTS();
    mount(cb('/event/e1'));
    expect(await landed()).toBe(more('/event/e1'));
    cleanup();
    h.poster = false;
    rpcLoose.mockClear();
    user.last_sign_in_at = '2026-12-21T09:00:00Z';
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/event/e1');
    expect(rpcLoose).not.toHaveBeenCalledWith('my_profile_missing_v2', undefined);
  });
  it('a teacher with a compulsory blank: the teacher journey asks, not this', async () => {
    h.teacherDancer = true;
    teach.due.mockResolvedValue({ hasRole: true, missing: ['whatsapp'] });
    MUSTS();
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/event/e1');
  });

  it('no storage (in-app browser): still asked, and only once', async () => {
    const real = Storage.prototype.setItem;
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k.startsWith('resume_asked')) throw new Error('blocked');
      real.call(this, k, v);
    });
    mount(cb('/event/e1'));
    expect(await landed()).toBe(ask('/event/e1'));
    cleanup();
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/event/e1');
    set.mockRestore();
  });
});
