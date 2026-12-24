# BRIEF: one cream email box on /auth and My tickets, behind a switch (sign-in doors, PR 1 of 3)
Brief-version: 2
Branch: claude/signin-doors-p1
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Context cap 40%.
Size: 12 files, 1200 lines
Design: the screen file at the end of this brief (owner-approved drawing 2026-12-24).

## Goal
A signed-out visitor on /auth, on any guarded page, or on My tickets sees one cream box: email, 8-digit code, in. No sign-in / sign-up choice. Behind switch VITE_ENABLE_SIGNIN_DOORS (flag signinDoors). Off = exactly today. Look and words only: no new reads, writes or account rules.

## What main lacks
- The switch and the on-page box -- grep: VITE_ENABLE_SIGNIN_DOORS

## Screen file
Create src/components/auth/SignInPanel.tsx from the block at the end, as it is. Do not restyle or reword it. The only allowed change: the logo URL becomes '../../assets/brand/bachata-calendar-logo.png', plus small additions. It only shows things; real data goes in your own file.

## Files
- src/components/auth/SignInPanel.tsx (new, verbatim)
- src/components/auth/SignInDoor.tsx (new: the real data for the panel, driven by src/hooks/useEmailCodeSignIn.ts; reuse what SignInPopup.tsx already does, share rather than copy where it is small)
- src/pages/Auth.tsx, src/modules/tickets/MyTicketsPage.tsx
- src/lib/featureFlags.ts, scripts/flag-expiry.json (flag signinDoors, expiry 2027-01-07)
- tests

## Contract for the two later jobs
SignInDoor is exported and takes at least: place ('page' | 'inline'), title, reason?, hint?, button?, consent?, notice?, returnTo, and the sign-up role / createUser values the caller's create button sends today. Later jobs put it under invite and claim cards. It never chooses a mode itself.

## What to build
1. /auth with the switch on: place="page". Titles by reason: "Enter your email" (plain), "See your tickets" (tickets returnTo), "Open your account" (/account, /app returnTo), "Organiser pages" (organiser returnTo), else "Enter your email". No "Sign in" in titles. Line "Free, with no password. We email you a code." Button "Send my code".
2. Cream on every /auth entry, raffle links included. The callbackError line and the invite-only refusal keep today's words, shown through notice / error.
3. A new email still goes through the existing sign-up questions, then returnTo. A signed-in person who opens /auth passes through as today. Off-site returnTo is dropped as today. Roles stored as today (Auth.tsx around lines 424-435): a returning account's role must not change.
4. My tickets signed out: the box on the page (place="inline", title "See your tickets", under the site header), then the tickets. Other MyTickets states unchanged.
5. An emailed link instead of the code lands on the same return. A reload shows the code step for the same email with nothing re-sent. Back leaves the page as today, no new history entry.
6. acceptTerms and consent recording: exactly as /auth does today.
7. Error words (keep the typed email and code):
   invalid email "Enter a valid email, like name@example.com."
   send fails "We couldn't send the email. Try again."
   rate limit "Too many emails. Wait a minute, then try again."
   refused provider "Sign-up with this email provider is not accepted. Please use another email."
   code check failed "We could not check that code. Please try again."
   offline "No signal. Your email is kept. Try again when you're back online."
   wrong "That code is not right. Check the latest email. N tries left."
   locked "Too many tries. Send a new code to carry on."
   expired "This code has run out. Codes last a few minutes."
8. HTML entities in new JSX; the verbatim file may stay as is if check:mojibake passes.
9. No new first-load request or weight on other pages: check:bundle / perf budgets stay green.

## Traps (from the popup job; fix and test each)
- The hook returns invite_only for ANY 403 on a create attempt: use classifySendKind (src/lib/codeStep.ts) for the refused-provider message.
- The hook saves the code step and never clears it after a good code: call forgetCodeStep().
- auth_code_verified records route "returning": pass the real route so new accounts count as new.
- The hook records no terms consent and sets no pending role keys: do what Auth.tsx does.
- Wrong-code count and send time are read from storage only on mount: restoring a step must not reset the lock.
- Keep today's analytics auth steps on /auth; do not add new trackAuthStep names (SQL allowlist).

## Failure list (test each)
Wrong code; expired code; three wrong = locked; resend inside 60 s; rate limit; send fails; refused provider; offline; double tap on send and verify; reload mid-code; emailed link used after the code; signed in in another tab; storage blocked; off-site returnTo; Enter key and iOS code autofill.

## Six situations
- Signed out: the only case that sees the box.
- No signal: message shown, email and code kept.
- Reload or Back: same email shows the code step, nothing re-sent; no new history entry.
- Second save: double tap sends once, verifies once.
- Account type: landing unchanged for dancer and organiser.
- Off or not loaded: switch off = today's screens; lazy chunk failure = existing retry.

## Do NOT touch
Ticket buying (picker, TicketsBlock, its "Your email" box, CodeBoxes styling), organiser/team/claim doors, EmailCodeProof, invite cards, going copy, useAuth, the Supabase client, migrations, workflows. Never merge or approve. Never run gh api: read files with git.

## Done when
Tests green; tsc, npm run lint, check:mojibake, knip, bundle/perf budgets and every applicable CI job run before the last push; at 390x844 and 320 wide with the switch on nothing spills and the screens match the screen file. One PR from claude/signin-doors-p1, repo PR template including "Verified on real data" (say what was not verified) and Phone QA. Commit subject ends "[worker-done <ticket>]". Report head sha and minutes taken.

## Screen file: src/components/auth/SignInPanel.tsx
```tsx
// The popup box as an on-page piece (no Dialog). It only shows things: what it says and does comes in as props.
import type { MutableRefObject } from 'react';
import { ConsentLine } from '@/components/auth/ConsentLine';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CodeBoxes } from '@/modules/tickets/CodeBoxes';

export type SignInStep = 'email' | 'code' | 'finishing';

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
const logo = new URL('../../src/assets/brand/bachata-calendar-logo.png', import.meta.url).href;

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
            <Input type="email" inputMode="email" autoComplete="email" aria-label="Your email" placeholder="you@example.com" value={p.email} readOnly={p.busy}
              onChange={(e) => p.onEmail(e.target.value)} className={`${FIELD} read-only:opacity-50`} />
            {p.error && <p role="alert" className={BAD}>{p.error}</p>}
            <Button type="submit" className={GOLD} disabled={p.busy}>{p.busy ? 'Sending…' : p.button ?? 'Send my code'}</Button>
            {p.reason && <p className="mx-auto text-center text-[12px] font-semibold text-[#161412]">{p.reason}</p>}
            {p.consent !== false && <div className="text-center [&>p]:text-[#6b675f]"><ConsentLine lead="By continuing you agree to our" /></div>}
          </form>
        )}

        {p.step === 'code' && (
          <div className="flex min-w-0 flex-col gap-[10px]">
            <CodeBoxes digits={p.digits} onDigits={p.onDigits} onComplete={p.onCode} busy={p.busy || p.locked} bad={!!p.error} shake={false} boxes={p.boxes} colors={COLORS} />
            {p.error && <p role="alert" className={BAD}>{p.error}</p>}
            {p.locked && <Button type="button" className={GOLD} disabled={p.resending} onClick={p.onResend}>{p.resending ? 'Sending…' : 'Send a new code'}</Button>}
            {!p.locked && p.retry && <Button type="button" className={GOLD} disabled={p.busy} onClick={() => p.onCode(p.digits.join(''))}>{p.busy ? 'Checking…' : 'Try again'}</Button>}
            {!p.locked && <p role="status" className="text-center text-[13px] text-[#6b675f]">{p.busy ? 'Checking code…' : 'Use the code to stay on this page. Can’t see it? Check spam.'}</p>}
            <div className="flex flex-wrap justify-center gap-x-[8px]">
              {!p.locked && <button type="button" className={QUIET} disabled={p.wait > 0 || p.busy || p.resending} onClick={p.onResend}>{p.resending ? 'Sending a new code…' : p.wait > 0 ? `Send again in ${p.wait}s` : 'Send it again'}</button>}
              <button type="button" className={QUIET} onClick={p.onOtherEmail}>Use a different email</button>
            </div>
          </div>
        )}

        {p.step === 'finishing' && <div className="mx-auto my-[12px] h-[32px] w-[32px] animate-spin rounded-full border-[3px] border-[#f5a60a] border-t-transparent" />}
    </section>
  );
}
```
