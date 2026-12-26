// @vitest-environment jsdom
/** /claim/:token with the cream box on (flag signinDoors): both looks of the page, the real EmailCodeProof, fakes only at the network. */
import { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    user: null as null | { id: string; email: string }, listeners,
    signIn(u: null | { id: string; email: string }) { this.user = u; listeners.forEach((l) => l()); },
    flags: {} as Record<string, boolean>, redeem: vi.fn(), otp: vi.fn(), verify: vi.fn(), terms: vi.fn(),
  };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), functions: { invoke: vi.fn() }, auth: { signInWithOtp: h.otp, verifyOtp: h.verify }, from: vi.fn() } }));
vi.mock('@/lib/featureFlags', () => ({ flags: h.flags }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: useSyncExternalStore((l) => { h.listeners.add(l); return () => h.listeners.delete(l); }, () => h.user), session: null, authStatus: 'ready' }) }));
vi.mock('@/hooks/useNoindexMeta', () => ({ useNoindexMeta: () => undefined }));
vi.mock('@/lib/termsConsent', async (orig) => ({ ...(await orig<typeof import('@/lib/termsConsent')>()), acceptTerms: h.terms }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/pages/NotFound', () => ({ default: () => <div data-testid="not-found" /> }));
vi.mock('../AboutYouScreen', () => ({ default: () => <div data-testid="about" /> }));
vi.mock('../claimLinkApi', () => ({ redeemClaimLink: h.redeem }));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({ ORGANISER_HOME_KEY: ['organiser-home'], fetchOrganiserHome: async () => ({ organisers: [] }) }));

import ClaimLinkPage from '../ClaimLinkPage';
import ClaimDoor from '../../doors/ClaimDoor';

const TOKEN = 'a'.repeat(64);
const ANA = { id: 'u1', email: 'ana@example.com' };
const LOOKS = [['today', <ClaimLinkPage key="t" />], ['front door', <ClaimDoor key="d" token={TOKEN} />]] as const;
function Where() { return <p data-testid="where">{useLocation().pathname}</p>; }
const open = (page: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[`/claim/${TOKEN}`]}><Where /><Routes><Route path="/claim/:token" element={page} /><Route path="*" element={null} /></Routes></MemoryRouter></QueryClientProvider>);
const field = () => screen.findByLabelText<HTMLInputElement>('Your email', undefined, { timeout: 4000 });
const send = () => screen.getByRole('button', { name: 'Email me a code' });
const digit = () => screen.findByLabelText<HTMLInputElement>('Digit 1');
const toCode = async () => { fireEvent.change(await field(), { target: { value: 'ana@example.com' } }); fireEvent.click(send()); return digit(); };
const fill = (el: HTMLElement, code = '12345678') => fireEvent.change(el, { target: { value: code } });

beforeEach(() => {
  sessionStorage.clear(); localStorage.clear(); h.user = null;
  for (const k of Object.keys(h.flags)) delete h.flags[k];
  h.flags.signinDoors = true;
  for (const f of [h.redeem, h.otp, h.verify, h.terms]) f.mockReset();
  h.redeem.mockResolvedValue({ kind: 'success', organiserId: 'o1', aboutYouNeeded: true });
  h.otp.mockResolvedValue({ error: null });
  h.verify.mockImplementation(async () => { act(() => h.signIn(ANA)); return { error: null }; });
});
afterEach(cleanup);

describe.each(LOOKS)('claim link, %s look', (look, page) => {
  it('one tap sends one code, the 8th digit checks it once, the page is claimed once, and nothing leaves the page', async () => {
    open(page);
    fireEvent.change(await field(), { target: { value: 'ana@example.com' } });
    const button = send(); fireEvent.click(button); fireEvent.click(button);
    const first = await digit();
    expect(screen.getAllByLabelText(/^Digit /)).toHaveLength(8);
    expect(first.getAttribute('autocomplete')).toBe('one-time-code');
    expect(h.otp).toHaveBeenCalledTimes(1);
    expect(h.otp.mock.calls[0][0]).toMatchObject({ email: 'ana@example.com', options: { shouldCreateUser: true } });
    fill(first); fill(first);
    await waitFor(() => expect(h.redeem).toHaveBeenCalledTimes(1));
    expect(h.verify.mock.calls).toEqual([[{ email: 'ana@example.com', token: '12345678', type: 'email' }]]);
    expect(h.terms).toHaveBeenCalledTimes(look === 'today' ? 0 : 1);
    expect(screen.getByTestId('where').textContent).toBe(`/claim/${TOKEN}`);
  });
  it('a bad email sends nothing and says so; Enter sends', async () => {
    open(page);
    fireEvent.click(await screen.findByRole('button', { name: 'Email me a code' }));
    expect(screen.getByRole('alert').textContent).toBe('Enter a valid email, like name@example.com.');
    expect(h.otp).not.toHaveBeenCalled();
    fireEvent.change(await field(), { target: { value: 'ana@example.com' } });
    fireEvent.submit((await field()).closest('form')!);
    await digit(); expect(h.otp).toHaveBeenCalledTimes(1);
  });
  it('a failed send keeps the email, can be sent again, and "Use a different email" goes back with it typed', async () => {
    h.otp.mockResolvedValueOnce({ error: { message: 'Failed to fetch', name: 'AuthRetryableFetchError', status: 0 } });
    open(page);
    fireEvent.change(await field(), { target: { value: 'ana@example.com' } }); fireEvent.click(send());
    expect((await screen.findByRole('alert')).textContent).toBe('We could not send the code. Please try again in a moment.');
    expect([(await field()).value, (await field()).readOnly]).toEqual(['ana@example.com', true]);
    fireEvent.click(screen.getByRole('button', { name: 'Use a different email' }));
    expect([(await field()).value, (await field()).readOnly]).toEqual(['ana@example.com', false]);
    fireEvent.click(send()); await digit(); expect(h.otp).toHaveBeenCalledTimes(2);
  });
  it('a wrong or expired code empties the boxes; no signal keeps the code and offers Try again', async () => {
    open(page); const first = await toCode();
    h.verify.mockResolvedValueOnce({ error: { message: 'Token has expired or is invalid', status: 403 } });
    fill(first);
    expect((await screen.findByRole('alert')).textContent).toBe('That code is not right. Check the latest email.');
    expect((await digit()).value).toBe('');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    h.verify.mockResolvedValueOnce({ error: { message: 'Failed to fetch', name: 'AuthRetryableFetchError', status: 0 } });
    fill(await digit());
    const again = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByRole('alert').textContent).toBe('We could not check that code. Please try again.');
    expect((await digit()).value).toBe('1');
    expect(h.redeem).not.toHaveBeenCalled();
    fireEvent.click(again); await waitFor(() => expect(h.redeem).toHaveBeenCalledTimes(1));
  });
  it('a code refused an hour after it was sent has run out', async () => {
    open(page); const first = await toCode(); h.verify.mockResolvedValueOnce({ error: { message: 'Token has expired or is invalid', status: 403 } });
    const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61 * 60_000);
    try { fill(first); expect((await screen.findByRole('alert')).textContent).toBe('This code has run out. Codes last a few minutes.'); } finally { later.mockRestore(); }
  });
  it('while a code is being checked there is no way to another email', async () => {
    let answer: (v: unknown) => void = () => undefined;
    h.verify.mockImplementationOnce(() => new Promise((r) => { answer = r; }));
    open(page); fill(await toCode());
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Use a different email' })).toBeNull());
    answer({ error: { message: 'Token has expired or is invalid', status: 403 } });
    expect(await screen.findByRole('button', { name: 'Use a different email' })).toBeTruthy();
  });
  it('resend waits out the cooldown', async () => {
    open(page); await toCode();
    const resend = screen.getByRole('button', { name: /^Send again in (60|59)s$/ }) as HTMLButtonElement;
    expect(resend.disabled).toBe(true); fireEvent.click(resend);
    expect(h.otp).toHaveBeenCalledTimes(1);
  });
  it('switch off: no cream box', async () => {
    h.flags.signinDoors = false; open(page); await field();
    expect(screen.queryByTestId('signin-panel')).toBeNull();
  });
});

it('reload mid-code: the front door look opens the boxes with nothing sent again; today\'s look starts at the email', async () => {
  const kept = () => sessionStorage.setItem('bc.claim-door.v1', JSON.stringify({ email: 'ana@example.com', sentTo: 'ana@example.com' }));
  kept(); open(LOOKS[1][1]); await digit(); cleanup();
  open(LOOKS[0][1]); await field();
  expect(h.otp).not.toHaveBeenCalled();
});
it('signed in with an unproven email: the address is fixed, nothing is sent by itself, and no link offers another email', async () => {
  h.user = ANA; h.redeem.mockResolvedValue({ kind: 'refused', reason: 'email_unproven' });
  open(LOOKS[0][1]);
  fireEvent.click(await screen.findByTestId('claim-try-again'));
  expect((await field()).readOnly).toBe(true);
  expect(screen.getByText(/^To prove ana@example.com is yours/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Use a different email' })).toBeNull();
  expect(h.otp).not.toHaveBeenCalled();
  fireEvent.click(send()); await digit();
  expect(h.otp.mock.calls[0][0].options.shouldCreateUser).toBe(false);
});
it('storage blocked: the email and the code still work', async () => {
  const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  try { open(LOOKS[1][1]); fill(await toCode()); await waitFor(() => expect(h.redeem).toHaveBeenCalledTimes(1)); } finally { blocked.mockRestore(); }
});
it('signed in from another tab or by the emailed link while the box is open: today\'s look claims once', async () => {
  open(LOOKS[0][1]); await field(); act(() => h.signIn(ANA));
  await waitFor(() => expect(h.redeem).toHaveBeenCalledTimes(1)); expect(h.verify).not.toHaveBeenCalled();
});
