// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRef, type MutableRefObject } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { OTP_CODE_LENGTH } from '@/lib/auth-otp-routing';
import { CODE_LENGTH } from '../pickerModel';
import { CodeBoxes, LINK_CODE_LENGTH, emptyDigits } from '../CodeBoxes';

// 2026-11-30: a buyer got an 8-digit email code but the checkout had 6 boxes, so no guest could pay.
// Two DIFFERENT codes share CodeBoxes: the Supabase sign-in code (checkout) and our own
// account-link code (confirm_account_link_v1, lpad 6). Each host sizes the boxes itself.
afterEach(cleanup);
describe('code length', () => {
  it('checkout code length is the site-wide Supabase OTP length (8)', () => {
    expect(OTP_CODE_LENGTH).toBe(8);
    expect(CODE_LENGTH).toBe(OTP_CODE_LENGTH);
  });
  it('account-link code stays 6 (its own DB code)', () => {
    expect(LINK_CODE_LENGTH).toBe(6);
    expect(emptyDigits()).toHaveLength(6);
    expect(emptyDigits(8)).toHaveLength(8);
  });
  it.each([6, 8])('%i boxes: pasting a full code completes with every digit', (n) => {
    const onComplete = vi.fn();
    const onDigits = vi.fn();
    const boxes = createRef<Array<HTMLInputElement | null>>() as MutableRefObject<Array<HTMLInputElement | null>>;
    boxes.current = [];
    render(<CodeBoxes digits={emptyDigits(n)} onDigits={onDigits} onComplete={onComplete} busy={false} bad={false} shake={false} boxes={boxes} />);
    expect(screen.getAllByLabelText(/^Digit \d+$/)).toHaveLength(n);
    const code = '12345678'.slice(0, n);
    fireEvent.change(screen.getByLabelText('Digit 1'), { target: { value: code } });
    expect(onComplete).toHaveBeenCalledWith(code);
  });
});
