// @vitest-environment jsdom
/** /add-events with the cream box on (flag signinDoors): the real page and EmailCodeProof, fakes only at the network. */
import { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const h = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    user: null as null | { id: string; email: string }, listeners,
    signIn(u: null | { id: string; email: string }) { this.user = u; listeners.forEach((l) => l()); },
    doors: true, rpc: vi.fn(), otp: vi.fn(), verify: vi.fn(), terms: vi.fn(),
  };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc, functions: { invoke: vi.fn() }, auth: { signInWithOtp: h.otp, verifyOtp: h.verify }, from: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: useSyncExternalStore((l) => { h.listeners.add(l); return () => h.listeners.delete(l); }, () => h.user), session: null, authStatus: 'ready' }) }));
vi.mock('@/lib/featureFlags', async (orig) => { const m = await orig<typeof import('@/lib/featureFlags')>(); return { ...m, flags: { ...m.flags, organiserDoor: true, severalEmails: false, get signinDoors() { return h.doors; } } }; });
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<typeof import('@/lib/termsConsent')>()), acceptTerms: h.terms }));
vi.mock('../../shared/publicVenues', async (orig) => ({ ...(await orig<typeof import('../../shared/publicVenues')>()), useVenueOptions: () => ({ data: [] }) }));

import DoorPage from '../DoorPage';

const ANA = { id: 'u1', email: 'ana@example.com' };
const open = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/add-events']}><Routes><Route path="/add-events" element={<DoorPage />} /><Route path="*" element={<p data-testid="left" />} /></Routes></MemoryRouter></QueryClientProvider>);
const button = (name: string) => screen.findByRole('button', { name }, { timeout: 4000 });
const field = () => screen.findByLabelText<HTMLInputElement>('Your email', undefined, { timeout: 4000 });
const digit = () => screen.findByLabelText<HTMLInputElement>('Digit 1');
const toEmail = async () => { open(); fireEvent.click(await button('Add your events')); return field(); };
const toCode = async () => { fireEvent.change(await toEmail(), { target: { value: 'ana@example.com' } }); fireEvent.click(await button('Email me a code')); return digit(); };
const NO_SIGNAL = { error: { message: 'Failed to fetch', name: 'AuthRetryableFetchError', status: 0 } };

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); h.user = null; h.doors = true;
  for (const f of [h.rpc, h.otp, h.verify, h.terms]) f.mockReset();
  h.rpc.mockImplementation(async (fn: string) => ({ data: fn === 'claim_my_organisers_v1' ? { status: 'ok', claimed: [] } : { today: '', organisers: [] }, error: null, status: 200 }));
  h.otp.mockResolvedValue({ error: null });
  h.verify.mockImplementation(async () => { act(() => h.signIn(ANA)); return { error: null }; });
});
afterEach(cleanup);

it('its own words, one code across a reload, one check, terms once, and on to the name step', async () => {
  await toEmail();
  expect(screen.getByRole('heading', { name: 'What\u2019s your email?' })).toBeTruthy();
  expect(screen.getByText('We send you a code. No password.')).toBeTruthy();
  fireEvent.click(await button('Email me a code'));
  expect(screen.getByRole('alert').textContent).toBe('Enter a valid email, like name@example.com.');
  fireEvent.change(await field(), { target: { value: 'ana@example.com' } });
  const send = await button('Email me a code'); fireEvent.click(send); fireEvent.click(send);
  await digit(); expect(h.otp).toHaveBeenCalledTimes(1);
  expect(h.otp.mock.calls[0][0].options.shouldCreateUser).toBe(true);
  expect(screen.getAllByRole('heading').map((x) => x.textContent)).toEqual(['Check your email']);
  const terms = screen.getByText(/^Entering the code confirms you agree to our/);
  // The colour of the terms line inside SignInPanel (pale grey on the white page was hard to read); the size is ConsentLine's own.
  expect([terms.parentElement!.className, terms.className.includes('text-[13px]')]).toEqual(['[&>p]:text-[#6b675f]', true]);
  cleanup(); open();
  const first = await digit(); expect(screen.getAllByLabelText(/^Digit /)).toHaveLength(8);
  fireEvent.change(first, { target: { value: '12345678' } }); fireEvent.change(first, { target: { value: '12345678' } });
  await screen.findByRole('heading', { name: 'Name your page' });
  expect([h.otp.mock.calls.length, h.verify.mock.calls.length, h.terms.mock.calls.length]).toEqual([1, 1, 1]);
  expect(screen.queryByTestId('left')).toBeNull();
});
it('no signal keeps the code to try again; a wrong one empties the boxes; another email goes back with it typed', async () => {
  const first = await toCode();
  h.verify.mockResolvedValueOnce(NO_SIGNAL); fireEvent.change(first, { target: { value: '12345678' } });
  const again = await button('Try again'); expect((await digit()).value).toBe('1');
  h.verify.mockResolvedValueOnce({ error: { message: 'Token has expired or is invalid', status: 403 } }); fireEvent.click(again);
  await screen.findByText('That code is not right. Check the latest email.'); expect((await digit()).value).toBe('');
  fireEvent.click(await button('Use a different email')); expect((await field()).value).toBe('ana@example.com');
});
it('a send that failed says so, keeps the email and can be tapped again', async () => {
  h.otp.mockResolvedValueOnce(NO_SIGNAL);
  fireEvent.change(await toEmail(), { target: { value: 'ana@example.com' } }); fireEvent.click(await button('Email me a code'));
  await screen.findByText('We could not send the code. Please try again in a moment.');
  expect((await field()).value).toBe('ana@example.com');
  fireEvent.click(await button('Email me a code')); await digit(); expect(h.otp).toHaveBeenCalledTimes(2);
});
it('signed in elsewhere while the boxes are open: moves on, nothing checked', async () => {
  await toCode(); act(() => h.signIn(ANA));
  await waitFor(() => expect(screen.queryByTestId('signin-panel')).toBeNull()); expect(h.verify).not.toHaveBeenCalled();
});
it('switch off: today\'s field, no cream box', async () => {
  h.doors = false; await toEmail(); expect(screen.queryByTestId('signin-panel')).toBeNull();
  fireEvent.change(await field(), { target: { value: 'ana@example.com' } }); fireEvent.click(await button('Email me a code'));
  expect((await screen.findByText(/^Entering the code confirms you agree to our/)).parentElement!.className).not.toContain('6b675f');
});
