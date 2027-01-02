// @vitest-environment jsdom
/** /start-organiser with the cream box on (flag signinDoors): the real EmailCodeProof, fakes only at the network. */
import { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    user: null as null | { id: string; email: string }, listeners,
    signIn(u: null | { id: string; email: string }) { this.user = u; listeners.forEach((l) => l()); },
    flags: { signinDoors: true } as Record<string, boolean>, otp: vi.fn(), verify: vi.fn(), terms: vi.fn(),
  };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), auth: { signInWithOtp: h.otp, verifyOtp: h.verify }, from: vi.fn() } }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: useSyncExternalStore((l) => { h.listeners.add(l); return () => h.listeners.delete(l); }, () => h.user), authStatus: 'ready' }) }));
// An existing account: the server does not ask it to finish first (must_finish has its own tests).
vi.mock('@/modules/setup-profile/useMoreQuestions', async (original) => ({ ...(await original<object>()), useMustFinish: () => ({ mustFinish: false, left: false, waiting: false }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({ useProfileCompletion: () => ({ status: h.user ? 'complete' : 'signed_out', missing: [], profileId: null, refetch: vi.fn() }) }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<typeof import('@/lib/termsConsent')>()), acceptTerms: h.terms }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/breadcrumbs', () => ({ buildBreadcrumbs: () => [] }));
vi.mock('../selfSignupApi', () => ({ fetchFlagOn: async () => true, fetchNameMatches: async () => [], onboardOrganiser: vi.fn() }));
vi.mock('@/modules/organiser/claim-link/AboutYouScreen', () => ({ default: () => null }));
vi.mock('@/modules/organiser/home/onboarding/citySearch', () => ({ searchCities: async () => [] }));
vi.mock('@/pages/NotFound', () => ({ default: () => <div>not found</div> }));

import SelfSignupPage from '../SelfSignupPage';

const ANA = { id: 'u1', email: 'ana@example.com' };
const open = () => render(<MemoryRouter initialEntries={['/start-organiser']}><SelfSignupPage /></MemoryRouter>);
const field = () => screen.findByLabelText<HTMLInputElement>('Your email', undefined, { timeout: 4000 });
const digit = () => screen.findByLabelText<HTMLInputElement>('Digit 1');
const toCode = async () => { fireEvent.change(await field(), { target: { value: 'ana@example.com' } }); fireEvent.click(screen.getByRole('button', { name: 'Email me a code' })); return digit(); };
const NO_SIGNAL = { error: { message: 'Failed to fetch', name: 'AuthRetryableFetchError', status: 0 } };

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); h.user = null; h.flags.signinDoors = true;
  for (const f of [h.otp, h.verify, h.terms]) f.mockReset();
  h.otp.mockResolvedValue({ error: null });
  h.verify.mockImplementation(async () => { act(() => h.signIn(ANA)); return { error: null }; });
});
afterEach(cleanup);

it('its own terms line and words, one code, one check, terms recorded once, and on to the page name', async () => {
  open();
  expect((await screen.findByRole('heading', { name: 'What\u2019s your email?' }))).toBeTruthy();
  expect(screen.getByTestId('auth-consent').textContent).toBe('By continuing you accept our Terms and Privacy.');
  const first = await toCode();
  expect(screen.getAllByLabelText(/^Digit /)).toHaveLength(8);
  expect(h.terms).not.toHaveBeenCalled();
  fireEvent.change(first, { target: { value: '12345678' } }); fireEvent.change(first, { target: { value: '12345678' } });
  await waitFor(() => expect(screen.queryByTestId('signin-panel')).toBeNull());
  expect([h.otp.mock.calls.length, h.verify.mock.calls.length, h.terms.mock.calls.length]).toEqual([1, 1, 1]);
  expect(h.otp.mock.calls[0][0].options.shouldCreateUser).toBe(true);
});
it('a bad email sends nothing; the emailed link, or another tab, moves on by itself', async () => {
  open(); await field();
  fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
  expect(screen.getByRole('alert').textContent).toBe('Enter a valid email, like name@example.com.');
  await toCode(); act(() => h.signIn(ANA));
  await waitFor(() => expect(screen.queryByTestId('signin-panel')).toBeNull());
  expect([h.otp.mock.calls.length, h.verify.mock.calls.length, h.terms.mock.calls.length]).toEqual([1, 0, 1]);
});
it('no signal: the email, then the code, are kept and can be tried again; another email goes back', async () => {
  h.otp.mockResolvedValueOnce(NO_SIGNAL); open();
  fireEvent.change(await field(), { target: { value: 'ana@example.com' } }); fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
  await screen.findByText('We could not send the code. Please try again in a moment.');
  expect((await field()).value).toBe('ana@example.com');
  fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
  h.verify.mockResolvedValueOnce(NO_SIGNAL);
  fireEvent.change(await digit(), { target: { value: '12345678' } });
  await screen.findByRole('button', { name: 'Try again' });
  expect((await digit()).value).toBe('1');
  fireEvent.click(screen.getByRole('button', { name: 'Use a different email' }));
  expect((await field()).value).toBe('ana@example.com');
});
it('a wrong code: the cream box\u2019s words, and empty boxes', async () => {
  h.verify.mockResolvedValueOnce({ error: { message: 'Token has expired or is invalid', status: 403 } }); open();
  fireEvent.change(await toCode(), { target: { value: '12345678' } });
  expect((await screen.findByRole('alert')).textContent).toBe('That code is not right. Check the latest email.');
  expect((await digit()).value).toBe(''); expect(h.terms).not.toHaveBeenCalled();
});
it('switch off: today\'s field and button', async () => {
  h.flags.signinDoors = false; open();
  expect(await screen.findByTestId('signup-email')).toBeTruthy(); expect(screen.queryByTestId('signin-panel')).toBeNull();
});
