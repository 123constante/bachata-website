# Brief: teacher way in, part 2 of 2: questions, finished page, undo (website)

Repo 123constante/bachata-website, branch `claude/teacher-way-in-finish`, from fresh origin/main (part 1, PR #3809, must be in it: check for `src/modules/teacher-way-in/` first and stop if it is missing). One branch = one PR.

Model: opus

## Why (owner, 2026-12-27: "build this")
After claiming a page (or proving an email when not listed) a teacher answers a few questions, gets a dancer profile in the same go, and ends on a finished page to share. The approved drawing is FROZEN.

## Start
The drawing is on branch `claude/teacher-way-in-draw`: `prototype/teacher-way-in/` (screens `views/Journey.tsx`, order and states `main.tsx`). Part 1 already copied `Journey.tsx` into `src/modules/teacher-way-in/views/`. Use those screens; do not restyle or reword them.

## Inventory first
Before code, write `docs/design/teacher-way-in/INVENTORY.md`: a coverage table of every drawn screen and state after the email step, and where each one lives in your build.

## Database (live on prod; signatures and refusal codes: `docs/handover/teacher-claim-db-pr-body.md` on main of 123constante/bachata-admin)
`unclaim_my_claim_v1(p_claim_id)`, `ensure_my_teaching_role_v2(p_not_me)`, `admin_teacher_claim_v1(p_claim_id)`, `admin_undo_teacher_claim_v1(p_claim_id)`. No migrations in this repo. Add missing types the way part 1's `api.ts` does.

## Build
1. Route `/teach/questions` (flag `teacherWayIn`; off = not found). It reads `sessionStorage['teach.draft']` (`draft.ts`). No draft or signed out = go to `/teach`.
2. Order, teacher first: not listed only: name, then city if none is known; years teaching; styles; private lessons. Then the dancer questions, which are the LIVE sign-up steps (`PosterSteps`: lead or follow, years, partner, face photo), pre-filled and skipping what is already saved. Name, city and photo are asked once and used for both profiles. Face photo is compulsory, exactly as live sign-up does it today.
3. Saving: use the write paths the teacher editor and the sign-up already use. A claimed page keeps its listed name, and a skipped answer never overwrites a saved value. Not listed: `ensure_my_teaching_role_v2(false)`; on `possible_duplicate` offer that page (`/teach` at "is this you?"), and "not me" calls it with `true`. Teacher role switched off = the drawn "Nearly there" with "Message us". The teacher pick is saved so the dashboard switch shows Teacher.
4. Finished page: share = the public teacher link (Web Share, else copy, "Link copied"). "See my page" opens it. "Not me? Undo this" only after a claim: `unclaim_my_claim_v1`, then back to `/teach` find yourself; `too_late` gets a plain line with "Message us". Clear the draft when the journey ends.
5. Page `/teacher-claim/undo/:id` (works with the flag off: the owner email links to it). Signed out = sign in and come back. States as drawn: ask, done, already undone, not admin. `not_found` = plain line. Undo runs only on the button, never on load.
6. "Page taken" words box (`ToldUs`): send the typed words with the report through `report_teacher_page_taken_v2(p_profile_id, p_words)`. That function ships separately in the admin repo before the flag goes on; code against it, and on any error keep the typed words and show Retry.
7. Sign-up fixes on the shared steps, only where these screens use them: P773 (city search finds Scotland, Wales, NI towns, Croydon, Watford, matches inside a name, and has a way past), P774 (say a face photo and questions are coming, and who sees photo, name and city), P776 (phone Back goes one step and never leaves; resume keeps the partner question; partner not asked again after No), P777 (years list, second partner form, wrong error advice, old code wording, empty styles list has Retry). If one needs a change outside the shared steps, leave it and say so in the PR.

## Tests
Flag off: `/teach/questions` not found, sign-up unchanged apart from the fixes in 7. No draft = back to `/teach`. Teacher questions come before dancer questions. Skip writes nothing. Claimed name is never overwritten. Second tap or reload saves once. Every error keeps typed input, answers survive reload, phone Back goes one step. "Not me" success, `too_late`. Undo page: each state, no call to undo before the tap.

## Gates
Every CI job green, unit tests, `tsc`, hook lint (`node scripts/check-hook-lint.mjs origin/main`), no sideways spill at 320 wide, screens match the drawing at 390x844. PR body from the template with Verified / Not verified. Leave the PR unmerged.

Brief-version: 2
Size: 15 files, 1500 lines

## Files
- src/modules/teacher-way-in/TeachQuestionsPage.tsx
- src/modules/teacher-way-in/UndoClaimPage.tsx
- src/modules/teacher-way-in/questionsState.ts
- src/modules/teacher-way-in/TeachPage.tsx
- src/modules/teacher-way-in/api.ts
- src/modules/teacher-way-in/draft.ts
- src/modules/teacher-way-in/paths.ts
- src/modules/teacher-way-in/words.ts
- src/components/AnimatedRoutes.tsx
- src/modules/dancer-app/screens/onboarding/PosterSteps.tsx
- docs/design/teacher-way-in/INVENTORY.md

## Six situations
- Signed out: `/teach/questions` goes to `/teach`; undo page asks to sign in and returns.
- No signal: stay on the step, plain message and Retry, nothing typed is lost.
- Reload or Back: same step with answers kept; Back goes one step, never off the site.
- Second save: same answers again is a success with no duplicate; buttons disabled while busy.
- Account type: new, existing dancer (dancer questions already answered are skipped), organiser and already-linked handled; admin only for the undo page.
- Off or not loaded: flag off = no questions route; undo page still works.

## What main lacks
- Main has no `/teach/questions` route, no finished page and no `/teacher-claim/undo/:id` page. -- grep: teacher-claim/undo
