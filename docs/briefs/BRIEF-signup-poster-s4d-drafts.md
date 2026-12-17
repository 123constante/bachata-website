Sign-up redesign S4d: typed answers survive reload and Back
Brief-version: 2
Branch: claude/signup-poster-s4d-drafts
Size: 4 files, ~280 lines
Model: opus (save paths, a lost answer is silent)
Design: frozen mockup, spec files on branch brief/signup-poster (no visual change in this slice)

## Goal
In the poster sign-up (`flags.dancerSignupPoster`, nine steps), an answer that is typed or picked but not yet saved survives a save error, offline, reload, Back and leaving for another screen in the same tab. Flag OFF = today's behaviour exactly, with a test proving nothing is read from or written to storage.

## What main lacks
- extends: the poster steps keep unsaved answers only in React state -- grep: posterDraft

## What to build
0. Write INVENTORY.md first, before building: every field, state and option that holds an unsaved answer in today's poster steps (and the admin app and public page if they edit the same field), each with file:line, GAPs listed, ending with a coverage count. Put the count in the PR body. Do not commit it.
1. `posterDraft.ts` (new): read / write / clear one draft per step in sessionStorage, keyed by user id and step. Blocked, full or corrupt storage never throws and never breaks the flow. No user id = no draft. A stored value with the wrong shape is ignored.
2. Every step with an answer uses it: roles, name, city (typed search text and picked city), lead, styles, years, partner (yes/no and the sheet fields), bio and link. Photo has no draft.
3. On showing a step (first visit, Back, reload) the draft wins over the saved profile value. No draft = the saved value, as today.
4. A step's draft is cleared only when that step's save succeeds. A failed save keeps it. Bio "Skip" keeps the typed text and link.
5. Roles: a restored draft must not be overwritten by the late stored-intent read, and a failed intent read still never writes the intent back.
6. Opening `?step=bio` from Home uses the same bio draft.
7. JSX punctuation as HTML entities or \u escapes (a test bans raw punctuation under src/modules/dancer-app).

## Files
Only these (large-file writes go through `scripts/safe-edit.py` or `scripts/safe-write.py`):
1. `src/modules/dancer-app/screens/onboarding/posterDraft.ts` (new)
2. `src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx`
3. `src/modules/dancer-app/screens/onboarding/PosterSteps.tsx`
4. `tests/client/onboardingPosterDrafts.test.tsx` (new)

## Failure list (test each)
save throws; offline; reload on each step; Back after an error; storage blocked (getItem and setItem throw); corrupt JSON; a second account in the same tab never sees the first account's draft; draft gone after a successful save (Back then shows the saved value); flag OFF never touches storage.

## Checks
Unit tests, `npm run typecheck`, `npm run lint`, `npm run check:flag-expiry`, knip (no unused exports), the dancer-area isolation guard, every other CI step that applies. Read this brief with `git fetch origin <brief-branch>` then `git show FETCH_HEAD:<path>`; never run `gh api`. If you cannot stay inside these files or the size, stop and say so on the issue.
