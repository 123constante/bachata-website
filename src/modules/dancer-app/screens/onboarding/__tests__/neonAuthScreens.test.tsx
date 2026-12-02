// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const verifyOtp = vi.fn().mockResolvedValue({ error: null });
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { verifyOtp: (...a: unknown[]) => verifyOtp(...a) } } }));
vi.mock('@/lib/analytics', () => ({ trackAnalyticsEvent: vi.fn() }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
const flagState = vi.hoisted(() => ({ v2: false }));
vi.mock('@/lib/featureFlags', () => ({ flags: { get raffleWinCopyV2() { return flagState.v2; } } }));
vi.mock('../onboardingV3Flag', () => ({ DANCER_ONBOARDING_V3_ENABLED: true }));

import MagicLinkConfirmation from '@/components/MagicLinkConfirmation';

afterEach(() => {
  cleanup();
  verifyOtp.mockClear();
});

// Neon is for raffle claimants only: the flag alone is not enough, Auth passes raffleClaim.
const setup = (extra = {}) => {
  const props = { email: 'a@b.co', onResend: vi.fn().mockResolvedValue('sent'), onChangeEmail: vi.fn(), onVerified: vi.fn(), raffleClaim: true, ...extra };
  render(<MagicLinkConfirmation {...props} />);
  return props;
};

describe('raffleWinCopyV2 code screen copy', () => {
  afterEach(() => { flagState.v2 = false; });
  it('v2 ON: short sub, old sub gone', () => {
    flagState.v2 = true;
    setup();
    expect(screen.getByText('Type the 8 digit code we sent.')).toBeTruthy();
    expect(screen.queryByText('Open it on this phone and type the 8 digit code we sent.')).toBeNull();
  });
  it('v2 OFF: old sub', () => {
    setup();
    expect(screen.getByText('Open it on this phone and type the 8 digit code we sent.')).toBeTruthy();
  });
});

describe('neon code screen (flag on, raffle claimant)', () => {
  it('keep-list: heading, sub, 8 boxes, Sign me in disabled, resend line', () => {
    setup();
    expect(screen.getByRole('heading').textContent).toBe('Check your email');
    expect(screen.getByText('Open it on this phone and type the 8 digit code we sent.')).toBeTruthy();
    expect(document.querySelectorAll('.nauth-slot').length).toBe(8);
    expect((screen.getByText('Sign me in') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/^Resend code \(\d+s\)$/)).toBeTruthy();
    expect(screen.getByText('Use a different email')).toBeTruthy();
  });

  it('Sign me in calls the same verify handler once 8 digits are typed; different email calls back', async () => {
    const props = setup();
    const input = document.querySelector('input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '1234567' } });
    expect((screen.getByText('Sign me in') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(input, { target: { value: '12345678' } });
    await waitFor(() => expect(verifyOtp).toHaveBeenCalledTimes(1));
    expect(verifyOtp).toHaveBeenCalledWith({ email: 'a@b.co', token: '12345678', type: 'email' });
    await waitFor(() => expect(props.onVerified).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Use a different email'));
    expect(props.onChangeEmail).toHaveBeenCalled();
  });
});

describe('code screen for a normal visitor (flag on, no raffle claim)', () => {
  it.each([
    ['raffleClaim false', { raffleClaim: false }],
    ['raffleClaim omitted', { raffleClaim: undefined }],
  ])('%s: normal code step, not neon', (_l, extra) => {
    setup(extra);
    expect(document.querySelector('[data-testid="neon-auth-code"]')).toBeNull();
    expect(document.querySelectorAll('.nauth-slot').length).toBe(0);
    expect(screen.queryByText('Sign me in')).toBeNull();
  });
});
