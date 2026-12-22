# HANDOVER: organiser consent, organiser-first landing, stale Resend (P563, P488, P533)

Branch `claude/organiser-consent-routing` from origin/main a603c37. Ticket dt_fe60122c3625.
Inventory: [organiser-consent-routing-inventory.md](organiser-consent-routing-inventory.md).

## Fix round 1 (PR 3560, ticket dt_e5eabc434516)
- A closed invite no longer shows its held link (`resendClosedDropsHeld`, useR4Jobs.ts). 3 new tests fail without it.
- The poster change (OnboardingV3.tsx and posterOrganiserFirst.test.tsx) is taken out: it ships in its own PR
  (`check:dancer-area-isolation`). The removed code is in commit 47e78b2.
- **Until that PR ships:** with `dancerSignupPoster` on, a poster sign-up ticking Organiser + Teacher/DJ (no seat)
  now ends on the dancer default, not the Teacher/DJ area, because the shared rule returns `todays` for Organiser.
  Ship the poster PR with or straight after this one.

## Flag sweep
- Keep `acceptTerms()` running for every sign-in on the AuthCallback poster path (`flags.dancerSignupPoster`), or
  emailed-link sign-ups that abandon Finish get no record.
- A Resend that fails on the network may have reached the server, and the app cannot tell.

## PR
#3560. This worker could not read or edit its description (`gh pr` is refused and `gh api` is forbidden).
**Needs owner/orchestrator:** replace the description of #3560 with the body at the bottom of this file
(it passes both PR body checks, exit 0).

## How the emailed-link proof path is covered (P563)
EmailCodeProof sends the link to `/auth/callback?returnTo=/start-organiser` with no `mode`. While
`flags.dancerSignupPoster` is on, AuthCallback's own consent save DOES run on that link (AuthCallback.tsx:368).
With the flag off it does not. On the "Email me a code" tap, /start-organiser
writes `start_organiser_terms_seen_v1` = {address, time} to localStorage. A new tab opened from the email shares it.
When the person is back on /start-organiser signed in, a mount effect reads it. If it matches the signed-in address and
is under a day old, the effect spends it and calls acceptTerms. The typed code uses the same function from `onProven`.
Tests: `startOrganiserTerms.test.tsx` "emailed link path" (recorded once, never twice; signed in with no mark;
another address, mark kept for the right one; over a day; 70 minutes later).
Gap (flag off only): a link opened in a DIFFERENT browser records nothing. The brief says "a person who did not see
the line gets no record", and that browser never showed it. With the flag on, AuthCallback records it.

## Coverage against the inventory (21 items)
- A1-A9 (P563): 9/9. Line copy and links (A2/A5), typed code (A6), link (A7/A8), wrong code (A9), save fails, throws,
  times out or is already accepted (A1).
- B1-B5 (P488): 5/5. Rule (B1), AuthCallback normal path (B2, RoleIntent matrix), fallback (B3, AuthCallbackFallback),
  label (B5). B4 (poster) moved to its own PR.
- C1-C7 (P533): 7/7. C1, C3, C5, C6 and C4 in r4ResendSuperseded.test.tsx, plus timeout-then-fail; C2 and C7 in the
  existing r4HomeJobsFixes.test.tsx.

## FAILURE LIST
- consent save fails or times out, the person still moves on: tested (error, throw, never answers)
- already accepted, no error: tested
- wrong code typed, no consent record: tested
- Organiser only / Organiser+DJ: tested (callback fallback, RoleIntent matrix)
- Teacher only unchanged: tested (RoleIntent matrix, fallback)
- newer Resend fails after the older reply was held back, the person can still resend: tested

## Verified
- tsc run on 72c97ba: 0 errors in branch files (0 errors overall)
- vitest: self-signup, p3/r4, src/pages/__tests__, dancer-app onboarding, src/lib: 263 files, 6318 passed, 2 skipped
- new tests fail without their fix: consent 4, routing 27, resend 3 (round 0) and 3 closed-invite (round 1)
- check-knip PASS (baseline 557); check:mojibake clean; dancer-area-isolation OK; integrity-guard ok
- `npm run lint`: 32 of 40 links pass; the other 8 exit 1 on origin/main a603c37 too, with identical output
- /code-review low on round 1: one finding, the ship-order gap above
- round 0: browser walk at 390x844 and 320x844 of the /start-organiser email step; prod shape survey (in the PR body)

## Not verified
- PR checks per job and the preview URL: not readable from this session
- `npm run build`, e2e smoke/P3 gates, perf budgets and pre-ship were not run locally
- a real email and code round trip; a real Resend refused as closed

## Next steps
1. Update the PR description, then check CI on #3560.
2. Ship the poster PR with or straight after #3560.
3. Ricky's phone test: /start-organiser sign-up with a new address, then check member_consents for the account.

---
## PR body
## Summary
Three fixes from brief `BRIEF-organiser-consent-routing-resend.md` (P563, P488, P533), plus fix round 1.

**Ship order:** the poster half of P488 is now its own PR (`check:dancer-area-isolation`). Until it merges, a poster sign-up ticking Organiser + Teacher/DJ (no seat) ends on the dancer default instead of the Teacher/DJ area.

- **P563 `startOrganiserTerms`**: the /start-organiser email step shows the Auth.tsx clickwrap line (same words and links). Tapping "Email me a code" marks (localStorage, address + time) that this browser showed the line to that address. Once the email is proven, `acceptTerms()` runs, never awaited and never throwing. Proof can be the typed code (`onProven`) or the emailed link coming back to /start-organiser signed in (mount effect). No mark, another address, or a mark over a day old means no record from this page (while `dancerSignupPoster` is on, AuthCallback also records on the emailed link).
- **P488 `signupIntentOrganiser`**: `signupIntentLanding` returns `todays` when the roles include organiser. Callers traced: AuthCallback's normal path already passes the organiser setup. AuthCallback's signed-in fallback passed `/`; it now passes the organiser setup for an organiser sign-up.
- **P533 `resendSuperseded`**: if a newer Resend for the same invite is still unanswered, an older reply is held back and not shown. A newer reply drops it. If every newer send fails, the held reply is shown, with no error line over it, and Resend still works. If the newer send is refused because the invite is closed, no older link is shown; the closed line shows and the waiting list is re-read.

Test changed: `AuthCallbackRoleIntent.test.tsx`'s written-out rule said Organiser+Teacher (no seat) goes to `/account/t`. The owner has since chosen organiser setup first (P488), so the rule now keeps today's landing for an Organiser tick. Organiser only, Organiser+DJ and all four roles were added to the role sets.

Review (one round, /code-review medium) found 6 points. 4 are fixed:
- the mark is kept for the right address;
- the mark lasts a day, so a resend from the code step still counts;
- no error line shows over a released link;
- the fallback uses the organiser sign-up check.

1 is left, with its reason:
- (a) A newer send that hangs forever keeps the older reply held. The person can still Resend, and that reply shows.

## Verified on real data
- Shapes surveyed: prod read-only counts. account_role_intent role combos: dancer 137, dancer+organiser 6, dancer+organiser+teacher 6, all four 4, dj+organiser 1, dancer+dj+organiser 1, teacher 3, dancer+teacher 2, dancer+dj 1, dancer+dj+teacher 1. That makes 12 accounts with Organiser plus Teacher/DJ, the ones P488 moves. member_consents: terms_privacy:2026-10-16 175. Accounts with Organiser intent and no terms record: 7 (P563's gap).
- Checks run: vitest on self-signup, p3/r4, src/pages/__tests__, dancer-app onboarding and src/lib (263 files, 6318 passed, 2 skipped). New tests fail without their fix: consent 4, routing 27, resend 6. tsc 0 errors. check-knip PASS (557 = baseline). check:mojibake and dancer-area-isolation clean. npm run lint: 8 links fail, the same as on main.
- NOT verified: a real email link and code round trip on a deployment; a real Resend RPC timing out or refused as closed; e2e gates and build not run locally; Vercel preview URL not collected.

## Phone QA
- Sizes checked: 390x844 and 320x844, /start-organiser email step, local vite with the flag RPC stubbed on
- Walked: email step with the new consent line; nothing spills sideways (scrollWidth 390/390 and 320/320); the Terms and Privacy links are underlined, 13px muted, above "Email me a code"
- Not verified: the code step and the who step on a phone; the Resend sheet order on a phone

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiEpUugmCiaRAZSFUfT
https://claude.ai/code/session_01WoGkiAYxtpHaG5vPNnAPWa
