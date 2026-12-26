// @vitest-environment jsdom
/** hunt_w3_b42_fixed: a used or run-out emailed link answers at once, and a sign-up stays a sign-up with its roles. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';

const m = vi.hoisted(() => ({ getSession: vi.fn(), signInWithOtp: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: m.rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
    auth: { getSession: m.getSession, signInWithOtp: m.signInWithOtp, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const o = await orig<typeof import('@/lib/featureFlags')>();
  return { ...o, flags: { ...o.flags, signinDoors: true, dancerSignupPoster: true, severalEmails: false } };
});

import AuthCallback from '../AuthCallback';
import Auth from '../Auth';
import { readAuthLinkError } from '@/lib/authCallbackError';
import { PENDING_ROLE_INTENT_KEY } from '@/lib/auth-otp-routing';

const USED = 'error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired';
function Where() { const l = useLocation(); return <div data-testid="where">{l.pathname + l.search}</div>; }
const open = (entry: string, auth: ReactNode = <Where />) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/auth" element={auth} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear(); sessionStorage.clear();
  m.getSession.mockResolvedValue({ data: { session: null } });
  m.signInWithOtp.mockResolvedValue({ error: null });
  m.rpc.mockResolvedValue({ data: null, error: null });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('hunt_w3_b42_fixed', () => {
  it.each([
    [{ hash: `#${USED}`, search: '' }, 'expired'],
    [{ hash: '', search: `?mode=signup&${USED}` }, 'expired'],
    [{ hash: '#error=access_denied', search: '' }, 'expired'],
    [{ hash: '#error=server_error&error_code=unexpected_failure', search: '' }, 'invalid'],
    [{ hash: '#access_token=x', search: '?mode=signin' }, null],
    [{ hash: '', search: '' }, null],
  ])('reads %j as %s', (at, want) => expect(readAuthLinkError(at)).toBe(want));

  it.each([
    [`?mode=signup#${USED}`, 0, '/auth?mode=signup&callbackError=expired'],
    [`?mode=signin#${USED}`, 0, '/auth?mode=signin&callbackError=expired'],
    [`?${USED}`, 0, '/auth?mode=signin&callbackError=expired'],
    [`?mode=signup&returnTo=%2Fparties#${USED}`, 0, '/auth?mode=signup&callbackError=expired&returnTo=%2Fparties'],
    ['?mode=signup', 9000, '/auth?mode=signup&callbackError=manual'],
  ])('%s, no session: leaves after %i ms to %s, roles kept', async (address, delay, to) => {
    vi.useFakeTimers();
    localStorage.setItem(PENDING_ROLE_INTENT_KEY, '["organiser"]');
    open(`/auth/callback${address}`);
    if (delay) {
      await act(() => vi.advanceTimersByTimeAsync(delay - 100));
      expect(screen.queryByTestId('where')).toBeNull();
    }
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(screen.getByTestId('where').textContent).toBe(to);
    expect(localStorage.getItem(PENDING_ROLE_INTENT_KEY)).toBe('["organiser"]');
  });

  it('a used link opened while signed in still signs the person in', async () => {
    m.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1', user_metadata: {} } } } });
    open(`/auth/callback?mode=signin&returnTo=%2Fparties#${USED}`);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/parties'));
  });

  it.each(['signup', 'signin'])('the next send from that page (%s) keeps the stored organiser choice and says what happened', async (mode) => {
    localStorage.setItem('pending_profile_role', 'organiser');
    localStorage.setItem(PENDING_ROLE_INTENT_KEY, '["organiser"]');
    open(`/auth/callback?mode=${mode}#${USED}`, <Auth />);
    const box = await screen.findByRole('textbox');
    expect(document.body.textContent).toContain('That sign-in link has run out');
    fireEvent.change(box, { target: { value: 'ada@example.com' } });
    fireEvent.submit(box.closest('form')!);
    await waitFor(() => expect(m.signInWithOtp).toHaveBeenCalledTimes(1));
    expect(m.signInWithOtp.mock.calls[0][0].options.emailRedirectTo).toContain(`mode=${mode}`);
    expect(localStorage.getItem('pending_profile_role')).toBe('organiser');
    expect(localStorage.getItem(PENDING_ROLE_INTENT_KEY)).toBe('["organiser"]');
  });

  it('a plain sign-in still drops roles left by an older sign-up', async () => {
    localStorage.setItem(PENDING_ROLE_INTENT_KEY, '["organiser"]');
    open('/auth?mode=signin', <Auth />);
    const box = await screen.findByRole('textbox');
    fireEvent.change(box, { target: { value: 'ada@example.com' } });
    fireEvent.submit(box.closest('form')!);
    await waitFor(() => expect(m.signInWithOtp).toHaveBeenCalledTimes(1));
    expect(localStorage.getItem(PENDING_ROLE_INTENT_KEY)).toBeNull();
  });
});
