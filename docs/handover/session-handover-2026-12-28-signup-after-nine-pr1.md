# Handover: sign-up questions, PR 1 of 3 (PARTIAL)

Branch `claude/signup-after-nine-draw`, PR #3849. Brief: branch `brief/signup-after-nine-pr1`,
`docs/briefs/signup-after-nine-pr1.md` (the sha in the ticket, 106cf19, is the file's blob sha). Stopped at the 30% context rule.

## Done (built, typecheck clean)
- `setup-profile/questionOrder.ts`: the one order (basics, musts, optional), "n things left", the door link
  (`/app/welcome?returnTo=...&ask=1`), `pageComesFirst` moved here. `moreQuestionDraft.ts`: typed answers, in this tab,
  key prefix `da-poster-draft:` so sign-out clears them.
- "Skip" and "Skip the rest" (`MoreQuestions`, `MoreQuestionsFlow`, `skippedQuestions`). Finish with an empty bio = a skip.
- `useMoreQuestions`: optional questions for every member while `dancerSignupPoster` is on; the sign-up flow's own ending
  still asks them of new accounts only (4th argument).
- `OnboardingV3`: `missingOnly` mode asks the missing basics (today's screens), then the rest. On for `ask=1`, or for an
  account older than 24h unless it is a resume, the Dancers page, or on the way to an organiser page.
- Box on both ticket pages (`tickets/useThingsLeft.ts`, `ProfileBox`). Home link: `home/poster/FinishLink.tsx`.
- `DancerAppRoutes.tsx` (not in the brief's file list): Layout C sent anyone with the basics done from /app/tickets to Home,
  so the drawn "older member" box could never show. The route now opens; `TicketsScreen` goes to Home itself when nothing is left.

## Tests
New: `questionOrder.table.test.ts`, `screens/__tests__/questionDoors.test.tsx` (each door x basics / musts / optional /
nothing / failed read, reload, Back, skip then sign out and in). Changed because the behaviour changed: "Not now" is "Skip";
the box has new words and is absent for view-only; the Start link carries `ask=1`; `posterTicketsRoute` (the hop to Home moved
into the screen); `FinishProfile` fed the server list in an order the server never sends.

## Real data (read-only counts, 2026-12-28, 426 profiles)
Older than 24h, 411: basics done 177 (156 with 1 to 4 musts left, 21 with none); photo plus 1 to 3 musts 53;
other basics missing 181. Newer, 15. Nobody lacks only the photo. WhatsApp is listed for 146.

## Open
1. `npm run test:unit` in full: NOT run after the last edits (only the touched folders were). Lint chain, `check:images`
   with AUDIT_STRICT=1, build and bundle budgets: NOT run.
2. `check:dancer-area-isolation` is RED, 10 lines: the 7 drawing files under `prototype/signup-after-nine/`, and 3 new files
   in `src/modules/setup-profile/`. The guard's rules were not changed. Decide: owner-approved seam, or move the files.
3. Browser walk at 390x844 and 320, screenshots of the box and both question kinds against the reference pictures: NOT done.
4. One `/code-review` round (screens with saves): NOT done.
5. PR title, body (both required sections) and preview URL: NOT done. `gh pr edit` was not tried.
6. Known limits to tell the owner: an older member missing ONLY the photo (plus musts) who opens `/finish-profile` goes to the
   photo screen, then on, and meets the musts at the next door; an older member with an unfinished profile who signs in without
   the resume switch now gets the new order too; the "Skip" wording also shows with `dancerSignupPoster` off.

## Next
Do Open 1 to 5 in that order, fix what they find, then finish with the ticket's done signal.
