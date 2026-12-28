# WEBSITE: ask every profile question (PR 1 of 3, P775 + P770)

Branch: claude/signup-after-nine-draw (build on top of it, push to it; its draw PR #3849 becomes the build PR)
Fix-of: #3849
Base: main

Owner clicked "Build this" 2026-12-28 on the drawing in `prototype/signup-after-nine/`.

## Rule being built
Everyone is asked every unanswered profile question, in this order: the 4 basics (name, city, lead or follow, photo), then the musts with no skip (the server's list), then the optional ones with "Skip" and "Skip the rest". Never ask an answered question.

## PR 1 does (PR 2 = new sign-ups, PR 3 = sign-in ask: NOT yours)
1. One pure function: server missing list plus skipped list in, ordered questions out. Table-test it.
2. "Skip the rest" on optional screens: remembers EVERY remaining optional question (`setup-profile/skippedQuestions.ts`, device only) and ends the questions. "Not now" becomes "Skip".
3. Empty bio "Finish" is remembered as a skip.
4. Typed answers on the questions survive reload and Back (follow the `onboarding/posterDraft.ts` pattern: keyed by account and question, cleared only on a successful save).
5. Ticket box on BOTH `dancer-app/screens/tickets/TicketsScreen.tsx` (ProfileBox) and `tickets/MyTicketsPage.tsx`: title "<n> things left" ("1 thing left"), body = the first missing question's title, Start opens the questions and returns to the page it came from. n counts basics and musts only. The box shows while any basic OR must is missing (today it hides once the 4 basics are done). Ticket and QR stay above it. No question opens by itself on a ticket page. Name from payment stays prefilled, never saved without a tap.
   - Only the photo missing (no musts): today's photo card stays. Photo plus musts missing: the box, photo first.
   - Lead/follow card stays above the box when lead/follow is missing; the count updates after the tap.
   - Failed or pending read: no box.
6. Home "Finish profile" / "Finish" (PosterHomePlain, PosterHome) opens the same questions and returns Home. Nothing missing = the link goes where it goes today. Nothing opens by itself.
7. `/finish-profile` uses the same order and gains "Skip the rest".
8. Members older than 24h get the optional questions when they come in through 5, 6 or 7 (today `useMoreQuestions.ts` gives extras to new accounts only). Skips are read for every member.
9. Organiser and teacher branches, `asksRequiredOnly` (Dancers page: basics and musts only) and `pageComesFirst` are unchanged.

## Look
Build from the drawn files, do not restyle:
- `prototype/signup-after-nine/MoreQuestions.tsx` is the real `setup-profile/MoreQuestions.tsx` plus `onSkipRest`. Move exactly that change into the real file.
- `prototype/signup-after-nine/TicketQuestionBox.tsx` `QuestionBox` is the box markup. Use it in the real ProfileBox.
- Spec (exact CSS, sizes, text) and reference pictures: branch `brief/signup-after-nine-pr1`, folder `docs/briefs/signup-after-nine-spec/`. The black case bar and yellow note in them belong to the drawing only.
- If a screen cannot match, stop and say so in a PR comment.

No new switch (undo = revert). `flags.dancerSignupPoster` off = unchanged. No database change.
Never run `gh api`. No `@` mentions in PR text.

## Files
src/modules/setup-profile/{MoreQuestions.tsx,MoreQuestionsFlow.tsx,useMoreQuestions.ts,skippedQuestions.ts} plus one new pure module and a draft module there
src/modules/dancer-app/screens/tickets/TicketsScreen.tsx
src/modules/tickets/MyTicketsPage.tsx
src/modules/dancer-app/screens/home/poster/{PosterHomePlain.tsx,PosterHome.tsx}
src/modules/dancer-app/screens/onboarding/{MoreBeforeLeaving.tsx,OnboardingV3.tsx} only if needed
src/pages/FinishProfile.tsx
src/lib/profileCompletion.ts only if needed
tests beside them
Do NOT touch AuthCallback.tsx (PR 3).

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: no box, nothing asked.
- No signal: the answer stays typed, the screen says it could not save; a failed read means no box and nothing asked.
- Reload or Back: saved answers stay, typed answer restored, resumes at the first missing question; Back never traps.
- Second save: Continue, Skip and Skip the rest are locked while saving.
- Account type: WhatsApp only where the server lists it; organiser and teacher branches first; admin view-only sees no box and is asked nothing.
- Off or not loaded: ticket shows first; box appears only once the read succeeds; 6s cap on the read then not asked.

## Done when
- Every entry door here (tickets box, My tickets box, Home, /finish-profile) is tested against each kind of missing set (basics missing, musts only, optional only, nothing), with reload and Back.
- "Skip the rest", sign out, sign in on the same device: no optional question returns (test).
- Nothing spills sideways at 320 wide; screenshots at 390x844 and 320 of box and both question kinds in the PR, compared with the reference pictures.
- Before the last push run lint, typecheck, unit tests, `check:images` with AUDIT_STRICT=1, and the other CI steps that apply. PR body from the template with "Verified on real data" (or an honest "Not verified").
- PR title: `feat(signup): ask every profile question, ticket box and Home Finish (PR 1 of 3)`.
