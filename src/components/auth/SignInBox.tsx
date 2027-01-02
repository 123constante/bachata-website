// The one email box for every sign-in popup. It only shows things: what it says and does comes in as props.
import type { MutableRefObject } from 'react';
import { ConsentLine } from '@/components/auth/ConsentLine';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DIALOG_CLOSE_44 } from '@/lib/auth-labels';
import { CodeBoxes, useCorrectedCode } from '@/modules/tickets/CodeBoxes';

type SignInStep = 'email' | 'code' | 'finishing';

export type SignInBoxProps = {
  open: boolean;
  onClose(): void;
  title: string;
  reason: string;
  /** The night they tapped on, so they can see they have not left it. */
  night?: { day: string; date: number; name: string; line: string };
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
  onOtherEmail(): void;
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

export function SignInBox(p: SignInBoxProps) {
  const fix = useCorrectedCode(p.digits, p.onDigits, p.onCode);
  return (
    <Dialog open={p.open} onOpenChange={(next) => { if (!next) p.onClose(); }}>
      {/* Top sheet over the event page: the person stays where they were. */}
      {/* Above the site header (z-60), which would otherwise hide the logo and the close button. */}
      <DialogContent overlayClassName="z-[70]" className={`z-[70] ${SHEET} ${DIALOG_CLOSE_44} ${p.step === 'finishing' ? '[&>button]:!shadow-none [&>button]:!ring-0 [&>button]:!ring-offset-0 [&>button]:!outline-none [&>button]:!border-0' : ''}`}>
        {/* The site&rsquo;s own header strip: the logo is cream, so it needs the dark behind it. */}
        <div className="-mx-[16px] flex h-[52px] shrink-0 items-center bg-[#161412] px-[16px]">
          <img src={logo} alt="Bachata Calendar" width={1639} height={192} loading="eager" className="h-[18px] w-auto" />
        </div>
        {p.night && p.step !== 'finishing' && (
          <div className="flex min-w-0 items-center gap-[10px] rounded-[12px] border border-[#e0d6bd] bg-[#fffaf0] p-[8px]">
            <div className="flex h-[44px] w-[44px] shrink-0 flex-col items-center justify-center rounded-[8px] bg-[#161412] leading-none">
              <span className="text-[10px] font-bold uppercase text-[#f3ecdc]">{p.night.day}</span>
              <span className="text-[19px] font-extrabold text-[#f5a60a]">{p.night.date}</span>
            </div>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-extrabold leading-tight">{p.night.name}</p>
              <p className="truncate text-[12px] leading-tight text-[#6b675f]">{p.night.line}</p>
            </div>
          </div>
        )}
        <DialogHeader className="space-y-[4px] text-center sm:text-center">
          <DialogTitle className="text-[20px] font-extrabold text-[#161412]">{p.step === 'code' ? 'Check your email' : p.step === 'finishing' ? 'You’re in' : p.title}</DialogTitle>
          <DialogDescription className="text-[13px] text-[#6b675f]">
            {p.step === 'code' ? <>Type the 8-digit code we sent to <strong className="block text-[#161412] [overflow-wrap:anywhere]">{p.email}</strong></> : p.step === 'finishing' ? (p.questionsNext ? 'A few quick questions next, then back to the event.' : 'Taking you back…') : 'Free, with no password. We email you a code.'}
          </DialogDescription>
        </DialogHeader>

        {p.step === 'email' && (
          <form className="flex flex-col gap-[10px]" noValidate onSubmit={(e) => { e.preventDefault(); p.onSend(); }}>
            {/* Read-only, not disabled, while sending: a disabled field drops the keyboard, and Enter then does nothing after a failed send. */}
            <Input type="email" inputMode="email" autoComplete="email" aria-label="Your email" placeholder="you@example.com" value={p.email} readOnly={p.busy}
              onChange={(e) => p.onEmail(e.target.value)} className={`${FIELD} read-only:opacity-50`} />
            {p.error && <p role="alert" className={BAD}>{p.error}</p>}
            <Button type="submit" className={GOLD} disabled={p.busy}>{p.busy ? 'Sending…' : 'Send my code'}</Button>
            <p className="mx-auto text-center text-[12px] font-semibold text-[#161412]">{p.reason}</p>
            <div className="text-center [&>p]:text-[#6b675f]"><ConsentLine lead="By continuing you agree to our" /></div>
          </form>
        )}

        {p.step === 'code' && (
          <div className="flex min-w-0 flex-col gap-[10px]">
            <CodeBoxes digits={p.digits} onDigits={fix.onDigits} onComplete={fix.onComplete} busy={p.busy || p.locked} bad={!!p.error} shake={false} boxes={p.boxes} colors={COLORS} />
            {p.error && <p role="alert" className={BAD}>{p.error}</p>}
            {p.locked && <Button type="button" className={GOLD} disabled={p.resending || p.wait > 0} onClick={p.onResend}>{p.resending ? 'Sending…' : p.wait > 0 ? `Send a new code in ${p.wait}s` : 'Send a new code'}</Button>}
            {!p.locked && (p.retry || (fix.edited && !(p.error && fix.unchanged))) && <Button type="button" className={GOLD} disabled={p.busy} onClick={() => fix.onComplete(p.digits.join(''))}>{p.busy ? 'Checking…' : 'Try again'}</Button>}
            {!p.locked && <p role="status" className="text-center text-[13px] text-[#6b675f]">{p.busy ? 'Checking code…' : 'Type the code here, so you stay on this page. Can’t see it? Check spam.'}</p>}
            <div className="flex flex-wrap justify-center gap-x-[8px]">
              {!p.locked && <button type="button" className={QUIET} disabled={p.wait > 0 || p.busy || p.resending} onClick={p.onResend}>{p.resending ? 'Sending a new code…' : p.wait > 0 ? `Send again in ${p.wait}s` : 'Send it again'}</button>}
              <button type="button" className={QUIET} onClick={p.onOtherEmail}>Use a different email</button>
            </div>
          </div>
        )}

        {p.step === 'finishing' && <div className="mx-auto my-[12px] h-[32px] w-[32px] animate-spin rounded-full border-[3px] border-[#f5a60a] border-t-transparent" />}
      </DialogContent>
    </Dialog>
  );
}
