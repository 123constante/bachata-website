// @vitest-environment jsdom
// Several emails C1a: sign-in swap — one test per "what can go wrong" in the brief.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

const invoke = vi.fn();
const verifyOtp = vi.fn();
const signOut = vi.fn();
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
      onAuthStateChange: (cb: (event: string, session: unknown) => void) => onAuthStateChange(cb),
    },
  },
}));

import { settleAccountSwap, getSwapState, maskEmail, isFreshSignIn, __resetAccountSwapForTests } from '@/lib/accountSwap';
import { AccountSwapGate } from '@/components/AccountSwapGate';

const b64url = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function makeSession(id: string, amrAgeS: number | null, email = 'adam.second@gmail.com') {
  const now = Math.floor(Date.now() / 1000);
  const amr = amrAgeS === null ? [{ method: 'password', timestamp: now - 5 }] : [{ method: 'otp', timestamp: now - amrAgeS }];
  return { access_token: `h.${b64url({ sub: id, amr })}.s`, user: { id, email } } as never;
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

beforeEach(() => {
  __resetAccountSwapForTests();
  invoke.mockReset(); verifyOtp.mockReset(); signOut.mockReset(); onAuthStateChange.mockClear();
  signOut.mockResolvedValue('signed-out');
  authCb = null;
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('switch', () => {
  it('switch off makes no call: App mounts the gate only behind flags.severalEmails', async () => {
    const fs = await import('node:fs');
    const app = fs.readFileSync('src/App.tsx', 'utf8');
    expect(app).toMatch(/\{flags\.severalEmails && <AccountSwapGate \/>\}/);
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
    expect(invoke).toHaveBeenCalledWith('account-signin-swap', { method: 'POST' });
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
    ['403 proof_required', () => httpError(403, { error: 'proof_required' })],
    ['403 main_unavailable', () => httpError(403, { error: 'main_unavailable' })],
    ['401', () => httpError(401, { error: 'unauthorized' })],
    ['500 swap_failed', () => httpError(500, { error: 'swap_failed' })],
  ])('%s signs out locally and fails', async (_n, answer) => {
    invoke.mockResolvedValue(answer());
    expect(await settleAccountSwap(makeSession('u4', 9999), signOut)).toBe('failed');
    expect(signOut).toHaveBeenCalled();
    expect(getSwapState().phase).toBe('failed');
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
    verifyOtp.mockImplementation(() => new Promise(() => {}));
    renderGate();
    void settleAccountSwap(makeSession('g5', 30), signOut);
    await screen.findByTestId('account-swap-opening');
    expect(screen.getByText('Opening your account…')).toBeTruthy();
    expect(screen.getByText('You signed in with ad••••@gmail.com. It belongs to your account.')).toBeTruthy();
  });
});
