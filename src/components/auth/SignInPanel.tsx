// The popup box as an on-page piece (no Dialog). It only shows things: what it says and does comes in as props.
import type { MutableRefObject, ReactNode } from 'react';
import { ConsentLine } from '@/components/auth/ConsentLine';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CodeBoxes, useCorrectedCode } from '@/modules/tickets/CodeBoxes';

type SignInStep = 'email' | 'code' | 'finishing';

export type SignInPanelProps = {
  /** 'page' = the whole screen is this box (/auth); 'inline' = under a door's own card. */
  place: 'page' | 'inline';
  title: string;
  reason: string;
  /** Extra line above the field: the existing emailed-link or callback message. */
  notice?: string;
  /** Terms line: off where the door has none today (team invite). */
  hint?: string;
  button?: string;
  consent?: boolean;
  step: SignInStep;
  email: string;
  onEmail(next: string): void;
  onSend(): void;
  digits: string[];
  onDigits(next: string[]): void;
  onCode(code: string): void;
  boxes: MutableRefObject<Array<HTMLInputElement | null>>;
  busy: boolean;
  error: string | null;
  /** What the person can do about that error (the invite-only contact). */
  errorHelp?: ReactNode;
  /** Seconds until the code can be sent again; 0 = now. */
  wait: number;
  onResend(): void;
  /** Three wrong codes: the boxes stop and only a new code carries on. */
  locked: boolean;
  /** The code could not be checked (no signal, server): the typed code stays and can be sent again. */
  retry?: boolean;
  /** A new code is being sent. */
  resending?: boolean;
  /** First sign-in: the profile questions come next, so say so. */
  questionsNext?: boolean;
  /** Left out: this door has no other email to offer here, so no link. */
  onOtherEmail?(): void;
  /** The email step is only a send again to this address: the field is read-only. */
  fixedEmail?: boolean;
  /** Replaces the quiet line under the boxes (a new code went out). */
  note?: string | null;
};

// By URL, not an import: a module shared with the app shell becomes one more first-load request on every page.
const logo = new URL('../../assets/brand/bachata-calendar-logo.png', import.meta.url).href;

// Cream sheet, ink and gold: option A of the owner's pick (2026-12-24). At the top, so the phone keyboard never covers it. Explicit px: the site shrinks rem on phones.
const SHEET = 'bottom-auto top-0 max-h-[92dvh] translate-y-0 gap-[12px] overflow-y-auto rounded-b-[20px] border-0 bg-[#f3ecdc] px-[16px] pb-[16px] pt-0 text-[#161412] [&>button]:text-[#f3ecdc] data-[state=closed]:slide-out-to-top-0 data-[state=open]:slide-in-from-top-0 sm:bottom-auto sm:top-[50%] sm:max-w-md sm:translate-y-[-50%] sm:rounded-[20px]';
const BIG = 'h-auto min-h-[48px] w-full rounded-full text-[15px] font-extrabold';
const GOLD = `${BIG} bg-[#f5a60a] text-[#1a1200] hover:bg-[#f5a60a]/90`;
const QUIET = 'min-h-[44px] px-[8px] text-[13px] text-[#6b675f] underline underline-offset-2 disabled:no-underline disabled:opacity-70';
const FIELD = 'h-[48px] rounded-[12px] border-2 border-[#111111] bg-[#fffaf0] text-[16px] font-semibold text-[#161412] shadow-[2px_2px_0_#111111] placeholder:text-[#8a857b] md:text-[16px]';
const BAD = 'text-[13px] font-semibold text-[#b3261e]';
const COLORS = { ink: '#161412', line: '#111111', bad: '#b3261e', bg: '#fffaf0' };

// By URL, not an import: a module shared with the app shell becomes one more first-load request on every page.


const PAGE = 'flex min-h-screen flex-col gap-[14px] bg-[#f3ecdc] px-[16px] pb-[24px] text-[#161412]';
const INLINE = 'flex flex-col gap-[12px] rounded-[20px] bg-[#f3ecdc] px-[16px] py-[16px] text-[#161412]';

export function SignInPanel(p: SignInPanelProps) {
  const fix = useCorrectedCode(p.digits, p.onDigits, p.onCode);
  const title = p.step === 'code' ? 'Check your email' : p.step === 'finishing' ? 'You\u2019re in' : p.title;
  const line = p.step === 'code' ? <>Type the 8-digit code we sent to <strong className="block text-[#161412] [overflow-wrap:anywhere]">{p.email}</strong></> : p.step === 'finishing' ? (p.questionsNext ? 'A few quick questions next.' : 'Taking you back\u2026') : p.hint ?? 'Free, with no password. We email you a code.';
  return (
    <section data-testid="signin-panel" className={p.place === 'page' ? PAGE : INLINE}>
      {/* The site&rsquo;s own header strip: the logo is cream, so it needs the dark behind it. */}
      {p.place === 'page' && (
        <div className="-mx-[16px] flex h-[52px] shrink-0 items-center bg-[#161412] px-[16px]">
          <img src={logo} alt="Bachata Calendar" width={1639} height={192} loading="eager" className="h-[18px] w-auto" />
        </div>
      )}
      <div className="space-y-[4px] text-center">
        <h1 className="text-[20px] font-extrabold leading-tight text-[#161412]">{title}</h1>
        <p className="text-[13px] text-[#6b675f]">{line}</p>
      </div>

        {p.step === 'email' && (
          <form className="flex flex-col gap-[10px]" noValidate onSubmit={(e) => { e.preventDefault(); p.onSend(); }}>
            {/* Read-only, not disabled, while sending: a disabled field drops the keyboard, and Enter then does nothing after a failed send. */}
            {p.notice && <p role="alert" className={BAD}>{p.notice}</p>}
            <Input type="email" inputMode="email" autoComplete="email" aria-label="Your email" placeholder="you@example.com" value={p.email} readOnly={p.busy || p.fixedEmail}
              onChange={(e) => p.onEmail(e.target.value)} className={`${FIELD} read-only:opacity-50`} />
            {p.error && <p role="alert" className={BAD}>{p.error}</p>}
            {/* Its own (portaled) form still bubbles here through React: stop it sending the email again. */}
            {p.errorHelp && <div className="flex flex-col gap-[10px]" onSubmit={(e) => e.stopPropagation()}>{p.errorHelp}</div>}
            <Button type="submit" className={GOLD} disabled={p.busy}>{p.busy ? 'Sending…' : p.button ?? 'Send my code'}</Button>
            {p.fixedEmail && p.onOtherEmail && !p.busy && <button type="button" className={QUIET} onClick={p.onOtherEmail}>Use a different email</button>}
            {p.reason && <p className="mx-auto text-center text-[12px] font-semibold text-[#161412]">{p.reason}</p>}
            {p.consent !== false && <div className="text-center [&>p]:text-[#6b675f]"><ConsentLine lead="By continuing you agree to our" /></div>}
          </form>
        )}

        {p.step === 'code' && (
          <div className="flex min-w-0 flex-col gap-[10px]">
            <CodeBoxes digits={p.digits} onDigits={fix.onDigits} onComplete={fix.onComplete} busy={p.busy || p.locked} bad={!!p.error} shake={false} boxes={p.boxes} colors={COLORS} />
            {p.error && <p role="alert" className={BAD}>{p.error}</p>}
            {p.locked && <Button type="button" className={GOLD} disabled={p.resending || p.wait > 0} onClick={p.onResend}>{p.resending ? 'Sending…' : p.wait > 0 ? `Send a new code in ${p.wait}s` : 'Send a new code'}</Button>}
            {!p.locked && (p.retry || (fix.edited && !(p.error && fix.unchanged))) && <Button type="button" className={GOLD} disabled={p.busy} onClick={() => fix.onComplete(p.digits.join(''))}>{p.busy ? 'Checking…' : 'Try again'}</Button>}
            {!p.locked && <p role="status" className="text-center text-[13px] text-[#6b675f]">{p.busy ? 'Checking code…' : p.note ?? 'Type the code here, so you stay on this page. Can’t see it? Check spam.'}</p>}
            <div className="flex flex-wrap justify-center gap-x-[8px]">
              {!p.locked && <button type="button" className={QUIET} disabled={p.wait > 0 || p.busy || p.resending} onClick={p.onResend}>{p.resending ? 'Sending a new code…' : p.wait > 0 ? `Send again in ${p.wait}s` : 'Send it again'}</button>}
              {p.onOtherEmail && <button type="button" className={QUIET} onClick={p.onOtherEmail}>Use a different email</button>}
            </div>
          </div>
        )}

        {p.step === 'finishing' && <div className="mx-auto my-[12px] h-[32px] w-[32px] animate-spin rounded-full border-[3px] border-[#f5a60a] border-t-transparent" />}
    </section>
  );
}
