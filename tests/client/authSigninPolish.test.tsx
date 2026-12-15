// @vitest-environment jsdom
/**
 * Sign-in polish (brief signin-polish): calm role cards, the one-screen top block,
 * 16px inputs, wrong code keeps its digits, "Still sending" after 3s, and the email
 * prefill from auth_last_email. Supabase is mocked; nothing touches a network.
 * Layout fit is NOT measured here (jsdom has no layout): only structural facts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({ signInWithOtp: vi.fn(), verifyOtp: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      signInWithOtp: mocks.signInWithOtp,
      verifyOtp: mocks.verifyOtp,
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    rpc: vi.fn(),
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false }) }));
vi.mock('@/lib/auth-intent', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth-intent')>()),
  checkAccountExistsByEmail: vi.fn(async () => 'existing'),
}));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/ui/city-picker', () => ({
  CityPicker: ({ onChange }: { onChange: (id: string, city: { name: string }) => void }) => (
    <button type="button" onClick={() => onChange('city-1', { name: 'Madrid' })}>Pick city</button>
  ),
}));

import Auth from '@/pages/Auth';
import FocusHeader from '@/components/layout/FocusHeader';
import MagicLinkConfirmation, { STILL_SENDING_MS, useStillSending } from '@/components/MagicLinkConfirmation';
import { rememberCodeStep } from '@/lib/codeStep';
import { installJsdomPolyfills } from './jsdomPolyfills';

const renderAt = (url: string, element: ReactNode = <Auth />) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="*" element={element} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  installJsdomPolyfills();
  document.elementFromPoint = () => null;
  localStorage.clear();
  sessionStorage.clear();
  mocks.signInWithOtp.mockReset();
  mocks.verifyOtp.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('role step: calm colours, compact cards', () => {
  it('selected card is amber-outlined without --gold; tick is amber with a black check', () => {
    renderAt('/auth?mode=signup');
    const step = screen.getByTestId('signup-roles-step');
    const selected = step.querySelector('button[aria-pressed="true"]') as HTMLButtonElement;
    expect(selected).toBeTruthy();
    expect(selected.className).not.toContain('--gold');
    expect(selected.className).toContain('border-[#ffa600]');
    expect(selected.className).toContain('min-h-[48px]');
    const tick = selected.querySelector('span[aria-hidden="true"]') as HTMLElement;
    expect(tick.className).toContain('bg-[#ffa600]');
    expect(tick.className).toContain('text-black');
    expect(tick.className).not.toContain('--btn');
    // The icon tile is neutral, not orange.
    expect(selected.innerHTML).not.toContain('--gold');
    const unselected = step.querySelector('button[aria-pressed="false"]') as HTMLButtonElement;
    expect(unselected.className).toContain('border-[#333]');
  });

  it('top block is compact: 40px logo (w-[40px]), and the focus bar draws no logo on /auth', () => {
    renderAt('/auth?mode=signup');
    expect(screen.getByAltText('Bachata Calendar').className).toContain('w-[40px]');
    cleanup();
    renderAt('/auth?mode=signup', <FocusHeader />);
    expect(screen.queryByAltText('Bachata Calendar')).toBeNull();
    expect(screen.getByRole('link', { name: /not now/i })).toBeTruthy();
    cleanup();
    // Other focus pages keep the header logo.
    renderAt('/auth/finish', <FocusHeader />);
    expect(screen.getByAltText('Bachata Calendar')).toBeTruthy();
  });

  it('the sign-up code screen draws the logo the focus bar leaves out (review nit)', () => {
    rememberCodeStep('ada@example.com', 'signup');
    renderAt('/auth?mode=signup');
    expect(screen.getByLabelText('8-digit code')).toBeTruthy();
    expect(screen.getByAltText('Bachata Calendar')).toBeTruthy();
  });

  it('email input is 16px and 48px tall (no iOS zoom)', () => {
    renderAt('/auth?mode=signin');
    const input = screen.getByLabelText('Email');
    expect(input.className).toContain('text-[16px]');
    expect(input.className).toContain('min-h-[48px]');
    expect(input.className).toContain('rounded-[10px]');
  });
});

describe('email prefill from auth_last_email', () => {
  it('sign-in tab starts with the saved email', async () => {
    localStorage.setItem('auth_last_email', 'ada@example.com');
    renderAt('/auth?mode=signin');
    await waitFor(() => expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('ada@example.com'));
  });

  it('sign-up email step starts with the saved email', async () => {
    localStorage.setItem('auth_last_email', 'ada@example.com');
    const user = userEvent.setup();
    renderAt('/auth?mode=signup');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.type(await screen.findByLabelText('First name'), 'Ada');
    await user.click(screen.getByRole('button', { name: 'Pick city' }));
    await user.click(screen.getByRole('radio', { name: 'Leader' }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('ada@example.com'));
  });

  it('never overwrites what the person already typed', async () => {
    localStorage.setItem('auth_last_email', 'ada@example.com');
    localStorage.setItem('auth_form_state_v1', JSON.stringify({ email: 'typed@example.com' }));
    renderAt('/auth?mode=signin');
    await waitFor(() => expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('typed@example.com'));
    await new Promise((r) => setTimeout(r, 20));
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('typed@example.com');
  });

  it('the prefill lands without waiting on a timer, and a saved form email wins', async () => {
    vi.useFakeTimers();
    localStorage.setItem('auth_last_email', 'ada@example.com');
    renderAt('/auth?mode=signin');
    await act(async () => {});
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('ada@example.com');
    cleanup();
    localStorage.setItem('auth_form_state_v1', JSON.stringify({ email: 'saved@example.com' }));
    renderAt('/auth?mode=signin');
    await act(async () => {});
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('saved@example.com');
  });

  it('storage that throws leaves the field empty and does not crash', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    renderAt('/auth?mode=signin');
    await new Promise((r) => setTimeout(r, 20));
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('');
  });
});

describe('"Still sending" after 3 seconds', () => {
  it('false before 3s, true at 3s, timer cleared on unmount', () => {
    vi.useFakeTimers();
    const { result, rerender, unmount } = renderHook(({ pending }) => useStillSending(pending), { initialProps: { pending: true } });
    act(() => vi.advanceTimersByTime(STILL_SENDING_MS - 1));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
    rerender({ pending: false });
    expect(result.current).toBe(false);
    rerender({ pending: true });
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('the sign-in button says Sending, then Still sending, and stays disabled', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mocks.signInWithOtp.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderAt('/auth?mode=signin');
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.click(screen.getByRole('button', { name: /email me a sign-in link/i }));
    const button = await screen.findByRole('button', { name: /^Sending/ });
    expect(button).toHaveProperty('disabled', true);
    act(() => vi.advanceTimersByTime(STILL_SENDING_MS));
    const still = await screen.findByRole('button', { name: /^Still sending/ });
    expect(still).toHaveProperty('disabled', true);
  });
});

describe('wrong code keeps the digits', () => {
  const renderCode = (onResend = vi.fn(async () => 'sent' as const)) => {
    rememberCodeStep('ada@example.com', 'signin');
    renderAt(
      '/auth?mode=signin',
      <MagicLinkConfirmation email="ada@example.com" onResend={onResend} onChangeEmail={() => {}} onVerified={vi.fn()} />,
    );
    return screen.getByLabelText('8-digit code') as HTMLInputElement;
  };

  it('a wrong code keeps all 8 digits, shows the error, and editing clears it', async () => {
    mocks.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
    const user = userEvent.setup();
    const box = renderCode();
    await user.type(box, '12345678');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/not right/i));
    expect(box.value).toHaveLength(8);
    expect(document.querySelector('.border-\\[\\#f26b6b\\]')).toBeTruthy();
    await user.type(box, '{backspace}');
    expect(screen.getByRole('alert').textContent).toBe('');
    expect(box.value).toHaveLength(7);
  });

  it('a right code still hands over', async () => {
    mocks.verifyOtp.mockResolvedValue({ error: null });
    const onVerified = vi.fn();
    rememberCodeStep('ada@example.com', 'signin');
    const user = userEvent.setup();
    renderAt(
      '/auth?mode=signin',
      <MagicLinkConfirmation email="ada@example.com" onResend={vi.fn(async () => 'sent' as const)} onChangeEmail={() => {}} onVerified={onVerified} />,
    );
    await user.type(screen.getByLabelText('8-digit code'), '12345678');
    await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(1));
  });

  // Fix round 1 (review 2707-r1 blocker): a kept full code must not trap the person.
  // None of these clear the box first.
  const wrongFirst = async () => {
    mocks.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
    const user = userEvent.setup();
    const box = renderCode();
    await user.type(box, '12345678');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/not right/i));
    await waitFor(() => expect(box.disabled).toBe(false));
    expect(mocks.verifyOtp).toHaveBeenCalledTimes(1);
    return { user, box };
  };
  const sent = (n: number) => mocks.verifyOtp.mock.calls[n][0].token;

  it('(a) fixing one digit to a different full code checks it once', async () => {
    const { box } = await wrongFirst();
    fireEvent.change(box, { target: { value: '12305678' } });
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledTimes(2));
    expect(sent(1)).toBe('12305678');
    await new Promise((r) => setTimeout(r, 20));
    expect(mocks.verifyOtp).toHaveBeenCalledTimes(2);
  });

  it('(b) pasting a different 8-digit code over the kept one checks it once', async () => {
    const { user, box } = await wrongFirst();
    await user.click(box);
    await user.paste('87654321');
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledTimes(2));
    expect(sent(1)).toBe('87654321');
  });

  it('(b2) typing a whole new code over the kept one replaces it and checks it once', async () => {
    const { user, box } = await wrongFirst();
    // input-otp selects the last slot, so the first key replaces only it (user-event cannot
    // type over a full maxLength box, so that first key is a change event here).
    fireEvent.change(box, { target: { value: '1234567' + '9' } });
    expect(box.value).toBe('9');
    expect(mocks.verifyOtp).toHaveBeenCalledTimes(1);
    await user.type(box, '7654321');
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledTimes(2));
    expect(sent(1)).toBe('97654321');
  });

  it('(c) the same kept code is never sent twice', async () => {
    const { user, box } = await wrongFirst();
    await user.click(box);
    await user.paste('12345678');
    fireEvent.change(box, { target: { value: '1234567x8' } });
    await new Promise((r) => setTimeout(r, 20));
    expect(mocks.verifyOtp).toHaveBeenCalledTimes(1);
  });

  // Fix round 2 (review 2707-r2): a code that was never judged (network, 429) can be sent again.
  it('(e) after "could not check", pasting the same code checks it again', async () => {
    mocks.verifyOtp.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue({ error: null });
    const user = userEvent.setup();
    const box = renderCode();
    await user.type(box, '12345678');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/could not check/i));
    await waitFor(() => expect(box.disabled).toBe(false));
    await user.click(box);
    await user.paste('12345678');
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledTimes(2));
    expect(sent(1)).toBe('12345678');
  });

  it('(d) deleting a digit and completing again still checks, as before', async () => {
    const { user, box } = await wrongFirst();
    await user.type(box, '{backspace}');
    expect(box.value).toHaveLength(7);
    await user.type(box, '0');
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledTimes(2));
    expect(sent(1)).toBe('12345670');
  });

  it('a run-out code still clears the box', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mocks.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const box = renderCode();
    vi.setSystemTime(Date.now() + 2 * 3600 * 1000);
    await user.type(box, '12345678');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/run out/i));
    expect(box.value).toBe('');
  });

  it('a resend that lands clears the kept digits', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mocks.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const box = renderCode();
    await user.type(box, '12345678');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/not right/i));
    expect(box.value).toHaveLength(8);
    await act(async () => {
      vi.advanceTimersByTime(61_000);
    });
    await user.click(screen.getByRole('button', { name: 'Send a new code' }));
    await waitFor(() => expect(box.value).toBe(''));
  });
});
