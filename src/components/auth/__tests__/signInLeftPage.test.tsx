// @vitest-environment jsdom
/** hunt_w3_b48_fixed: Back while the code is being accepted. Nobody is pulled off the page they went to; a page that takes
 *  its own sign-in box down when the sign-in works still gets the move. */
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';

const h = vi.hoisted(() => ({ accept: vi.fn(), finish: vi.fn(), user: { id: 'u1', email_confirmed_at: '2025-01-01T00:00:00Z', last_sign_in_at: '2026-12-24T00:00:00Z' } }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { signInWithOtp: async () => ({ error: null }), verifyOtp: async () => ({ data: { user: h.user }, error: null }) } },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/lib/finishSignIn', () => ({ finishInPageSignIn: h.finish }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<object>()), acceptTerms: h.accept }));
vi.mock('@/lib/featureFlags', () => ({ flags: { severalEmails: false, signinHint: true, signinPopup: true } }));

import SignInDoor from '@/components/auth/SignInDoor';
import SignInPopup from '@/components/auth/SignInPopup';

let accepted: (ok: boolean) => void;
const noop = () => {};
function Page({ box }: { box: 'door' | 'popup' }) {
  const navigate = useNavigate();
  const [shown, setShown] = useState(true);
  if (!shown) return <p>signing in</p>;
  const door = box === 'door'
    ? <SignInDoor place="inline" title="Sign in" returnTo="/box" surface="auth_page" />
    : <SignInPopup door="going" returnTo="/box" onClose={noop} onSignedInElsewhere={noop} onSignedIn={(href) => navigate(href, { replace: true })} />;
  return <>{door}<button type="button" onClick={() => setShown(false)}>take the box down</button></>;
}
const here = () => window.location.pathname + window.location.search;
const start = async (box: 'door' | 'popup') => {
  window.history.replaceState(null, '', '/before');
  window.history.pushState(null, '', '/box');
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BrowserRouter><Routes><Route path="/box" element={<Page box={box} />} /><Route path="*" element={<p>elsewhere</p>} /></Routes></BrowserRouter>
    </QueryClientProvider>,
  );
  const field = screen.getByLabelText('Your email');
  fireEvent.change(field, { target: { value: 'ada@example.com' } });
  fireEvent.submit(field.closest('form')!);
  await screen.findByText('Check your email');
  fireEvent.change(screen.getAllByLabelText(/^Digit /)[0], { target: { value: '12345678' } });
  await waitFor(() => expect(h.accept).toHaveBeenCalledTimes(1));
};

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear(); sessionStorage.clear();
  h.accept.mockImplementation(() => new Promise((r) => { accepted = r; }));
});
afterEach(cleanup);

describe.each(['door', 'popup'] as const)('hunt_w3_b48_fixed: %s', (box) => {
  it('Back during the consent save: stays there, claims run in the background, no mark for a later sign-up', async () => {
    await start(box);
    act(() => window.history.back());
    await screen.findByText('elsewhere');
    await act(async () => accepted(true));
    await waitFor(() => expect(h.finish).toHaveBeenCalledTimes(1));
    expect(here()).toBe('/before');
    expect(sessionStorage.getItem('terms_recorded_this_signup')).toBeNull();
  });

  it('the page takes the box down because the sign-in worked: still goes to the callback', async () => {
    await start(box);
    fireEvent.click(screen.getByText('take the box down'));
    await act(async () => accepted(true));
    await waitFor(() => expect(here()).toMatch(/^\/auth\/callback\?/));
    expect(h.finish).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('terms_recorded_this_signup')).toBe('1');
  });
});
