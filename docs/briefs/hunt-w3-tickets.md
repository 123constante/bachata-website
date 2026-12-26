Branch: claude/hunt-w3-tickets
Size: 14 files, 700 lines
Brief-version: 2
Design: none (bug fixes; screens keep their current look)

# WEBSITE: hunt wave 3 checkout return, promo code, code boxes and the remembered going tap (B26, B33, B37, B38, B39, B40)

Fix every bug below at its cause. Each bug needs a test that fails before the fix and passes after it. One commit per bug.

Rules: reuse before new code. No layout or look change beyond what a bug names; if a fix needs a new screen, step or visible element that is not described, do not build it and say so in the PR body. No database change: where a fix says "admin repo", do the website half only and name the rest in the PR body. Typed input is never lost. HTML entities in JSX. Calendar files are off limits. You may add test files. If the file cap is not enough, fix the bug inside the listed files and name the rest in the PR body.

Inventory first: before editing, list every screen and save you will touch (INVENTORY.md section in the PR body) with a coverage count.

## What main lacks
- changed: B26 is fixed -- grep: hunt_w3_b26_fixed
- changed: B33 is fixed -- grep: hunt_w3_b33_fixed
- changed: B37 is fixed -- grep: hunt_w3_b37_fixed
- changed: B38 is fixed -- grep: hunt_w3_b38_fixed
- changed: B39 is fixed -- grep: hunt_w3_b39_fixed
- changed: B40 is fixed -- grep: hunt_w3_b40_fixed

## Files
- `src/modules/going/goingIntent.ts`
- `src/modules/event-page/bento/BentoPage.tsx`
- `src/pages/FestivalDetail.tsx`
- `src/modules/tickets/TicketPickerB1.tsx`
- `src/modules/tickets/TicketsBlock.tsx`
- `src/modules/tickets/ticketCheckoutModel.ts`
- `src/modules/tickets/pickerModel.ts`
- `src/modules/tickets/CodeBoxes.tsx`
- `src/modules/organiser/shared/components/EmailCodeProof.tsx`
- `src/modules/organiser/home/onboarding/onboardingModel.ts`
- `src/components/auth/SignInBox.tsx`
- `src/components/auth/SignInPanel.tsx`

- tests beside the files above (new)

## Bugs
### B26 The remembered I'm going tap is dropped silently if the check after sign-in fails
- Where: `src/modules/going/goingIntent.ts:239` (event-going) - CONFIRMED
- What the person sees: A new dancer taps I'm going, signs in, comes back, and is not marked as going. Nothing tells them, so they think they are on the list.
- How it happens: A signed-out dancer taps I'm going and signs in. On return the page fetches a fresh profile completion. A short network drop or a server error makes that fetch fail after its retry. The catch marks the phase 'done', so the save never runs on this page view, with no message and no retry button.
- Proof: src/modules/going/goingIntent.ts: the post-sign-in profile check ends with `.catch(() => end('done'))`, and in 'done' the step is 'none', so nothing is saved or said on that visit; fetchProfileCompletion throws on RPC error. Correction to the finding: the intent is not cleared on this path, so a reload or revisit within its lifetime retries it. It is cleared on the separate 'refused' path after a failed save, which also catches network errors, although that save error is shown in the box.
- Long-term fix: Root cause: the intent state machine treats 'could not check or save' the same as 'finished'. Add a failed phase distinct from done and refused: keep the stored intent, show the going box error with Try again, and retry on reconnect or focus. Clear the intent only on success or a server answer that really refuses (profile unfinished, event closed). Fix it in the shared goingIntent.ts so both callers (RsvpBlock and FestivalHubSignIn) get it. Guard: extend goingIntent.test.tsx with a table of check and save outcomes x {network, server refusal} asserting intent kept or cleared and visible words.

### B33 Cancelling on Stripe returns the buyer to the event page with the ticket sheet closed and no message
- Where: `src/modules/event-page/bento/BentoPage.tsx:231` (tickets-checkout) - CONFIRMED
- What the person sees: A buyer who backs out of payment gets no word that they were not charged, and their basket is not visible. If they open tickets again, the 'Payment cancelled' note shows, and it shows again after every reload because the address keeps the marker.
- How it happens: The buyer picks tickets, goes to Stripe and taps Stripe's back arrow. Stripe opens cancel_url, /event/<id>?tickets=cancelled. That is a fresh page load, so ticketsOpen is false and the picker, the only live reader of the marker, is not mounted. The buyer sees the plain event page. The same happens on the festival page. The live picker never removes the marker, so reloading the page, or opening a link copied from the address bar, and then opening tickets shows 'Payment cancelled. You weren't charged.' to someone who cancelled nothing.
- Proof: BentoPage.tsx:231 starts ticketsOpen as false, and the only setter to true is onOpenTickets (:1040). :933 mounts EventTicketsPage only when it is open. FestivalDetail.tsx:2570/2582/4140 does the same. So on return from Stripe with the cancel parameter the ticket sheet is not reopened, and the hold release (useReleaseOnReturn, called only at TicketPickerB1.tsx:201 and TicketsBlock.tsx:178) does not run until the person taps tickets again. Only TicketsBlock (:194-199) removes the parameter and forgets the order ref; TicketPickerB1 does neither. The live bundle has publicTicketing, ticketPickerB1 and ticketCodeStep all on. Recent #3649 added the release inside the sheet only.
- Long-term fix: Root cause: return-from-checkout handling lives inside a component that is not mounted on return. Move it into one page-level hook (read CANCELLED_PARAM, release the hold, forget the order ref, strip the parameter, open the sheet) and call it from BentoPage and FestivalDetail; delete the copies in TicketsBlock and TicketPickerB1. cancelReturnPath (ticketCheckoutModel.ts:299) and pickerModel.ts:207 stay the only URL builders. Guard: render test for both pages loaded with the cancel parameter, asserting one release call, sheet open and parameter gone.

### B37 Links with ?code= no longer fill in the discount code on the live picker
- Where: `src/modules/tickets/TicketPickerB1.tsx:103` (tickets-checkout) - CONFIRMED
- What the person sees: A dancer who follows a promoter's link with a code in it sees an empty code box, gets no hint that a code exists, and may pay full price.
- How it happens: An organiser shares /event/<id>?code=SUMMER10, the documented link form. The dancer opens tickets. The live picker starts the code field empty and never reads the address, so the code is silently ignored. I found no screen in the site that builds these links, so this affects links written by hand from the documented form.
- Proof: ticketPickerB1 is true in the live bundle and EventTicketsPage renders TicketPickerB1 when it is on. TicketPickerB1.tsx:103 starts the code with useState(''); codeFromSearch is used only by promo.ts and TicketsBlock. docs/ticketing/golive-walk-checklist.md E2 says ?code= pre-fills. No screen in the repo builds ?code= links today, so only hand-made links are affected.
- Long-term fix: Root cause: the new picker was built beside the old block and did not carry over its URL contract. Put the initial code in one shared hook (usePromoCode, seeded from codeFromSearch) used by TicketPickerB1 and TicketsBlock, and keep the parameter through any redirect to the tickets page. Guard: one test run against both pickers with ?code=.

### B38 Messages tell buyers their tickets are held for about 30 minutes, but the hold is 15 minutes
- Where: `src/modules/tickets/ticketCheckoutModel.ts:356` (tickets-checkout) - CONFIRMED
- What the person sees: A buyer stopped by the request limit is told to wait about twice as long as needed, and may give up on tickets they could already buy.
- How it happens: A buyer opens and leaves checkout several times and reaches the limit. The message says cancelled tickets are held for about 30 minutes. The server gives held tickets back after 15 minutes, or straight away when the buyer's return from Stripe releases them.
- Proof: ticketCheckoutModel.ts:356 RATE_HELD says tickets are held for about 30 minutes (used at :365 and :402). Prod ticket_checkout_reserve uses interval '15 minutes', the ticket-hold-sweep cron runs every minute, and orders since 2026-11-20 average a 15 minute hold. The 32 minutes in the code comment is the Stripe session expiry, not the hold.
- Long-term fix: Root cause: the hold length is restated by hand in website copy. Have the server return hold_expires_at or retry_after with the rate_limited answer (admin repo: the reserve function and ticketingHandlers) and build the sentence from it. Until then use one HOLD_MINUTES constant with a contract check against the interval in the reserve function body.

### B39 Correcting one of two wrong code digits auto-submits a still-wrong code and burns another of three tries
- Where: `src/modules/tickets/CodeBoxes.tsx:44` (signin) - CONFIRMED
- What the person sees: Someone who swapped two digits is locked out of the code step while fixing the slip, and has to wait for another email.
- How it happens: Sign-in door or popup, code is 12345678, person types 12435678 and it is refused. All 8 digits stay in the boxes. They tap box 3 and type 3. Every box is still full, so 12335678 is submitted at once, the boxes are disabled, and try 2 of 3 is gone. One more slip locks the step.
- Proof: CodeBoxes.tsx:43-44 calls onComplete whenever all boxes are filled after any single-digit edit. useEmailCodeSignIn keeps the typed digits after a wrong code, MAX_WRONG_CODES is 3, and line 239 blocks only an identical refused code (when skipRefusedCode). So fixing two wrong digits one at a time submits an intermediate code and burns an attempt. SignInBox.tsx:98 and SignInPanel.tsx:104 keep digits; AccountLinkPanel.tsx:175 and TicketPickerB1.tsx:685 clear them. Code trace only, not walked.
- Long-term fix: Root cause: CodeBoxes treats 'all boxes full' as 'user finished', including while correcting. Fix once in CodeBoxes or the shared hook: either auto-submit only when the last empty box becomes filled (or on paste/autofill) and let edits of a full code go through the Try/Check button, or clear the digits after a refused code everywhere. All users: SignInBox, SignInPanel (SignInDoor, SignInPopup), AccountLinkPanel, TicketPickerB1. Note the panels must then show a submit button after an edit (today only for the 'unchecked' fault). Guard: component test that changing one digit of a refused code does not call onComplete.

### B40 Emailed-code box used by claim and organiser pages reopens Resend after 30 s while the server refuses until 60 s
- Where: `src/modules/organiser/shared/components/EmailCodeProof.tsx:31` (signin) - CONFIRMED
- What the person sees: An organiser or teacher waiting for a code taps a live Resend button and gets a generic failure, again and again, with no hint that waiting is the answer.
- How it happens: On an organiser's claim card, the front door or /claim/<token>, the code is slow to arrive. At 30 s Resend becomes live. The person taps it at 35 s; the server's 60 s interval refuses. They read 'We could not send the code. Please try again in a moment.' No countdown starts, so every tap until 60 s fails the same way.
- Proof: modules/organiser/shared/components/EmailCodeProof.tsx:31 sets RESEND_COOLDOWN_SECONDS = 30 (applied at :116-117), while lib/auth-otp-routing.ts:23 sets 60 with a comment that a shorter cooldown only offers a button that fails. The send error path (:103-111) has no rate-limit branch and shows the generic 'We could not send the code'. modules/organiser/home/onboarding/onboardingModel.ts:45 has a second private 30. modules/tickets/pickerModel.ts:68 hard-codes 60; JoinPage and useEmailCodeSignIn use the shared constant. The server limit itself was not exercised.
- Long-term fix: Delete the local constants in EmailCodeProof.tsx, onboardingModel.ts and pickerModel.ts and import OTP_RESEND_COOLDOWN_SECONDS. In EmailCodeProof map a rate-limited send with isOtpRateLimitedError / OTP_RATE_LIMITED_MESSAGE and restart the countdown, as useEmailCodeSignIn does; every caller of EmailCodeProof (SelfSignupPage, doors screens and others) inherits it. No migration. Guard: a source test that fails on any other resend/cooldown numeric constant outside auth-otp-routing.ts.

## Six situations
- Signed out: each fixed screen behaves as before unless the bug is about signing in.
- No signal: a failed read or send says so with a retry, never shown as empty, saved or the person&rsquo;s mistake.
- Reload or Back: no saved or typed state is lost; pending sign-in work runs once.
- Second save: a second tap while sending is ignored and is not reported as a failure.
- Account type: unchanged unless the bug names one.
- Off or not loaded: a part that fails to load shows the failed state with a retry.

## Done when
- A new test per bug fails before the fix and passes after it.
- `npm run test:unit`, `npm run lint` and typecheck (tests included) pass.
- The PR body says for each bug: fixed, or what is left and why.
- Push once. Never merge, approve or deploy. Never run `gh api`.
