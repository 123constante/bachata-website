# Handover: courses release 2, web job 1, "Teach this course again"

- Branch: `claude/courses-r2-draw`. Code head: `06b7898f52d412c17c668f094deab8caff290c02`. tsc run on 6597a56: 0 errors in branch files (one test file changed after).
- **PR: NOT OPEN.** The worker's permission check blocked `gh pr create`: the first draft of the text claimed the full unit suite while half was still running. The text below is corrected. `gh pr` also answers 403 in cloud sessions, and `gh api` is barred by the task.
- Done: the whole brief, code and tests.
- Left: open the PR with the text below, add the preview URL, wait for CI, owner phone test.
- Decide: the classes on now show the new price after a save (one price list per course).
- Follow-up: remove `AddMonthSheet` and its model once this is live.

---

# PR text (title: feat(organiser): Teach this course again)

## Summary
"Teach this course again": an owner or manager gives a live or finished course new dates and, if they like, a new price, in one save. Same page, same link. Brief: `docs/briefs/courses-r2-web-1.md` on `brief/courses-r2-web`. Undo = revert this PR (no database change, no switch).

- Entry on All dates of a course and in the finished-course block. Paused, draft and 30-dates show the drawn reasons. A helper sees nothing.
- Flow at `events/:id/again`: dates, price, check the page, done. Typing is kept through Back, reload, sign-in and errors. One key per save, the same key on retry.
- Public page: "Next course starts <date>, price" while the current classes go on. The bar no longer says joining has closed when the next course is open. The heading counts the current classes only.

## Differences from the brief and the mockup
- **Price of the classes on now.** The site stores one price list per course and this save replaces it. So the page shows the NEW price for the classes on now too (mockup: old £80 beside new £85). Keeping both needs a database change.
- **The check page lists the new classes too** and folds past ones, as the real page does. The mockup listed the current 8 only.
- **Weekly events:** the brief says they keep "Add next month". On main only courses had it. They keep "Add a date", unchanged.
- **`AddMonthSheet` has no caller in the app now.** File and tests kept; removing it is a follow-up.
- **Over the brief's caps** (15 files, 1100 lines). Files beyond the list: `P3Routes.tsx` (route), `coursePreview.tsx` (new classes on the check page), `BentoPage.tsx` (heading would say 16 classes), `model/status.ts` (advice named the removed button), and tests.

## Changed tests
- `addMonth.screen.test.tsx`: a course no longer has that button, so the sheet's tests open it from a small host. The four foot-button cases were replaced by `teachAgain.screen.test.tsx` with the new words. One assertion was removed (All dates jumps to Coming after adding): All dates no longer opens the sheet.
- `nextUpAdvice.matrix.test.ts`: the new button name.
- `fpar.copy.matrix.test.ts`: this guard bans a "Put back" button and already exempts release 1's frozen dates screen. The new frozen dates screen has the same button, so it is exempted too. Please check you agree.

## Tap table
| Button | Destination | From |
|---|---|---|
| Teach this course again (All dates, finished block) | `events/:id/again` | prototype |
| Next / Back | next or previous step; Back on step 1 = All dates | prototype |
| Save new dates / Try again | save, then Done | prototype |
| Sign in | sign-in, then the same step | prototype |
| See the page | `/event/:ref` | prototype |
| Back to All dates | `events/:id/dates` | prototype |
| Make it live again, See past events | unchanged | OLD |

## Mockup files, moved
`courses.css` and `showField.ts` are the release 1 files (the css there has one more rule). `git diff --no-index` of the others: import paths only, and the box's context became a prop.
```diff
-import { Field } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
-import { COUNT_MAX, COUNT_MIN, SKIP_MAX, WORDS, addingBad, classId, classRows, classesWord, clock, dateBad, dayWords, endsFar, isOver, lastDay, monthlyWords, patternWords, pickedPassed, skipsUsed, switchPattern, unusedSkips, type CourseMake, type Now, type Pattern } from '@/modules/organiser/p3/new/course/courseMake';
-import { Picks, Problem } from '@/modules/organiser/p3/new/course/views/parts';
+import { Field } from '../../CreateStepsV2.parts';
+import { COUNT_MAX, COUNT_MIN, SKIP_MAX, WORDS, addingBad, classId, classRows, classesWord, clock, dateBad, dayWords, endsFar, isOver, lastDay, monthlyWords, patternWords, pickedPassed, skipsUsed, switchPattern, unusedSkips, type CourseMake, type Now, type Pattern } from '../courseMake';
+import { Picks, Problem } from '../views/parts';
-import { Field } from '@/modules/organiser/p3/new/CreateStepsV2.parts';
-import { WORDS, classDates, classesWord, clock, dayWords, isFree, isZero, priceBad, type CourseMake } from '@/modules/organiser/p3/new/course/courseMake';
-import { Problem } from '@/modules/organiser/p3/new/course/views/parts';
+import { Field } from '../../CreateStepsV2.parts';
+import { WORDS, classDates, classesWord, clock, dayWords, isFree, isZero, priceBad, type CourseMake } from '../courseMake';
+import { Problem } from '../views/parts';
-import { SignInAgain } from '@/modules/organiser/p3/new/course/views/parts';
+import { SignInAgain } from '../views/parts';
-import { SignInAgain } from '@/modules/organiser/p3/new/course/views/parts';
-import { WORDS, type Status } from '@/modules/organiser/p3/new/course/courseMake';
+import { SignInAgain } from '../views/parts';
+import { WORDS, type Status } from '../courseMake';
-import { createContext, useContext } from 'react';
-
-export interface NextCourse { date: string; /** "" = no price to show. */ price: string }
-export const NextCourseContext = createContext<NextCourse | null>(null);
-export const useNextCourse = () => useContext(NextCourseContext);
+interface NextCourse { date: string; /** "" = no price to show. */ price: string }
```

## Verified on real data
- Shapes surveyed: read-only counts of every course in production by status, coming, past and cancelled dates, sets of dates, prices, booking and late rules: 16 ended, 2 live (one with a cancelled date), 6 archived. No live or ended course has a price of the new kind. The live save function was read in full.
- Checks run: new flow tests pass. Full unit suite run in two halves: 48177 passed, 18 failed. One was ours ("Put back", see Changed tests) and passes now; 10 fail the same way on main in this sandbox; the other 7 are live-database contract tests, not re-run on main. Build, knip, mojibake, integrity, dancer-area isolation and chunk cycles pass; typecheck 0 errors. Lint: 7 of 40 links red, all red on main too. `check:images` strict, bundle budget and lazy-route css: red here with the same output as main.
- NOT verified: a real save signed in as an organiser; the public page with two sets of dates in production (no live course has two); e2e and phone suites; the full suite was not repeated after the last small edits.
## Phone QA
- Sizes checked: 390x844 beside the mockup, 320x640 for sideways spill (none)
- Walked: the app's screens on made-up data: All dates (live, cancelled class, paused, draft, helper, ended, after saving), finished block, dates, price, check, done, signed out. Same words as the mockup, except the check page as listed above.
- Not verified: a real phone; the Vercel preview; the heading fix was made after the walk and is covered by a unit test only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDpaLDmd7mghDQkTaU
