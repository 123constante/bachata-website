// @vitest-environment jsdom
/**
 * Claim anyone W2 fix 1: /auth mounted with VITE_ENABLE_CLAIM_ANYONE on, from a claim link.
 * 1. A role stored on the phone does not skip "What do you do?", and Send never stores roles before the peek answers.
 * 2. An untick survives a remount and a reload: the peek never re-adds it.
 * 3. A tick during the load keeps the profile's roles: claim roles + ticked - unticked.
 * Switch off: exactly as before (no peek; a stored role skips the step).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({ on: true }));
const peekClaimLink = vi.hoisted(() => vi.fn());
const signInWithOtp = vi.hoisted(() => vi.fn());
vi.mock('@/modules/teacher-claim/claimAnyoneFlag', () => ({ get CLAIM_ANYONE_ENABLED() { return h.on; } }));
vi.mock('@/modules/teacher-claim/claimSignupFlag', () => ({ TEACHER_CLAIM_SIGNUP_ENABLED: false }));
vi.mock('@/modules/teacher-claim/claimAnyoneApi', () => ({ peekClaimLink }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: vi.fn().mockResolvedValue({ data: null, error: null }), auth: { signInWithOtp } },
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/ui/city-picker', () => ({
  CityPicker: ({ onChange }: { onChange: (id: string, city: { name: string }) => void }) => (
    <button type="button" onClick={() => onChange('city-1', { name: 'Madrid' })}>Pick city</button>
  ),
}));

import Auth from '../Auth';
import { PENDING_ROLE_INTENT_KEY } from '@/lib/auth-otp-routing';
import { teacherLinkReturnTo } from '@/modules/teacher-claim/teacherAdminClaimApi';
import { installJsdomPolyfills } from '../../../tests/client/jsdomPolyfills';

type Peek = { status: string; roles: string[] };
let answer: (p: Peek) => void = () => {};
const holdPeek = () =>
  peekClaimLink.mockImplementation(() => new Promise<Peek>((resolve) => { answer = resolve; }));

beforeEach(() => {
  installJsdomPolyfills();
  document.elementFromPoint = () => null;
  localStorage.clear();
  sessionStorage.clear();
  h.on = true;
  peekClaimLink.mockReset();
  holdPeek();
  signInWithOtp.mockReset().mockResolvedValue({ data: {}, error: null });
});
afterEach(cleanup);

const CLAIM = `/auth?mode=signup&returnTo=${encodeURIComponent(teacherLinkReturnTo('tok123'))}`;
// A sign-up started earlier on this phone: role, details and e-mail all stored.
const storeEarlierSignup = () =>
  localStorage.setItem('auth_form_state_v1', JSON.stringify({
    email: 'sam@example.com', firstName: 'Sam', cityId: 'city-1', cityName: 'Madrid', otpCode: '', role: 'dancer', danceRole: 'Leader',
  }));
const mount = (entry = CLAIM) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes><Route path="/auth" element={<Auth />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const option = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}\\b`, 'i') });
const ticks = () => ['Dancer', 'Organiser', 'Teacher', 'DJ'].filter((n) => option(n).getAttribute('aria-pressed') === 'true');
const continueButton = () => screen.getByRole('button', { name: /^continue$/i }) as HTMLButtonElement;
const settle = async (p: Peek) => {
  answer(p);
  await waitFor(() => expect(continueButton().disabled).toBe(false));
};
/** From the details step to the send. */
const sendFromHere = async () => {
  // Past the role step: the details step (M15), unless it was already passed in this mount.
  const field = await screen.findByLabelText(/^(first name|email)$/i);
  if (field.id === 'signup-firstname') {
    fireEvent.change(field, { target: { value: 'Sam' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pick city' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Leader' }));
    const cont = screen.queryByRole('button', { name: /^continue$/i });
    if (cont) fireEvent.click(cont);
  }
  fireEvent.change(await screen.findByLabelText(/^email$/i), { target: { value: 'sam@example.com' } });
  fireEvent.click(screen.getByRole('button', { name: /email me a link/i }));
};

describe('claim anyone on: sign-up from a claim link', () => {
  it('fix 1: a role stored on the phone still shows "What do you do?", held until the peek answers', async () => {
    storeEarlierSignup();
    mount();
    expect(await screen.findByText('What do you do?')).toBeTruthy();
    expect(continueButton().disabled).toBe(true);
    expect(screen.getByText(/Checking your link/)).toBeTruthy();
    expect(peekClaimLink).toHaveBeenCalledWith('tok123');
    await settle({ status: 'open', roles: ['djing'] });
    expect(ticks()).toEqual(['Dancer', 'DJ']);
    expect(screen.queryByText(/Checking your link/)).toBeNull();
  });

  it('fix 1: a Continue stored without its role set (older tab) shows the roles again, held until the peek answers', async () => {
    storeEarlierSignup();
    sessionStorage.setItem('claim_signup_roles_v1', JSON.stringify({ token: 'tok123', added: [], removed: [], confirmed: true }));
    mount();
    expect(await screen.findByText('What do you do?')).toBeTruthy();
    expect(continueButton().disabled).toBe(true);
    expect(signInWithOtp).not.toHaveBeenCalled();
    expect(localStorage.getItem(PENDING_ROLE_INTENT_KEY)).toBeNull();
    await settle({ status: 'open', roles: ['djing'] });
    fireEvent.click(continueButton());
    await sendFromHere();
    await waitFor(() => expect(signInWithOtp).toHaveBeenCalledTimes(1));
    expect(JSON.parse(localStorage.getItem(PENDING_ROLE_INTENT_KEY) ?? 'null')).toEqual(['dancer', 'dj']);
  });

  it('fix 2: an untick survives a remount and a reload after Continue', async () => {
    mount();
    await settle({ status: 'open', roles: ['teaching', 'djing'] });
    expect(ticks()).toEqual(['Dancer', 'Teacher', 'DJ']);
    fireEvent.click(option('Teacher'));
    cleanup();
    mount(); // Back to the claim page, Create account again.
    await settle({ status: 'open', roles: ['teaching', 'djing'] });
    expect(ticks()).toEqual(['Dancer', 'DJ']);
    fireEvent.click(continueButton());
    await screen.findByLabelText(/first name/i);
    cleanup();
    mount(); // Reload on the details step: the role step stays passed, Teacher stays off.
    answer({ status: 'open', roles: ['teaching', 'djing'] });
    await sendFromHere();
    await waitFor(() => expect(signInWithOtp).toHaveBeenCalledTimes(1));
    expect(signInWithOtp.mock.calls[0][0].options.data.role_intent).toEqual(['dancer', 'dj']);
    expect(screen.queryByText('What do you do?')).toBeNull();
  });

  it('fix 3: a tick during the load keeps the claim roles; an untick during the load stays off', async () => {
    mount();
    fireEvent.click(option('Organiser'));
    fireEvent.click(option('Dancer'));
    expect(continueButton().disabled).toBe(true);
    await settle({ status: 'open', roles: ['dancing', 'djing'] });
    expect(ticks()).toEqual(['Organiser', 'DJ']);
  });

  it('peek fails: Dancer only, Continue opens', async () => {
    mount();
    answer({ status: 'used', roles: ['teaching'] });
    await waitFor(() => expect(continueButton().disabled).toBe(false));
    expect(ticks()).toEqual(['Dancer']);
  });
});

/** Back from the details step to "What do you do?". */
const backToRoles = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /^back$/i }));
  await screen.findByRole('button', { name: /^Dancer\b/i });
};
const stored = () => JSON.parse(sessionStorage.getItem('claim_signup_roles_v1') ?? 'null');
/** Continue on the roles, then reload on the details step: the peek of the new mount is still pending. */
const confirmThenReload = async (claimRoles: string[]) => {
  mount();
  await settle({ status: 'open', roles: claimRoles });
  fireEvent.click(continueButton());
  await screen.findByLabelText(/first name/i);
  cleanup();
  mount();
};

describe('claim anyone on: the confirmed role set survives a reload', () => {
  it('fix 1: Continue stores the shown role set with the choice', async () => {
    mount();
    await settle({ status: 'open', roles: ['teaching', 'djing'] });
    fireEvent.click(continueButton());
    expect(stored()).toMatchObject({ token: 'tok123', confirmed: true, roles: ['dancer', 'teacher', 'dj'] });
  });

  it.each([
    ['fails', (): void => answer({ status: 'used', roles: [] })],
    ['times out', (): void => undefined],
  ])('fix 2: peek %s after a reload: the stored set is sent, nothing held', async (_label, after) => {
    await confirmThenReload(['teaching', 'djing']);
    after();
    await sendFromHere();
    await waitFor(() => expect(signInWithOtp).toHaveBeenCalledTimes(1));
    expect(signInWithOtp.mock.calls[0][0].options.data.role_intent).toEqual(['dancer', 'teacher', 'dj']);
  });

  it('fix 2: a late peek with other roles never changes the stored set', async () => {
    await confirmThenReload(['teaching']);
    await backToRoles();
    expect(ticks()).toEqual(['Dancer', 'Teacher']);
    answer({ status: 'open', roles: ['djing'] });
    await new Promise((r) => setTimeout(r, 0));
    expect(ticks()).toEqual(['Dancer', 'Teacher']);
    expect(stored().roles).toEqual(['dancer', 'teacher']);
  });

  it('fix 3: a tap after Continue updates the stored set, and a reload keeps it', async () => {
    await confirmThenReload(['teaching']);
    answer({ status: 'open', roles: ['teaching'] });
    await backToRoles();
    fireEvent.click(option('Teacher'));
    fireEvent.click(option('DJ'));
    expect(stored().roles).toEqual(['dancer', 'dj']);
    cleanup();
    mount();
    await backToRoles();
    expect(ticks()).toEqual(['Dancer', 'DJ']);
  });

  it('fix 4: an empty set is never sent; "What do you do?" shows again', async () => {
    sessionStorage.setItem('claim_signup_roles_v1', JSON.stringify({ token: 'tok123', added: [], removed: ['dancer'], confirmed: true, roles: [] }));
    storeEarlierSignup();
    mount();
    answer({ status: 'used', roles: [] });
    expect(await screen.findByText('What do you do?')).toBeTruthy();
    await sendFromHere().catch(() => undefined);
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it('fix 4: unticking everything after Continue brings "What do you do?" back', async () => {
    await confirmThenReload([]);
    answer({ status: 'open', roles: [] });
    await backToRoles();
    fireEvent.click(option('Dancer'));
    expect(stored().confirmed).toBe(false);
    expect(continueButton().disabled).toBe(true);
  });
});

describe('claim anyone off: as before', () => {
  it('no peek, and a stored role skips "What do you do?"', async () => {
    h.on = false;
    storeEarlierSignup();
    mount();
    expect(await screen.findByLabelText(/first name/i)).toBeTruthy();
    expect(screen.queryByText('What do you do?')).toBeNull();
    expect(peekClaimLink).not.toHaveBeenCalled();
  });

  it('no stored role: Dancer only, Continue not held', () => {
    h.on = false;
    mount();
    expect(ticks()).toEqual(['Dancer']);
    expect(continueButton().disabled).toBe(false);
    expect(peekClaimLink).not.toHaveBeenCalled();
  });
});
