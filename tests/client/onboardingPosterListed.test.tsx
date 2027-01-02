// @vitest-environment jsdom
/**
 * Sign-up poster S4c: the Teacher/DJ landing at the end of the questions, and "Already listed?" gone from the join
 * (short join): no box on any question, and the callback leaves no mark for one.
 * The finished screen moves a DEFAULT destination by signupIntentLanding. Flag OFF = today.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.hoisted(() => vi.stubEnv('VITE_ENABLE_DANCER_ONBOARDING_V3', 'true'));
const posterFlag = vi.hoisted(() => ({ on: true }));
const rpc = vi.hoisted(() => ({ fn: vi.fn() }));
const claim = vi.hoisted(() => ({ status: 'no_match' }));
const selfServe = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  const over: Record<string, () => unknown> = { dancerSignupPoster: () => posterFlag.on, severalEmails: () => false, signinHint: () => false, organiserSelfServe: () => selfServe.on };
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (typeof k === 'string' && over[k] ? over[k]() : Reflect.get(t, k)) }) };
});
vi.mock('@/hooks/useAuth', async (importOriginal) => (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
vi.mock('@/lib/analytics', async (importOriginal) => ({ ...(await importOriginal<object>()), trackAnalyticsEvent: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpc.fn(...a) }));
vi.mock('@/modules/dancer-app/screens/onboarding/useLazy', () => ({ useLazy: () => ({ FAVORITE_STYLE_OPTIONS: ['Zouk'] }) }));
// The callback's own reads (only the AuthCallback describe renders it).
vi.mock('@/lib/claimMyDancerProfile', () => ({ claimAtSignIn: async () => ({ status: claim.status, profileId: null }), shouldArmFinishHop: () => false }));
vi.mock('@/lib/claimMyOrganisers', async (orig) => ({ ...(await orig<typeof import('@/lib/claimMyOrganisers')>()), claimOrganisersAtSignIn: async () => [] }));
vi.mock('@/lib/myPersona', async (orig) => ({ ...(await orig<object>()), fetchMyPersonaId: async () => null }));
vi.mock('@/lib/accountDeletion', async (orig) => ({ ...(await orig<object>()), signInDeletionTarget: async () => null }));
vi.mock('@/lib/termsConsent', () => ({ acceptTerms: async () => true }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/hooks/useProfileCompletion', async (orig) => ({ ...(await orig<object>()), fetchProfileCompletion: async () => ({ status: 'incomplete' }) }));
// A claim-link return (/claim/teacher-link/<token>) counts only with a claim flag on.

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { FAKE_USER_ID, makeProfile } from '@/modules/dancer-app/api/fixtures';
import type { MyDancerEdit } from '@/modules/dancer-app/api/types';
import { ALREADY_LISTED_TITLE, posterInFlowMarkKey } from '@/lib/auth-otp-routing';
import { supabase } from '@/integrations/supabase/client';
import AuthCallback from '@/pages/AuthCallback';

/** The mark older builds left in this tab for the box. */
const OLD_MARK = (id: string) => `poster_already_listed_v1:${id}`;
const MARK = OLD_MARK(FAKE_USER_ID);
const seat = { answer: 'none' as 'none' | 'held' | 'fail' | 'hang' };
const intent = { roles: [] as string[] };
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  rpc.fn.mockReset();
  seat.answer = 'none';
  intent.roles = [];
  claim.status = 'no_match';
  rpc.fn.mockImplementation(async (fn: string) => {
    if (fn === 'my_role_intent_v1') return { data: { roles: intent.roles, declined: [] }, error: null };
    if (fn === 'organiser_home_v1') {
      if (seat.answer === 'hang') return new Promise(() => {});
      if (seat.answer === 'fail') return { data: null, error: { message: 'down' } };
      return { data: { organisers: seat.answer === 'held' ? [{ id: 'o1' }] : [] }, error: null };
    }
    if (fn === 'my_profile_missing_v2') return { data: { missing: [], values: {} }, error: null };
    return { data: { roles: ['dancer'], changed: true }, error: null };
  });
});
afterEach(() => {
  cleanup();
  resetShell();
  vi.restoreAllMocks();
  posterFlag.on = true;
  selfServe.on = false;
});

const box = () => screen.queryByTestId('poster-already-listed') ?? screen.queryByText(ALREADY_LISTED_TITLE);
const tick = (r: string) => fireEvent.click(screen.getByTestId(`onboarding-role-${r}`));
/** The join's first question, for an account whose stored intent is these roles. */
const openJoin = async (stored: string[], midFlow = false) => {
  intent.roles = stored;
  const r = renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: makeProfile({ buyer_roles: [] }) } });
  // A reload mid-flow (in-flow mark set) says "Welcome back" first (spec Back-again): press "Carry on where I was".
  if (midFlow) fireEvent.click(await screen.findByTestId('poster-back-again-go'));
  await screen.findByTestId('onboarding-name');
  return r;
};

describe('the join never says "Already listed?"', () => {
  it.each([
    ['DJ', ['dj']],
    ['Teacher and DJ', ['teacher', 'dj']],
    ['Dancer and Organiser', ['dancer', 'organiser']],
  ])('%s, with an older build\u2019s mark: no box, still the one Continue', async (_n, roles) => {
    sessionStorage.setItem(MARK, '1');
    await openJoin(roles);
    expect(box()).toBeNull();
    expect(screen.getAllByTestId('onboarding-continue')).toHaveLength(1);
  });

  it('no mark, or another account\u2019s: no box', async () => {
    sessionStorage.setItem(OLD_MARK('someone-else'), '1');
    await openJoin(['dj']);
    expect(box()).toBeNull();
  });

  it('blocked storage: the first question still works', async () => {
    const real = Storage.prototype.getItem;
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, k: string) {
      if (this === window.sessionStorage) throw new Error('blocked');
      return real.call(this, k);
    });
    await openJoin(['dj']);
    expect(box()).toBeNull();
    expect(screen.getByTestId('onboarding-continue')).toBeTruthy();
  });

  it('nor after a reload mid-join', async () => {
    sessionStorage.setItem(MARK, '1');
    await openJoin(['dj']);
    cleanup();
    resetShell();
    await openJoin(['dj'], true);
    expect(box()).toBeNull();
  });

  it('flag OFF: no box on the roles step, even with the mark and Teacher ticked', async () => {
    posterFlag.on = false;
    sessionStorage.setItem(MARK, '1');
    // Name, city and role answered (today's flow asks those first); the photo still missing so it is not finished.
    // The "You're in" moment already seen in this tab, so today's flow opens straight on its roles step.
    sessionStorage.setItem('da-onboarding-v8-youre-in', '1');
    const p = makeProfile({ buyer_roles: [] });
    renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: { ...p, strength: { ...p.strength, missing: ['photo'] } } } });
    await screen.findByTestId('onboarding-role-teacher');
    tick('teacher');
    expect(screen.getByTestId('onboarding-role-teacher').getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByTestId('poster-frame')).toBeNull();
    expect(box()).toBeNull();
    expect(rpc.fn).not.toHaveBeenCalledWith('organiser_home_v1');
  });
});

/** Every must answered: "Use this photo" shows the finished screen. */
/** The finished screen's own button (a dancer also has "Do you teach, DJ or run events?"). */
const carryOn = async () => {
  const done = await screen.findByTestId('youre-in', {}, { timeout: 6000 });
  return within(done).getAllByRole('button')[0];
};
const toDone = async (buyer: MyDancerEdit['buyer_roles'], path = '/app/welcome') => {
  const p = makeProfile({ nationality: 'GB', buyer_roles: buyer, favorite_styles: ['Zouk'], dance_started_year: 2020, looking_for_partner: false, avatar_url: 'https://x.test/a.jpg', bio: null, instagram: null, website_url: null });
  sessionStorage.setItem('da-onboarding-v3-photo', '1');
  const r = renderInShell({ path, backend: { shape: 'emptyStub', profile: { ...p, strength: { ...p.strength, missing: [] } } } });
  await screen.findByTestId('onboarding-photo');
  fireEvent.click(screen.getByTestId('onboarding-continue'));
  const go = await carryOn();
  return { r, go };
};
const leave = async (r: ReturnType<typeof renderInShell>, go: HTMLElement) => {
  fireEvent.click(go);
  await waitFor(() => expect(r.location()).not.toContain('/app/welcome'));
  return r.location();
};

describe('the end: Teacher/DJ landing', () => {
  it('Teacher saved, no organiser seat: the button goes to the Teacher area and says Continue', async () => {
    const { r, go } = await toDone(['dancer', 'teacher']);
    expect(go.textContent).toBe('Continue');
    expect(await leave(r, go)).toBe('/account/t');
  });

  it('DJ only: the DJ area', async () => {
    const { r, go } = await toDone(['dj']);
    expect(await leave(r, go)).toBe('/account/dj');
  });

  it('an organiser seat keeps the default (Home)', async () => {
    seat.answer = 'held';
    const { r, go } = await toDone(['teacher']);
    expect(go.textContent).toBe('Go to Home');
    expect(await leave(r, go)).toBe('/app/home');
  });

  it('the seat read fails: keeps Home', async () => {
    seat.answer = 'fail';
    const { r, go } = await toDone(['teacher']);
    expect(await leave(r, go)).toBe('/app/home');
  });

  it('the seat read times out: keeps Home', async () => {
    seat.answer = 'hang';
    const { r, go } = await toDone(['teacher']);
    expect(await leave(r, go)).toBe('/app/home');
  }, 10000);

  it("the callback's plain sign-up default (self-serve on: /account/continue) is a default too", async () => {
    selfServe.on = true;
    const { r, go } = await toDone(['teacher'], '/app/welcome?returnTo=%2Faccount%2Fcontinue');
    expect(await leave(r, go)).toBe('/account/t');
  });

  it('an explicit returnTo wins and no seat is read', async () => {
    const { r, go } = await toDone(['teacher'], '/app/welcome?returnTo=%2Faccount%2Fo');
    expect(go.textContent).toBe('Next: set up your organiser page');
    expect(await leave(r, go)).toBe('/account/o');
    expect(rpc.fn).not.toHaveBeenCalledWith('organiser_home_v1');
  });

  it('Dancer only: Home, no seat read', async () => {
    const { r, go } = await toDone(['dancer']);
    expect(await leave(r, go)).toBe('/app/home');
    expect(rpc.fn).not.toHaveBeenCalledWith('organiser_home_v1');
  });

  it('an explicit returnTo=/app/home wins too: Home, no seat read', async () => {
    const { r, go } = await toDone(['teacher'], '/app/welcome?returnTo=%2Fapp%2Fhome');
    expect(await leave(r, go)).toBe('/app/home');
    expect(rpc.fn).not.toHaveBeenCalledWith('organiser_home_v1');
  });
});

/** Finished apart from the bio, no photo hand-off flag: today this leaves /app/welcome at once. */
const bioOnlyLeft = (buyer: MyDancerEdit['buyer_roles']) => {
  const p = makeProfile({ nationality: 'GB', buyer_roles: buyer, favorite_styles: ['Zouk'], dance_started_year: 2020, looking_for_partner: false, avatar_url: 'https://x.test/a.jpg', bio: null, instagram: null, website_url: null });
  return renderInShell({ path: '/app/welcome', backend: { shape: 'emptyStub', profile: { ...p, strength: { ...p.strength, missing: [] } } } });
};
const FLOW = posterInFlowMarkKey(FAKE_USER_ID);

describe('reload or return before leaving the questions', () => {
  it('(a) a reload on the finished screen shows it again and still lands a Teacher in /account/t', async () => {
    await toDone(['teacher']);
    expect(localStorage.getItem(FLOW)).toBe('1');
    cleanup();
    resetShell();
    const r = bioOnlyLeft(['teacher']);
    const go = await carryOn();
    expect(go.textContent).toBe('Continue');
    expect(await leave(r, go)).toBe('/account/t');
    // Leaving clears the mark: the next visit behaves as today.
    expect(localStorage.getItem(FLOW)).toBeNull();
  }, 15000);

  it('(b) a new tab with only the bio unanswered: the finished screen, then /account/t', async () => {
    localStorage.setItem(FLOW, '1');
    const r = bioOnlyLeft(['teacher']);
    expect(await leave(r, await carryOn())).toBe('/account/t');
  }, 10000);

  it('no mark: a finished profile leaves at once, as today', async () => {
    const r = bioOnlyLeft(['teacher']);
    await waitFor(() => expect(r.location()).toBe('/app/home'));
    expect(screen.queryByTestId('onboarding-done')).toBeNull();
  });

  it("another account's mark does not count", async () => {
    localStorage.setItem(posterInFlowMarkKey('someone-else'), '1');
    const r = bioOnlyLeft(['teacher']);
    await waitFor(() => expect(r.location()).toBe('/app/home'));
  });

  it('blocked storage: leaves at once, nothing breaks', async () => {
    localStorage.setItem(FLOW, '1');
    const real = Storage.prototype.getItem;
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, k: string) {
      if (k === FLOW) throw new Error('blocked');
      return real.call(this, k);
    });
    const r = bioOnlyLeft(['teacher']);
    await waitFor(() => expect(r.location()).toBe('/app/home'));
  });

  it('flag OFF: the mark changes nothing', async () => {
    posterFlag.on = false;
    localStorage.setItem(FLOW, '1');
    bioOnlyLeft(['teacher']);
    await waitFor(() => expect(screen.queryByTestId('poster-frame')).toBeNull());
    expect(screen.queryByTestId('onboarding-done')).toBeNull();
  });
});

describe('AuthCallback leaves no "Already listed?" mark', () => {
  const user = { id: 'u-cb', user_metadata: {}, email_confirmed_at: '2026-12-01T10:00:00Z', last_sign_in_at: null };
  const runCallback = async (url = '/auth/callback?mode=signup') => {
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({ data: { session: { user } }, error: null } as never);
    vi.spyOn(supabase.auth, 'onAuthStateChange').mockReturnValue({ data: { subscription: { unsubscribe: () => {} } } } as never);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="*" element={<div data-testid="landed" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByTestId('landed', {}, { timeout: 8000 });
  };
  const marks = () => Object.keys(sessionStorage).filter((k) => k.startsWith('poster_already_listed'));

  it.each(['no_match', 'linked', 'unavailable', 'ambiguous'])('claim %s: no mark', async (status) => {
    claim.status = status;
    await runCallback();
    expect(marks()).toEqual([]);
  }, 10000);

  it('a claim-link return with no_match: no mark', async () => {
    await runCallback('/auth/callback?mode=signup&returnTo=%2Fclaim%2Fteacher-link%2Ftok123');
    expect(marks()).toEqual([]);
  }, 10000);

  it('flag OFF: no mark', async () => {
    posterFlag.on = false;
    await runCallback();
    expect(marks()).toEqual([]);
  }, 10000);
});
