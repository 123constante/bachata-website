// @vitest-environment jsdom
// Several emails C1a: sign-in swap — one test per "what can go wrong" in the brief.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

const invoke = vi.fn();
const verifyOtp = vi.fn();
const signOut = vi.fn();
const authSignOut = vi.fn(async (_o?: unknown) => ({ error: null }));
// C1b call sites: the switch, the claim steps and the order they run in.
const h = vi.hoisted(() => ({ flagOn: false, order: [] as string[] }));
// The browser's stored session, shared by every tab (module instance).
const store: { session: { user: { id: string } } | null } = { session: null };
const getSession = vi.fn(async () => ({ data: { session: store.session }, error: null }));
let authCb: ((event: string, session: unknown) => void) | null = null;
const onAuthStateChange = vi.fn((cb: (event: string, session: unknown) => void) => {
  authCb = cb;
  return { data: { subscription: { unsubscribe: vi.fn() } } };
});

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ signOut }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: (...a: unknown[]) => invoke(...a) },
    auth: {
      verifyOtp: (...a: unknown[]) => verifyOtp(...a),
      getSession: () => getSession(),
      onAuthStateChange: (cb: (event: string, session: unknown) => void) => onAuthStateChange(cb),
      signOut: (o?: unknown) => authSignOut(o),
    },
  },
}));

vi.mock('@/lib/featureFlags', () => ({ flags: { get severalEmails() { return h.flagOn; }, organiserSelfServe: true } }));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async () => ({ data: null, error: { message: 'not mocked' } }) }));
vi.mock('@/lib/claimMyDancerProfile', () => ({
  claimAtSignIn: async () => { h.order.push('claimAtSignIn'); return { status: 'no_match', profileId: null }; },
  shouldArmFinishHop: () => false,
}));
vi.mock('@/lib/accountDeletion', () => ({ signInDeletionTarget: async () => null }));
vi.mock('@/lib/claimMyOrganisers', () => ({
  // Records whose id the organiser claim ran for, then holds: nothing later is under test here.
  claimOrganisersAtSignIn: (id: string) => { h.order.push(`claimOrganisers:${id}`); return new Promise(() => {}); },
}));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));

import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { settleAccountSwap, getSwapState, maskEmail, isFreshSignIn, __resetAccountSwapForTests, sessionAfterSwap, registerSwapSignOut, ASK_LIMIT_MS, SIGN_OUT_WAIT_MS } from '@/lib/accountSwap';
import { AccountSwapGate } from '@/components/AccountSwapGate';
import MagicLinkConfirmation from '@/components/MagicLinkConfirmation';
import AuthCallback from '@/pages/AuthCallback';

const b64url = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function makeSession(id: string, amrAgeS: number | null, email = 'adam.second@gmail.com') {
  const now = Math.floor(Date.now() / 1000);
  const amr = amrAgeS === null ? [{ method: 'password', timestamp: now - 5 }] : [{ method: 'otp', timestamp: now - amrAgeS }];
  const s = { access_token: `h.${b64url({ sub: id, amr })}.s`, user: { id, email } };
  store.session = s;
  return s as never;
}
const httpError = (status: number, body: unknown) => ({
  data: null, error: { name: 'FunctionsHttpError', message: 'non-2xx', context: new Response(JSON.stringify(body), { status }) },
});
const fetchError = () => ({ data: null, error: { name: 'FunctionsFetchError', message: 'Failed to send a request' } });

function Where() { const l = useLocation(); return <div data-testid="where">{l.pathname + l.search}</div>; }
function renderGate() {
  return render(
    <MemoryRouter initialEntries={['/start']}>
      <AccountSwapGate />
      <Routes><Route path="*" element={<Where />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  __resetAccountSwapForTests();
  // The instance the call sites import (a fresh one after the two-tab test's resetModules).
  const live = await import('@/lib/accountSwap');
  live.__resetAccountSwapForTests();
  // The gate registers the app signOut in the real app; here both instances get the test one.
  registerSwapSignOut(() => signOut());
  live.registerSwapSignOut(() => signOut());
  invoke.mockReset(); verifyOtp.mockReset(); signOut.mockReset(); onAuthStateChange.mockClear();
  signOut.mockResolvedValue('signed-out');
  store.session = null; getSession.mockClear();
  authSignOut.mockClear();
  h.flagOn = false; h.order = [];
  authCb = null;
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('switch', () => {
  it('switch off makes no call: App mounts the gate only behind flags.severalEmails', async () => {
    const fs = await import('node:fs');
    const app = fs.readFileSync('src/App.tsx', 'utf8');
    expect(app).toMatch(/flags\.severalEmails \? \(<Suspense fallback=\{null\}><AccountSwapGate \/><\/Suspense>\) : null/);
    expect(fs.readFileSync('app/root.tsx', 'utf8')).toContain('<SeveralEmailsGate />');
    // Lazy: OFF never fetches the gate or the Supabase client on first load.
    expect(app).toMatch(/const AccountSwapGate = lazyWithRetry\(\(\) =>\s+import\("@\/components\/AccountSwapGate"\)/);
    expect(app).not.toMatch(/^import[^;]*(AccountSwapGate|accountSwap|supabase\/client)/m);
    const ff = fs.readFileSync('src/lib/featureFlags.ts', 'utf8');
    expect(ff).toMatch(/severalEmails:\s+import\.meta\.env\.VITE_ENABLE_SEVERAL_EMAILS === 'true'/);
    expect(ff).toMatch(/Remove by 2026-12-30\./);
    // Nothing runs at import time.
    expect(invoke).not.toHaveBeenCalled();
    expect(onAuthStateChange).not.toHaveBeenCalled();
  });
});

describe('settleAccountSwap', () => {
  it('joined:false signs nothing out and is not asked twice', async () => {
    invoke.mockResolvedValue({ data: { ok: true, joined: false }, error: null });
    const s = makeSession('u1', 30);
    expect(await settleAccountSwap(s, signOut)).toBe('none');
    expect(await settleAccountSwap(s, signOut)).toBe('none');
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith('account-signin-swap', { method: 'POST', timeout: 10_000 });
    expect(signOut).not.toHaveBeenCalled();
    expect(getSwapState().phase).toBe('idle');
  });

  it('joined:true verifies with token_hash, shows opening with masked email, and ends idle', async () => {
    invoke.mockResolvedValue({ data: { ok: true, joined: true, token_hash: 'th_123', type: 'email' }, error: null });
    const phases: string[] = [];
    let resolveVerify: (v: unknown) => void = () => {};
    verifyOtp.mockImplementation(() => new Promise((r) => { resolveVerify = r; }));
    const p = settleAccountSwap(makeSession('u2', 30), signOut);
    await vi.waitFor(() => expect(verifyOtp).toHaveBeenCalled());
    phases.push(getSwapState().phase);
    expect(getSwapState().maskedEmail).toBe('ad••••@gmail.com');
    resolveVerify({ data: { user: { id: 'main1' }, session: {} }, error: null });
    expect(await p).toBe('swapped');
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: 'th_123', type: 'email' });
    expect(phases).toEqual(['opening']);
    expect(getSwapState().phase).toBe('idle');
    expect(signOut).not.toHaveBeenCalled();
    // swapped-into id is never asked again
    expect(await settleAccountSwap(makeSession('main1', 30), signOut)).toBe('none');
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it('two concurrent callers make one call and share the promise', async () => {
    invoke.mockResolvedValue({ data: { ok: true, joined: false }, error: null });
    const s = makeSession('u3', 30);
    const a = settleAccountSwap(s, signOut);
    const b = settleAccountSwap(s, signOut);
    expect(a).toBe(b);
    await Promise.all([a, b]);
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['403 proof_required, old session', 403, 'proof_required', 9999],
    ['403 main_unavailable, old session', 403, 'main_unavailable', 9999],
    ['401, fresh sign-in', 401, 'not_signed_in', 30],
    ['500 swap_failed, fresh sign-in', 500, 'swap_failed', 30],
  ])('%s signs out locally and fails', async (_n, status, code, age) => {
    invoke.mockResolvedValue(httpError(status as number, { ok: false, code }));
    expect(await settleAccountSwap(makeSession('u4', age as number), signOut)).toBe('failed');
    expect(signOut).toHaveBeenCalled();
    expect(getSwapState().phase).toBe('failed');
  });

  it.each([401, 429, 500, 503])('old session + %i keeps the session and asks again next time', async (status) => {
    invoke.mockResolvedValue(httpError(status, { ok: false, code: 'x' }));
    const s = makeSession('u4o', 9999);
    expect(await settleAccountSwap(s, signOut)).toBe('none');
    expect(signOut).not.toHaveBeenCalled();
    expect(getSwapState().phase).toBe('idle');
    expect(await settleAccountSwap(s, signOut)).toBe('none');
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it('verifyOtp that never answers fails after 15 s (opening does not hang)', async () => {
    vi.useFakeTimers();
    invoke.mockResolvedValue({ data: { ok: true, joined: true, token_hash: 'th', type: 'email' }, error: null });
    verifyOtp.mockImplementation(() => new Promise(() => {}));
    const p = settleAccountSwap(makeSession('u5t', 30), signOut);
    await vi.advanceTimersByTimeAsync(14_999);
    expect(getSwapState().phase).toBe('opening');
    expect(signOut).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await p).toBe('failed');
    expect(signOut).toHaveBeenCalled();
    expect(getSwapState().phase).toBe('failed');
  });

  it('a session another tab signed out is not asked about', async () => {
    const s = makeSession('u9', 30);
    store.session = null;
    expect(await settleAccountSwap(s, signOut)).toBe('none');
    expect(invoke).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });

  it('verifyOtp failure signs out and fails', async () => {
    invoke.mockResolvedValue({ data: { ok: true, joined: true, token_hash: 'th', type: 'email' }, error: null });
    verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: { message: 'expired' } });
    expect(await settleAccountSwap(makeSession('u5', 30), signOut)).toBe('failed');
    expect(signOut).toHaveBeenCalled();
    expect(getSwapState().phase).toBe('failed');
  });

  it('no answer on a fresh sign-in retries once, then fails', async () => {
    invoke.mockResolvedValue(fetchError());
    expect(await settleAccountSwap(makeSession('u6', 30), signOut)).toBe('failed');
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(signOut).toHaveBeenCalled();
    expect(getSwapState().phase).toBe('failed');
  });

  it('no answer on an old session keeps the session and asks again next time', async () => {
    invoke.mockResolvedValue(fetchError());
    const s = makeSession('u7', 5000);
    expect(await settleAccountSwap(s, signOut)).toBe('none');
    expect(signOut).not.toHaveBeenCalled();
    expect(getSwapState().phase).toBe('idle');
    expect(await settleAccountSwap(s, signOut)).toBe('none');
    expect(invoke).toHaveBeenCalledTimes(4);
  });

  it('no answer retry that succeeds carries on', async () => {
    invoke.mockResolvedValueOnce(fetchError()).mockResolvedValueOnce({ data: { ok: true, joined: false }, error: null });
    expect(await settleAccountSwap(makeSession('u8', 30), signOut)).toBe('none');
    expect(signOut).not.toHaveBeenCalled();
  });
});

describe('two tabs (two module instances, one shared session and lock)', () => {
  const nav = navigator as Navigator & { locks?: unknown };
  let saved: PropertyDescriptor | undefined;
  beforeEach(() => {
    saved = Object.getOwnPropertyDescriptor(nav, 'locks');
    let tail: Promise<unknown> = Promise.resolve();
    const request = (_name: string, cb: () => Promise<unknown>) => {
      const r = tail.then(cb);
      tail = r.catch(() => {});
      return r;
    };
    Object.defineProperty(nav, 'locks', { value: { request }, configurable: true });
  });
  afterEach(() => {
    if (saved) Object.defineProperty(nav, 'locks', saved); else delete nav.locks;
    vi.resetModules();
  });

  it('both tabs hear SIGNED_IN: one asks and swaps, the other does nothing and signs nothing out', async () => {
    vi.resetModules();
    const tabA = await import('@/lib/accountSwap');
    vi.resetModules();
    const tabB = await import('@/lib/accountSwap');
    expect(tabA).not.toBe(tabB);
    invoke.mockResolvedValue({ data: { ok: true, joined: true, token_hash: 'th_tab', type: 'email' }, error: null });
    verifyOtp.mockImplementation(async () => {
      store.session = { user: { id: 'main-tab' } }; // the main-account session is stored
      return { data: { user: { id: 'main-tab' }, session: {} }, error: null };
    });
    const s = makeSession('second-tab', 30);
    const signOutA = vi.fn(); const signOutB = vi.fn();
    const [a, b] = await Promise.all([tabA.settleAccountSwap(s, signOutA), tabB.settleAccountSwap(s, signOutB)]);
    expect([a, b]).toEqual(['swapped', 'none']);
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(verifyOtp).toHaveBeenCalledTimes(1);
    expect(signOutA).not.toHaveBeenCalled();
    expect(signOutB).not.toHaveBeenCalled();
    expect(store.session?.user.id).toBe('main-tab');
  });
});

describe('helpers', () => {
  it('masks to first 2 chars + bullets + @domain', () => {
    expect(maskEmail('adam@gmail.com')).toBe('ad••••@gmail.com');
    expect(maskEmail(undefined)).toBe('');
  });
  it('fresh only for otp/magiclink under 600 s', () => {
    expect(isFreshSignIn(makeSession('x', 599))).toBe(true);
    expect(isFreshSignIn(makeSession('x', 601))).toBe(false);
    expect(isFreshSignIn(makeSession('x', null))).toBe(false);
  });
});

describe('AccountSwapGate', () => {
  it('renders nothing when idle and defers the call out of the auth callback', async () => {
    invoke.mockResolvedValue({ data: { ok: true, joined: false }, error: null });
    const { container } = renderGate();
    expect(container.querySelector('[data-testid^="account-swap"]')).toBeNull();
    expect(authCb).not.toBeNull();
    vi.useFakeTimers();
    act(() => { authCb!('SIGNED_IN', makeSession('g1', 30)); });
    expect(invoke).not.toHaveBeenCalled(); // not inside the callback
    await act(async () => { vi.runAllTimers(); });
    vi.useRealTimers();
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    act(() => { authCb!('TOKEN_REFRESHED', makeSession('g2', 30)); });
    act(() => { authCb!('SIGNED_IN', null); });
  });

  it('403 shows screen 16; Try again goes to /auth?mode=signin and idles', async () => {
    invoke.mockResolvedValue(httpError(403, { error: 'proof_required' }));
    renderGate();
    await act(async () => { await settleAccountSwap(makeSession('g3', 30), signOut); });
    expect(screen.getByText('We couldn’t open your account')).toBeTruthy();
    expect(screen.getByText('You are not signed in, and nothing changed.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByTestId('where').textContent).toBe('/auth?mode=signin');
    expect(screen.queryByTestId('account-swap-failed')).toBeNull();
    expect(getSwapState().phase).toBe('idle');
  });

  it('500 shows screen 16; Back to the site goes to / and idles', async () => {
    invoke.mockResolvedValue(httpError(500, { error: 'swap_failed' }));
    renderGate();
    await act(async () => { await settleAccountSwap(makeSession('g4', 30), signOut); });
    fireEvent.click(screen.getByRole('button', { name: 'Back to the site' }));
    expect(screen.getByTestId('where').textContent).toBe('/');
    expect(getSwapState().phase).toBe('idle');
  });

  it('opening shows screen 15 with the masked email', async () => {
    invoke.mockResolvedValue({ data: { ok: true, joined: true, token_hash: 'th', type: 'email' }, error: null });
    let resolveVerify: (v: unknown) => void = () => {};
    verifyOtp.mockImplementation(() => new Promise((r) => { resolveVerify = r; }));
    renderGate();
    const p = settleAccountSwap(makeSession('g5', 30), signOut);
    await screen.findByTestId('account-swap-opening');
    expect(screen.getByText('Opening your account…')).toBeTruthy();
    expect(screen.getByText('You signed in with ad••••@gmail.com. It belongs to your account.')).toBeTruthy();
    await act(async () => { resolveVerify({ data: { user: { id: 'g5main' }, session: {} }, error: null }); await p; });
  });
});

describe('sessionAfterSwap (C1b)', () => {
  it('swapped: returns the main session read after the swap', async () => {
    const second = makeSession('s1', 30);
    invoke.mockResolvedValue({ data: { ok: true, joined: true, token_hash: 'th', type: 'email' }, error: null });
    const main = { access_token: 'x', user: { id: 's1main' } };
    verifyOtp.mockImplementation(async () => { store.session = main; return { data: { user: main.user, session: main }, error: null }; });
    const got = await sessionAfterSwap();
    expect(got).toBe(main);
    expect(got).not.toBe(second);
    expect(signOut).not.toHaveBeenCalled();
  });

  it('joined:false returns the same session', async () => {
    const s = makeSession('s2', 30);
    invoke.mockResolvedValue({ data: { ok: true, joined: false }, error: null });
    expect(await sessionAfterSwap()).toBe(s);
  });

  it('failed returns null and uses the registered signOut', async () => {
    makeSession('s3', 30);
    const registered = vi.fn(async () => 'out');
    registerSwapSignOut(registered);
    invoke.mockResolvedValue(httpError(403, { error: 'refused' }));
    expect(await sessionAfterSwap()).toBeNull();
    expect(registered).toHaveBeenCalledTimes(1);
    expect(authSignOut).not.toHaveBeenCalled();
    expect(getSwapState().phase).toBe('failed');
  });

  it('nothing registered after 5 s: returns null, asks nothing, never signs out directly', async () => {
    __resetAccountSwapForTests();
    vi.useFakeTimers();
    makeSession('s4', 30);
    invoke.mockResolvedValue(httpError(403, { error: 'refused' }));
    let got: unknown = 'pending';
    const p = sessionAfterSwap().then((v) => { got = v; });
    await vi.advanceTimersByTimeAsync(SIGN_OUT_WAIT_MS - 1);
    expect(got).toBe('pending');
    await vi.advanceTimersByTimeAsync(1);
    await p;
    expect(got).toBeNull();
    expect(invoke).not.toHaveBeenCalled();
    expect(authSignOut).not.toHaveBeenCalled();
  });

  it('a signOut registered while waiting is the one used', async () => {
    __resetAccountSwapForTests();
    makeSession('s4b', 30);
    invoke.mockResolvedValue(httpError(403, { error: 'refused' }));
    const late = vi.fn(async () => 'out');
    const p = sessionAfterSwap();
    await new Promise((r) => setTimeout(r, 10));
    registerSwapSignOut(late);
    expect(await p).toBeNull();
    expect(late).toHaveBeenCalledTimes(1);
    expect(authSignOut).not.toHaveBeenCalled();
  });

  it('(a) swap, sign out, sign in with the second email again: asks and swaps again', async () => {
    renderGate();
    const main = { access_token: 'x', user: { id: 'amain' } };
    invoke.mockResolvedValue({ data: { ok: true, joined: true, token_hash: 'th', type: 'email' }, error: null });
    verifyOtp.mockImplementation(async () => { store.session = main; return { data: { user: main.user, session: main }, error: null }; });
    makeSession('a2nd', 30);
    expect(await sessionAfterSwap()).toBe(main);
    act(() => { store.session = null; authCb?.('SIGNED_OUT', null); });
    makeSession('a2nd', 30);
    expect(await sessionAfterSwap()).toBe(main);
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(verifyOtp).toHaveBeenCalledTimes(2);
  });

  it('(a) without a sign-out in between, the second email is still asked again', async () => {
    const main = { access_token: 'x', user: { id: 'a3main' } };
    invoke.mockResolvedValue({ data: { ok: true, joined: true, token_hash: 'th', type: 'email' }, error: null });
    verifyOtp.mockImplementation(async () => { store.session = main; return { data: { user: main.user, session: main }, error: null }; });
    makeSession('a3nd', 30);
    expect(await sessionAfterSwap()).toBe(main);
    makeSession('a3nd', 30);
    expect(await sessionAfterSwap()).toBe(main);
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it('(b) B not joined, sign out, join, sign in with B: asks again and swaps', async () => {
    renderGate();
    invoke.mockResolvedValueOnce({ data: { ok: true, joined: false }, error: null });
    const b = makeSession('bnd', 30);
    expect(await sessionAfterSwap()).toBe(b);
    act(() => { store.session = null; authCb?.('SIGNED_OUT', null); });
    const main = { access_token: 'x', user: { id: 'bmain' } };
    invoke.mockResolvedValueOnce({ data: { ok: true, joined: true, token_hash: 'th', type: 'email' }, error: null });
    verifyOtp.mockImplementation(async () => { store.session = main; return { data: { user: main.user, session: main }, error: null }; });
    makeSession('bnd', 30);
    expect(await sessionAfterSwap()).toBe(main);
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it('no session returns null and asks nothing', async () => {
    expect(await sessionAfterSwap()).toBeNull();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('every ask carries the 10 s timeout; an aborted ask ends as no-answer', async () => {
    makeSession('s5', 30);
    invoke.mockImplementation(async () => { throw new DOMException('aborted', 'AbortError'); });
    expect(await sessionAfterSwap()).toBeNull(); // fresh sign-in + no answer twice = failed
    expect(ASK_LIMIT_MS).toBe(10_000);
    expect(invoke).toHaveBeenCalledTimes(2);
    for (const call of invoke.mock.calls) expect(call[1]).toMatchObject({ method: 'POST', timeout: 10_000 });
  });
});

describe('call sites (C1b)', () => {
  const fs = () => import('node:fs');
  it('switch OFF: neither call site imports the swap statically; the import sits inside the flag check', async () => {
    const { readFileSync } = await fs();
    for (const f of ['src/pages/AuthCallback.tsx', 'src/components/MagicLinkConfirmation.tsx']) {
      const src = readFileSync(f, 'utf8');
      expect(src).not.toMatch(/^import[^;]*accountSwap/m);
      expect(src).toMatch(/if \(flags\.severalEmails\) \{\s+(?:let after = null;\s+try \{\s+)?const \{ sessionAfterSwap \} = await import\(["']@\/lib\/accountSwap["']\);/);
    }
  });

  async function typeCode(onVerified: () => void) {
    render(<MagicLinkConfirmation email="adam.second@gmail.com" onResend={async () => 'sent'} onChangeEmail={() => {}} onVerified={onVerified} />);
    const input = await screen.findByLabelText('8-digit code') as HTMLInputElement;
    await act(async () => { fireEvent.input(input, { target: { value: '12345678' } }); });
  }

  it('code screen, switch OFF: onVerified runs, no swap call', async () => {
    verifyOtp.mockImplementation(async () => { makeSession('c1', 5); return { data: {}, error: null }; });
    const onVerified = vi.fn();
    await typeCode(onVerified);
    await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(1));
    expect(invoke).not.toHaveBeenCalled();
    expect(getSession).not.toHaveBeenCalled();
  });

  it('code screen, switch ON: waits for the swap, then onVerified', async () => {
    h.flagOn = true;
    verifyOtp.mockImplementation(async () => { makeSession('c2', 5); return { data: {}, error: null }; });
    let answer: (v: unknown) => void = () => {};
    invoke.mockImplementation(() => new Promise((r) => { answer = r; }));
    const onVerified = vi.fn();
    await typeCode(onVerified);
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    expect(onVerified).not.toHaveBeenCalled();
    await act(async () => { answer({ data: { ok: true, joined: false }, error: null }); });
    await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(1));
  });

  it('code screen, switch ON: a failed swap never calls onVerified and never shows the wrong-code path', async () => {
    h.flagOn = true;
    verifyOtp.mockImplementation(async () => { makeSession('c3', 5); return { data: {}, error: null }; });
    invoke.mockResolvedValue(httpError(403, { error: 'refused' }));
    const onVerified = vi.fn();
    await typeCode(onVerified);
    // The call sites load the module by dynamic import: read the instance they got.
    const live = await import('@/lib/accountSwap');
    await waitFor(() => expect(live.getSwapState().phase).toBe('failed'));
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(onVerified).not.toHaveBeenCalled();
    expect(screen.queryByText(/wrong|could not check/i)).toBeNull();
  });

  function mountCallback() {
    return render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/auth/callback?mode=signin']}>
          <Routes><Route path="/auth/callback" element={<AuthCallback />} /><Route path="*" element={<Where />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it('callback, switch OFF: claims run on the session as before, no swap call', async () => {
    makeSession('cb1', 5);
    mountCallback();
    await waitFor(() => expect(h.order).toEqual(['claimAtSignIn', 'claimOrganisers:cb1']));
    expect(invoke).not.toHaveBeenCalled();
  });

  it('callback, switch ON: claimAtSignIn runs only after the swap, on the main account', async () => {
    h.flagOn = true;
    makeSession('cb2', 5);
    invoke.mockImplementation(async () => { h.order.push('swap-ask'); return { data: { ok: true, joined: true, token_hash: 'th', type: 'email' }, error: null }; });
    let finish: () => void = () => {};
    const main = { access_token: 'x', user: { id: 'cb2main', user_metadata: {} } };
    verifyOtp.mockImplementation(() => new Promise((r) => { finish = () => { store.session = main; r({ data: { user: main.user, session: main }, error: null }); }; }));
    mountCallback();
    await waitFor(() => expect(verifyOtp).toHaveBeenCalledTimes(1));
    expect(h.order).toEqual(['swap-ask']);
    await act(async () => { finish(); });
    await waitFor(() => expect(h.order).toEqual(['swap-ask', 'claimAtSignIn', 'claimOrganisers:cb2main']));
  });

  it('callback, switch ON: a failed swap stops before any claim', async () => {
    h.flagOn = true;
    makeSession('cb3', 5);
    invoke.mockResolvedValue(httpError(403, { error: 'refused' }));
    mountCallback();
    // The call sites load the module by dynamic import: read the instance they got.
    const live = await import('@/lib/accountSwap');
    await waitFor(() => expect(live.getSwapState().phase).toBe('failed'));
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(h.order).toEqual([]);
    // Not the skeleton for ever: the page's own failure path (screen 16 sits on top).
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/auth?mode=signin&callbackError=manual'));
  });

  it('callback, switch ON: no session after the swap leaves the skeleton for /auth', async () => {
    h.flagOn = true;
    makeSession('cb5', 5);
    invoke.mockImplementation(async () => { store.session = null; return { data: { ok: true, joined: false }, error: null }; });
    mountCallback();
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/auth?mode=signin&callbackError=manual'));
    expect(h.order).toEqual([]);
  });

  it('callback, switch ON: a failed import of the swap module leaves the skeleton for /auth', async () => {
    h.flagOn = true;
    makeSession('cb6', 5);
    vi.doMock('@/lib/accountSwap', () => { throw new Error('chunk load failed'); });
    try {
      mountCallback();
      await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/auth?mode=signin&callbackError=manual'));
      expect(h.order).toEqual([]);
      expect(invoke).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock('@/lib/accountSwap');
    }
  });
});
