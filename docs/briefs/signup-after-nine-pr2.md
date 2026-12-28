# WEBSITE: ask the missing questions at sign-in, two Home/Start fixes (last PR, P775 + P770)

Branch: claude/signup-after-nine-signin
Base: main
Size: 9 files, 350 lines
Brief-version: 2

Owner clicked "Build this" 2026-12-28. PR 1 (website#3849, merged) built the order, the questions, the ticket box and Home "Finish". Read `src/modules/setup-profile/{questionOrder.ts,useMoreQuestions.ts}` and `onboarding/OnboardingV3.tsx` first: `questionsHref` / `ask=1` is the existing door into "missing basics, then every other question left". Reuse it; do not build a second one.

## Rule
Everyone is asked every unanswered profile question: the 4 basics, then the musts (no skip), then the optional ones with "Skip" and "Skip the rest". Never ask an answered question.

## Do
1. Sign-in ask. After a real sign-in (the `AuthCallback.tsx` end point, `lib/resumeOnSignIn.ts`), a member with 4 basics done and a must or a not-yet-skipped optional question left is sent through the questions, then on to where they were going. A member who is already signed in is never interrupted.
2. Never interrupt: ticket pages (`/app/tickets`, `/account/my-tickets`, `/t`), doors, raffle win / claim, invite links, organiser and teacher destinations (`pageComesFirst`), password reset. Read every destination `resumeSkips` / `toTickets` know and table-test each.
3. A member with basics missing keeps today's bring-back ("Not now" and all), then continues into the same order, optional questions included, also when the account is older than 24h.
4. First sign-in of a new account that already has the 4 basics: same ask. New accounts that start at step 1 are unchanged (PR 1 already asks them; add a test that proves step 9 ends in musts, then optional, then "You're in!").
5. Opened from "Start" or "Finish" (`ask=1`) and the question read fails or times out: today the person is silently sent on. Show the standard error with "Try again" and a way back. The sign-in ask and the step-9 ending keep carrying on silently.
6. Home (`PosterHomePlain.tsx`): the "Next:" line must name the same thing "Finish" opens first (same read and order as `FinishLink.tsx`, one shared copy). Read pending or failed: today's line.

No new switch (undo = revert). `flags.dancerSignupPoster` off = unchanged. No database change, no new stored data (skips stay on the device). No new screens and no look change.
Never run `gh api`. No `@` mentions in PR text.

## Files
src/pages/AuthCallback.tsx
src/lib/resumeOnSignIn.ts
src/modules/dancer-app/screens/onboarding/{OnboardingV3.tsx,BeforeLeaving.tsx,MoreBeforeLeaving.tsx}
src/modules/dancer-app/screens/home/poster/{PosterHomePlain.tsx,FinishLink.tsx}
src/modules/setup-profile/{useMoreQuestions.ts,questionOrder.ts}
tests beside them; `scripts/dancer-area-isolation-allowlist.json` only if `check:dancer-area-isolation` names a new line.

## Six situations (build and test each; the reviewer ticks each)
- Signed out: nothing asked.
- No signal: at sign-in, a failed or slow read (6s cap) goes to the destination; a typed answer stays typed and says it could not save.
- Reload or Back: saved answers stay, resumes at the first missing question, Back never traps and never re-opens the sign-in callback.
- Second save: buttons locked while saving; one sign-in asks once.
- Account type: admin view-only is asked nothing; organiser and teacher branches first.
- Off or not loaded: flag off = today's behaviour; nothing is asked before the read succeeds.

## Done when
- Table test: every sign-in destination against each missing set (basics missing, musts only, optional only, nothing, failed read).
- "Skip the rest", sign out, sign in on the same device: no optional question returns (test).
- Nothing spills sideways at 320 wide.
- Before the last push run lint, typecheck (test files too), unit tests, `check:images` with AUDIT_STRICT=1, build and the other CI steps that apply. PR body from the template with "Verified on real data" (or an honest "Not verified").
- PR title: `feat(signup): ask the missing questions at sign-in`.

## What main lacks
- changes: the sign-in ask for members with a must or optional question left -- grep: askAtSignIn
