import { useRef, useState, type MutableRefObject } from 'react';

/** The checkout picker's look; other hosts pass their own (e.g. the dark dancer sheet). */
const CODE_BOX_COLORS = { ink: '#17211c', line: '#e3e9e6', bad: '#b3261e', bg: '#fff' } as const;
export type CodeBoxColors = { ink: string; line: string; bad: string; bg: string };

/** The account-link code is OUR 6-digit code (confirm_account_link_v1, lpad 6), not a Supabase
 * sign-in code (8). The box count always follows the host's digits array. */
export const LINK_CODE_LENGTH = 6;
/** The default 6 is the account-link code ONLY. A host that takes a Supabase sign-in code must
 * pass OTP_CODE_LENGTH (8, src/lib/auth-otp-routing.ts). */
export const emptyDigits = (n: number = LINK_CODE_LENGTH): string[] => Array(n).fill('');

/**
 * For a host that keeps the digits of a refused or unchecked code (hunt_w3_b39_fixed): pass its two handlers
 * through here, and show its check button while `edited` is true: a corrected code is sent by that tap.
 */
export function useCorrectedCode(digits: string[], onDigits: (next: string[]) => void, onComplete: (code: string) => void) {
  const [touched, setTouched] = useState(false);
  const [sent, setSent] = useState('');
  const code = digits.join('');
  return {
    onDigits: (next: string[]) => { setTouched(true); onDigits(next); },
    onComplete: (c: string) => { setTouched(false); setSent(c); onComplete(c); },
    /** Every box is full and the person changed a digit since the last code was sent. */
    edited: touched && digits.length > 0 && digits.every(Boolean),
    /** The boxes hold the code that was sent last. */
    unchanged: code === sent,
  };
}

/**
 * The code entry (one box per entry in the host's digits array), extracted from the B1 checkout picker so the account-link sheet
 * reuses the SAME behaviour: one digit per box, focus moves on, Backspace steps back,
 * paste / one-time-code autofill fills every box, and the last digit calls onComplete.
 * Only a first fill or a paste sends itself: once the boxes have been full, changing a digit is a
 * correction that may need a second change, so it never spends a try (see useCorrectedCode).
 * The host owns the digits, the error and the shake (it decides what "wrong" means).
 */
export function CodeBoxes({ digits, onDigits, onComplete, busy, bad, shake, boxes, colors = CODE_BOX_COLORS, testId = 'code-boxes' }: {
  digits: string[];
  onDigits(next: string[]): void;
  onComplete(code: string): void;
  busy: boolean;
  bad: boolean;
  shake: boolean;
  boxes: MutableRefObject<Array<HTMLInputElement | null>>;
  colors?: CodeBoxColors;
  testId?: string;
}) {
  const len = digits.length;
  // The boxes have been full since they were last empty.
  const wasFull = useRef(false);
  function onDigit(i: number, raw: string) {
    if (digits.every(Boolean)) wasFull.current = true;
    else if (!digits.some(Boolean)) wasFull.current = false;
    let d = raw.replace(/\D/g, '');
    // Typing into a box that already holds a digit gives two characters: keep the new one, not a paste.
    if (d.length === 2 && digits[i]) d = d[0] === digits[i] ? d[1] : d[0];
    if (d.length > 1) { // paste or autofill
      const next = d.slice(0, len).split('');
      onDigits(Array.from({ length: len }, (_, k) => next[k] ?? ''));
      if (next.length === len) onComplete(next.join(''));
      return;
    }
    const next = digits.slice(); next[i] = d; onDigits(next);
    if (d && i < len - 1) boxes.current[i + 1]?.focus();
    if (next.every(Boolean) && !wasFull.current) { (document.activeElement as HTMLElement | null)?.blur(); onComplete(next.join('')); }
  }
  return (
    <div data-testid={testId} data-code-boxes="" className="flex justify-between gap-2" style={shake ? { animation: 'pickerBuzz .28s' } : undefined}>
      <style>{'@keyframes pickerBuzz{0%,100%{transform:translateX(0)}20%{transform:translateX(-4px)}40%{transform:translateX(4px)}60%{transform:translateX(-3px)}80%{transform:translateX(3px)}}@media (prefers-reduced-motion:reduce){[data-code-boxes]{animation:none!important}}'}</style>
      {digits.map((d, i) => (
        <input key={i} ref={(el) => { boxes.current[i] = el; }} value={d} inputMode="numeric" aria-label={`Digit ${i + 1}`} disabled={busy}
          autoComplete={i === 0 ? 'one-time-code' : 'off'} autoFocus={i === 0}
          onChange={(e) => onDigit(i, e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !digits[i] && i > 0) boxes.current[i - 1]?.focus(); }}
          className="h-[54px] min-w-0 flex-1 rounded-[10px] p-0 text-center text-[22px] font-semibold" style={{ border: `1px solid ${bad ? colors.bad : colors.line}`, color: colors.ink, background: colors.bg }} />
      ))}
    </div>
  );
}
