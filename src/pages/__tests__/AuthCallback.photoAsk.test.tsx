// @vitest-environment jsdom
/**
 * The photo ask (flags.signinPhotoAsk) at /auth/callback, where every sign-in door ends: account state x answer x destination.
 * Same shape as AuthCallback.resume.test.tsx. Paths are literals on purpose.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({
  on: true,
  resume: false,
  bridge: true,
  hint: false,
  teacherDancer: false,
  ask: 'add' as 'add' | 'redo' | null | 'absent' | 'throws' | 'hang',
  allowed: true,
  completion: 'complete' as 'complete' | 'incomplete' | 'no_profile' | 'throw',
  missing: [] as string[],
  more: null as string[] | null,
  restore: null as string | null,
}));
const getSession = vi.hoisted(() => vi.fn());
const maybeSingle = vi.hoisted(() => vi.fn());
const rpcLoose = vi.hoisted(() => vi.fn());
const user = vi.hoisted(() => ({ id: 'u1', user_metadata: {} as Record<string, unknown>, email_confirmed_at: '', last_sign_in_at: '' }));
const OLD_ACCOUNT = { email_confirmed_at: '2026-01-01T09:00:00Z', last_sign_in_at: '2026-12-16T09:00:05Z' };
const NEW_ACCOUNT = { email_confirmed_at: '2026-12-16T09:00:00Z', last_sign_in_at: '2026-12-16T09:00:05Z' };

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: vi.fn(async () => ({ data: { organisers: [] }, error: null })),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
    auth: { getSession, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  },
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose }));
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: async () => ({ status: 'no_match', profileId: null }), shouldArmFinishHop: () => false }));
vi.mock('@/lib/claimMyOrganisers', async (orig) => ({ ...(await orig<typeof import('@/lib/claimMyOrganisers')>()), claimOrganisersAtSignIn: async () => [] }));
vi.mock('@/lib/myPersona', () => ({ fetchMyPersonaId: async () => 'p1' }));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: async () => h.restore }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/lib/termsConsent', () => ({ acceptTerms: async () => true }));
vi.mock('@/hooks/useProfileCompletion', () => ({
  fetchProfileCompletion: async () => {
    if (h.completion === 'throw') throw new Error('boom');
    return { status: h.completion, missing: h.missing, profileId: 'p1' };
  },
}));
vi.mock('@/lib/featureFlags', () => ({ flags: {
  organiserSelfServe: true, dancerSignupPoster: true, signinDoors: false, organiserDoor: false,
  get signinPhotoAsk() { return h.on; }, get resumeOnSignIn() { return h.resume; }, get eventSignupQuestions() { return h.bridge; },
  get signinHint() { return h.hint; }, get teacherDancer() { return h.teacherDancer; },
} }));
const due = vi.hoisted(() => vi.fn());
vi.mock('@/modules/teacher-way-in/journeyDoor', () => ({ journeyDue: due }));
vi.mock('@/modules/teacher-claim/claimAnyoneFlag', () => ({ CLAIM_ANYONE_ENABLED: false }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import AuthCallback from '../AuthCallback';
import { eventExit } from '@/lib/authRouting';

function Landed() {
  const l = useLocation();
  return <div data-testid="landed">{l.pathname + l.search}</div>;
}
const mount = (entry: string) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[entry]}>
      <Routes><Route path="/auth/callback" element={<AuthCallback />} /><Route path="*" element={<Landed />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
const landed = async () => (await waitFor(() => screen.getByTestId('landed'))).textContent;
const cb = (to: string | null, extra = '&mode=signin') => `/auth/callback?x=1${extra}${to ? `&returnTo=${encodeURIComponent(to)}` : ''}`;
const photo = (ask: 'add' | 'redo', after: string, back = after) => `/app/me/photo?ask=${ask}&return=${encodeURIComponent(after)}&back=${encodeURIComponent(back)}`;
const askRead = () => rpcLoose.mock.calls.some(([fn]) => fn === 'my_photo_ask_v1');
const noPhoto = () => { h.ask = 'add'; h.completion = 'incomplete'; h.missing = ['avatar_url']; };
const background = () => { h.ask = 'redo'; h.completion = 'complete'; h.missing = []; };
const T64 = 'a'.repeat(64);
const EVENT = 'https://thursday.bachatacalendar.co.uk/';
const BRIDGE = `/event-return?to=${encodeURIComponent(EVENT)}`;
const ANSWERED = { languages: ['English'], dance_styles: ['Sensual'], bio: 'x', instagram: 'x', surname: 'x', phone: 'x', display_name: 'x', favorite_songs: ['x'], achievements: ['x'], facebook: 'x', website_url: 'x' };

let n = 0;
beforeEach(() => {
  Object.assign(h, { on: true, resume: false, bridge: true, hint: false, teacherDancer: false, allowed: true, more: null, restore: null });
  noPhoto();
  due.mockReset().mockResolvedValue(null);
  n += 1;
  Object.assign(user, OLD_ACCOUNT, { id: `photo${n}`, user_metadata: {} });
  localStorage.clear(); sessionStorage.clear();
  getSession.mockResolvedValue({ data: { session: { user } } });
  maybeSingle.mockResolvedValue({ data: { id: 'p1', first_name: 'Ana', based_city_id: 'c1', dance_role: 'Follower' }, error: null });
  rpcLoose.mockReset().mockImplementation(async (fn: string) => {
    if (fn === 'my_photo_ask_v1') {
      if (h.ask === 'hang') return new Promise(() => {});
      if (h.ask === 'throws') throw new TypeError('Failed to fetch');
      return h.ask === 'absent' ? { data: null, error: { message: 'function does not exist' } } : { data: { ask: h.ask }, error: null };
    }
    if (fn === 'my_profile_missing_v2') return h.more ? { data: { profile_id: 'p1', not_saved: [], missing: h.more, values: ANSWERED }, error: null } : { data: null, error: { message: 'offline' } };
    if (fn === 'dancer_area_gate_v1') return { data: { open: false, allowed: h.allowed }, error: null };
    return { data: { roles: [], declined: [], changed: true }, error: null };
  });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('asked', () => {
  it.each<[string, () => void, string, string]>([
    ['no photo, a page', noPhoto, cb('/event/e1'), photo('add', '/event/e1')],
    ['no photo, nowhere: "Carry on" opens the calendar', noPhoto, cb(null), photo('add', '/account/continue', '/')],
    ['no photo, the calendar', noPhoto, cb('/'), photo('add', '/')],
    ['no photo, a magic link', noPhoto, cb('/event/e1', ''), photo('add', '/event/e1')],
    ['a photo with a background, a page', background, cb('/event/e1'), photo('redo', '/event/e1')],
    ['a photo with a background, nowhere', background, cb(null), photo('redo', '/account/continue')],
  ])('%s', async (_n, set, at, want) => {
    set();
    mount(at);
    expect(await landed()).toBe(want);
  });

  it.each([['dancer', {}], ['teacher', { role_intent: ['teacher'] }], ['DJ', { role_intent: ['dj'] }], ['organiser person', { user_type: 'organiser' }]])('the same for a %s', async (_n, meta) => {
    background();
    user.user_metadata = meta;
    mount(cb('/event/e1'));
    expect(await landed()).toBe(photo('redo', '/event/e1'));
  });

  it('the bring-back on: "add" wins over its photo screen, one photo screen only', async () => {
    h.resume = true;
    mount(cb('/event/e1'));
    expect(await landed()).toBe(photo('add', '/event/e1'));
  });
  it('the bring-back on, questions left after the photo: the photo, then those', async () => {
    h.resume = true;
    h.more = ['partner'];
    mount(cb('/event/e1'));
    expect(await landed()).toBe(photo('add', '/app/welcome?returnTo=%2Fevent%2Fe1&ask=signin', '/event/e1'));
  });
  it('a background and a question left: the photo, then the question', async () => {
    background();
    h.more = ['partner'];
    mount(cb('/event/e1'));
    expect(await landed()).toBe(photo('redo', '/app/welcome?returnTo=%2Fevent%2Fe1&ask=signin'));
  });
  it('an event on its own address rides over the bridge', async () => {
    h.hint = true;
    mount(cb(EVENT));
    expect(await landed()).toBe(photo('add', BRIDGE));
  });

  it('once per sign-in: opened again, no second ask; the next sign-in asks again', async () => {
    for (const [stamp, want] of [[1, photo('add', '/event/e1')], [1, '/event/e1'], [2, photo('add', '/event/e1')]] as const) {
      user.last_sign_in_at = `2026-12-20T09:00:0${stamp}Z`;
      mount(cb('/event/e1'));
      expect(await landed()).toBe(want);
      cleanup();
    }
  });
  it('once per sign-in with storage blocked (in-app browser)', async () => {
    const real = Storage.prototype.setItem;
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (/^(photo|resume)_asked/.test(k)) throw new Error('blocked');
      real.call(this, k, v);
    });
    mount(cb('/event/e1'));
    expect(await landed()).toBe(photo('add', '/event/e1'));
    cleanup();
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/event/e1');
    set.mockRestore();
  });
});

describe('not asked: today\'s landing', () => {
  it.each<[string, () => void]>([
    ['the server says nothing to ask', () => { h.ask = null; }],
    ['the function is not there yet', () => { h.ask = 'absent'; }],
    ['offline', () => { h.ask = 'throws'; }],
    ['the dancer area is closed to them', () => { h.allowed = false; }],
    ['the completeness read failed', () => { h.completion = 'throw'; }],
    ['no profile row', () => { h.completion = 'no_profile'; }],
    ['a teacher whose own journey is due', () => { h.teacherDancer = true; due.mockResolvedValue({ hasRole: true, missing: ['whatsapp'] }); }],
  ])('%s', async (_n, set) => {
    set();
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/event/e1');
  });
  it('a slow answer', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.ask = 'hang';
    mount(cb('/event/e1'));
    await vi.advanceTimersByTimeAsync(4100);
    expect(await landed()).toBe('/event/e1');
  });
  it('a hidden account goes to restore', async () => {
    h.restore = '/account/restore';
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/account/restore');
  });
  it('a brand new sign-up keeps its questions and is not asked twice', async () => {
    Object.assign(user, NEW_ACCOUNT);
    mount(cb('/event/e1', '&mode=signup'));
    expect(await landed()).toBe('/app/welcome?returnTo=%2Fevent%2Fe1');
    expect(askRead()).toBe(false);
  });
  it('the bring-back shows the questions; opened again, still no photo ask', async () => {
    h.resume = true;
    h.missing = ['first_name', 'avatar_url'];
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/app/welcome?returnTo=%2Fevent%2Fe1&resume=1');
    cleanup();
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/event/e1');
  });
  it('the event bridge switched off: the event itself', async () => {
    h.hint = true;
    h.bridge = false;
    const leave = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    mount(cb(EVENT));
    await waitFor(() => expect(leave).toHaveBeenCalledWith(EVENT));
    leave.mockRestore();
  });

  const SKIPS = ['/app/tickets?o=1', '/account/my-tickets', `/t/${T64}`, '/event/e1?buying=1', '/raffle/win/tok?again=1', `/raffle/door/${T64}`, '/dashboard/cant-come?w=1', '/account/o', '/account/p3?o=o1', '/start-organiser', '/add-events', '/account/t/classes', '/account/dj', '/teach', `/claim/${T64}`, '/claim/teacher-link/abc', '/organisers/o1?claim=1', '/invite?token=t1', '/join/class/t1', '/join/a/c1', '/door/8b1f6f0e-3c59-4c57-9f0f-1a2b3c4d5e6f', '/app/welcome?r=tok'];
  const CELLS = SKIPS.flatMap((to) => ([['add', noPhoto], ['redo', background]] as const).flatMap(([kind, set]) => [false, true].map((resume) => [to, kind, resume, set] as const)));
  it.each(CELLS)('heading to %s, %s, bring-back %s', async (to, _k, resume, set) => {
    set();
    h.resume = resume;
    mount(cb(to));
    expect(await landed()).toBe(to);
  });
  it.each([['add', noPhoto], ['redo', background]] as const)('a ticket checkout, %s', async (_k, set) => {
    set();
    mount(cb('/app/home', '&mode=tickets'));
    expect(await landed()).toBe('/app/home');
  });
});

describe('review findings', () => {
  it.each([[`${EVENT}?buying=1`], [`${EVENT}tickets`]])('a ticket buyer on an event address (%s), bring-back on: never stopped for a photo', async (url) => {
    h.hint = true;
    h.resume = true;
    mount(cb(url));
    expect(await landed()).toBe(`/event-return?to=${encodeURIComponent(url)}`);
  });
  it.each([[false], [true]])('a ticket buyer on an event address with an old stored page, bring-back %s: never stopped', async (bringBack) => {
    const url = `${EVENT}?buying=1`;
    h.hint = true;
    h.resume = bringBack;
    localStorage.setItem('auth_pending_return_to', '/dancers');
    const leave = vi.spyOn(eventExit, 'assign').mockImplementation(() => {});
    mount(cb(url));
    // Bring-back off: a full page load to the event itself. On: over the bridge.
    if (bringBack) expect(await landed()).toBe(`/event-return?to=${encodeURIComponent(url)}`);
    else await waitFor(() => expect(leave).toHaveBeenCalledWith(url));
    leave.mockRestore();
  });
  it('a slow ask while the bring-back shows its photo screen: opened again, no second photo screen', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.resume = true;
    h.ask = 'hang';
    mount(cb('/event/e1'));
    await vi.advanceTimersByTimeAsync(4100);
    expect(await landed()).toBe('/app/me/photo?return=%2Fevent%2Fe1');
    cleanup();
    h.ask = 'add';
    mount(cb('/event/e1'));
    expect(await landed()).toBe('/event/e1');
  });
  it('"Already listed?" then Continue, questions left too: the photo ask as first chosen', async () => {
    background();
    h.more = ['partner'];
    user.user_metadata = { role_intent: ['teacher'] };
    mount(cb('/event/e1', '&mode=signup'));
    fireEvent.click(await screen.findByRole('button', { name: /continue/i }));
    expect(await landed()).toBe(photo('redo', '/app/welcome?returnTo=%2Fevent%2Fe1&ask=signin'));
  });
});

describe('switch off: exactly today, and nothing is read', () => {
  it.each<[string, () => void, string, string]>([
    ['no photo', noPhoto, '/event/e1', '/event/e1'],
    ['a background', background, '/event/e1', '/event/e1'],
    ['no photo, the bring-back on', () => { noPhoto(); h.resume = true; }, '/event/e1', '/app/me/photo?return=%2Fevent%2Fe1'],
    ['no photo, the bring-back on, heading to tickets', () => { noPhoto(); h.resume = true; }, '/account/my-tickets', '/app/me/photo?return=%2Faccount%2Fmy-tickets'],
  ])('%s', async (_n, set, to, want) => {
    h.on = false;
    set();
    mount(cb(to));
    expect(await landed()).toBe(want);
    expect(askRead()).toBe(false);
  });
});
