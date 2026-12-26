// @vitest-environment jsdom
/** S7: the emailed-code box must not hard-code 6 digits (prod and E2E issue 8). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const auth = vi.hoisted(() => ({ signInWithOtp: vi.fn(), verifyOtp: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth } }));

import { OTP_RATE_LIMITED_MESSAGE } from '@/lib/auth-otp-routing';
import { EmailCodeProof, codeProofPlain } from '../components/EmailCodeProof';

async function mountSent(onProven = vi.fn()) {
  render(<EmailCodeProof email="a@b.example" onProven={onProven} />);
  fireEvent.click(screen.getByTestId('email-code-send'));
  const input = (await screen.findByTestId('email-code-input')) as HTMLInputElement;
  return { input, onProven };
}
const confirm = () => fireEvent.click(screen.getByTestId('email-code-verify'));

beforeEach(() => {
  auth.signInWithOtp.mockReset().mockResolvedValue({ error: null });
  auth.verifyOtp.mockReset().mockResolvedValue({ error: null });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('EmailCodeProof onSendFailed', () => {
  it('reports a failed first send, a success, and a failed resend', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onSendFailed = vi.fn();
    render(<EmailCodeProof email="a@b.example" onProven={vi.fn()} onSendFailed={onSendFailed} />);
    auth.signInWithOtp.mockResolvedValueOnce({ error: { message: 'boom' } });
    fireEvent.click(screen.getByTestId('email-code-send'));
    await waitFor(() => expect(onSendFailed).toHaveBeenLastCalledWith(true));
    fireEvent.click(screen.getByTestId('email-code-send'));
    await screen.findByTestId('email-code-input');
    expect(onSendFailed).toHaveBeenLastCalledWith(false);
    // Resend (after the cooldown) that fails: reported as not-a-first-send failure.
    for (let i = 0; i < 31; i++) await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    auth.signInWithOtp.mockResolvedValueOnce({ error: { message: 'boom' } });
    fireEvent.click(screen.getByTestId('email-code-resend'));
    await waitFor(() => expect(onSendFailed).toHaveBeenCalledTimes(3));
    expect(onSendFailed).toHaveBeenLastCalledWith(false);
  });
});

describe('EmailCodeProof code length (S7)', () => {
  it('does not promise or cap 6 digits', async () => {
    const { input } = await mountSent();
    expect(input.maxLength).toBeGreaterThanOrEqual(10);
    expect(document.body.textContent).not.toMatch(/6-digit/);
    expect(input.getAttribute('aria-label')).toMatch(/code from your email/i);
  });

  it('verifies an 8-digit code (the E2E and prod length)', async () => {
    const { input, onProven } = await mountSent();
    fireEvent.change(input, { target: { value: '12345678' } });
    confirm();
    await waitFor(() => expect(onProven).toHaveBeenCalled());
    expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'a@b.example', token: '12345678', type: 'email' });
  });

  it('still verifies a 6-digit code', async () => {
    const { input, onProven } = await mountSent();
    fireEvent.change(input, { target: { value: '123456' } });
    confirm();
    await waitFor(() => expect(onProven).toHaveBeenCalled());
  });

  it('rejects too-short codes without calling the server, and says it in plain words', async () => {
    const { input } = await mountSent();
    fireEvent.change(input, { target: { value: '12345' } });
    confirm();
    expect((await screen.findByRole('alert')).textContent).toBe('Enter the code from your email.');
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });
});

describe('EmailCodeProof resend cooldown', () => {
  it('disables Resend for 60 seconds, as long as the server refuses, after a send, then re-enables it', async () => {
    vi.useFakeTimers();
    try {
      render(<EmailCodeProof email="a@b.example" onProven={vi.fn()} />);
      fireEvent.click(screen.getByTestId('email-code-send'));
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      const resend = screen.getByTestId('email-code-resend') as HTMLButtonElement;
      expect(resend.disabled).toBe(true);
      expect(resend.textContent).toBe('Resend in 60s');
      for (let i = 0; i < 60; i++) await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
      expect(resend.disabled).toBe(false);
      expect(resend.textContent).toBe('Resend');
    } finally {
      vi.useRealTimers();
    }
  });

  it('a send refused as too soon says to wait and restarts the countdown', async () => {
    await mountSent();
    cleanup();
    vi.useFakeTimers();
    try {
      render(<EmailCodeProof email="a@b.example" onProven={vi.fn()} alreadySent />);
      auth.signInWithOtp.mockResolvedValueOnce({ data: {}, error: { status: 429, code: 'over_email_send_rate_limit', message: 'For security purposes, wait' } });
      const resend = screen.getByTestId('email-code-resend') as HTMLButtonElement;
      fireEvent.click(resend);
      await act(async () => { await vi.advanceTimersByTimeAsync(0); });
      expect(screen.getByRole('alert').textContent).toBe(OTP_RATE_LIMITED_MESSAGE);
      expect(resend.disabled).toBe(true);
      expect(resend.textContent).toBe('Resend in 60s');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('EmailCodeProof createUser (P464)', () => {
  const sendOpts = () => auth.signInWithOtp.mock.calls[0][0].options;

  it('default: other callers still send shouldCreateUser:false and no metadata', async () => {
    await mountSent();
    expect(sendOpts().shouldCreateUser).toBe(false);
    expect(sendOpts().data).toBeUndefined();
  });

  it('createUser: shouldCreateUser:true with organiser-only metadata', async () => {
    render(<EmailCodeProof email="a@b.example" onProven={vi.fn()} createUser />);
    fireEvent.click(screen.getByTestId('email-code-send'));
    await screen.findByTestId('email-code-input');
    expect(sendOpts().shouldCreateUser).toBe(true);
    expect(sendOpts().data).toEqual({ role_intent: ['organiser'], user_type: 'organiser' });
  });

  it('send fails: plain retry words', async () => {
    auth.signInWithOtp.mockResolvedValue({ error: { message: 'boom', status: 500 } });
    render(<EmailCodeProof email="a@b.example" onProven={vi.fn()} createUser />);
    fireEvent.click(screen.getByTestId('email-code-send'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not send the code/i);
  });

  it('allowlist refusal on a create send: the invite-only wording, not "try again"', async () => {
    auth.signInWithOtp.mockResolvedValue({ error: { message: 'Sign-up is limited to approved organisers.', status: 403 } });
    render(<EmailCodeProof email="a@b.example" onProven={vi.fn()} createUser />);
    fireEvent.click(screen.getByTestId('email-code-send'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/can't create an account for this email yet/i);
    expect(alert.textContent).not.toMatch(/could not send the code/i);
  });

  it('a 403 without createUser keeps the generic words', async () => {
    auth.signInWithOtp.mockResolvedValue({ error: { message: 'x', status: 403 } });
    render(<EmailCodeProof email="a@b.example" onProven={vi.fn()} />);
    fireEvent.click(screen.getByTestId('email-code-send'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not send the code/i);
  });

  it('wrong code with createUser', async () => {
    auth.verifyOtp.mockResolvedValue({ error: { message: 'invalid' } });
    render(<EmailCodeProof email="a@b.example" onProven={vi.fn()} createUser />);
    fireEvent.click(screen.getByTestId('email-code-send'));
    fireEvent.change(await screen.findByTestId('email-code-input'), { target: { value: '12345678' } });
    confirm();
    expect((await screen.findByRole('alert')).textContent).toMatch(/did not work/i);
  });
});

describe('EmailCodeProof verify errors, every variant (B41)', () => {
  const errors = [
    ['wrong code', { message: 'Token has expired or is invalid', status: 403 }, /did not work|didn\u2019t work|not right|wrong|expired/i],
    ['network', { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 }, /^We could not check that code\. Please try again\.$/],
    ['rate limit', { message: 'x', status: 429 }, OTP_RATE_LIMITED_MESSAGE],
  ] as const;
  const variants = [['default', {}], ['look', { look: codeProofPlain }]] as const;

  describe.each(variants)('%s', (_v, props) => {
    it.each(errors)('%s', async (kind, error, words) => {
      auth.verifyOtp.mockResolvedValueOnce({ error });
      const onProven = vi.fn();
      render(<EmailCodeProof email="a@b.example" onProven={onProven} {...props} />);
      fireEvent.click(screen.getByTestId('email-code-send'));
      const input = (await screen.findByTestId('email-code-input')) as HTMLInputElement;
      fireEvent.change(input, { target: { value: '12345678' } });
      confirm();
      const said = (await screen.findByRole('alert')).textContent ?? '';
      if (typeof words === 'string') expect(said).toBe(words);
      else expect(said).toMatch(words);
      if (kind !== 'wrong code') expect(said).not.toMatch(/did not work/i);
      expect(input.value).toBe('12345678');
      // A second Confirm with the same code goes through.
      confirm();
      await waitFor(() => expect(onProven).toHaveBeenCalled());
    });
  });
});

describe('EmailCodeProof look (claim screen only)', () => {
  it('default look keeps the old markup: mail icon, narrow code box, ghost Resend', async () => {
    await mountSent();
    const box = screen.getByTestId('email-code-proof');
    expect(box.className).toBe('rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-2');
    expect(screen.getByTestId('email-code-status').querySelector('svg')).not.toBeNull();
    expect(screen.getByTestId('email-code-input').className).toContain('w-36');
    expect(screen.getByTestId('email-code-resend').className).not.toContain('border-[#333]');
  });

  it('plain look matches the spec: 14px text, no icon, full-width box, bordered Resend', async () => {
    render(<EmailCodeProof email="a@b.example" onProven={vi.fn()} look={codeProofPlain} />);
    const status = screen.getByTestId('email-code-status');
    expect(status.className).toContain('text-[14px]');
    expect(status.querySelector('svg')).toBeNull();
    expect(status.textContent).toBe('To prove a@b.example is yours, we\u2019ll email you a code.');
    fireEvent.click(screen.getByTestId('email-code-send'));
    const input = await screen.findByTestId('email-code-input');
    expect(input.className).toContain('w-full');
    expect(input.className).not.toContain('tracking-widest');
    expect(screen.getByText('Code from your email').className).toContain('text-[13px]');
    const resend = screen.getByTestId('email-code-resend');
    expect(resend.className).toContain('border-[#333]');
    expect(resend.className).toContain('rounded-[12px]');
    expect(resend.textContent).toBe('Resend in 60s');
    expect(screen.getByTestId('email-code-proof').querySelector('svg')).toBeNull();
  });

  it('plain look: code flow and bad code still work', async () => {
    auth.verifyOtp.mockResolvedValueOnce({ error: { message: 'invalid' } });
    const onProven = vi.fn();
    render(<EmailCodeProof email="a@b.example" onProven={onProven} look={codeProofPlain} />);
    fireEvent.click(screen.getByTestId('email-code-send'));
    const input = (await screen.findByTestId('email-code-input')) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '12a345678' } });
    expect(input.value).toBe('12345678');
    confirm();
    const alert = await screen.findByRole('alert');
    expect(alert.className).toContain('text-[#f87171]');
    expect(alert.textContent).toMatch(/did not work/i);
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(onProven).toHaveBeenCalled());
  });
});
