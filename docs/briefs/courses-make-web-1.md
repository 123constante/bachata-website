Brief-version: 2
Branch: claude/courses-make-draw
Design: https://claude.ai/artifact/NDNFFzTTcYhfRDVBCBS44D (owner said "build this" on 2026-12-29; frozen at commit bafd42c89)

# Courses, web job 1 of 4: the course screens and the save rules move into the app

Size: 15 files, 1450 lines

Order: jobs 1, 3 and 4 can run at the same time. Job 2 starts when job 1 has reported and job 3 is merged, on this branch and in this PR.

## Goal

An organiser will be able to make a course (2 to 16 classes) on a phone. This job moves the approved screens into the app unchanged and adds the one pure file that turns a course into the save. Nothing is wired up yet, so nothing changes for users.

## Start

The branch `claude/courses-make-draw` already exists and holds the mockup. Continue on it:
`git fetch origin && git checkout claude/courses-make-draw && git merge origin/main`. Do not start a new branch.

## What main lacks

- The course screens as app files under the create folder -- grep: cm-look-bar
- One pure file that turns a course into the save payload -- grep: coursePayload

## Files

- `src/modules/organiser/p3/new/course/courseMake.ts` (new): byte-for-byte copy
- `src/modules/organiser/p3/new/course/views/*` (new): 12 files, byte-for-byte copies (StartParts.tsx with the one addition below)
- `src/modules/organiser/p3/new/course/courseSave.ts` (new)
- `src/modules/organiser/p3/new/course/courseSave.test.ts` (new)

## What to build

1. Copy `prototype/courses-make/screens/make/courseMake.ts` and every file in `prototype/courses-make/screens/make/views/` to the paths above: CourseDates, CourseDone, CourseLook, CourseName, CoursePrice, CourseTeacher, StartFlyer, StartParts, StartTile, parts (all .tsx), courses.css, showField.ts. The imports already work there. Do not edit, reformat or rename them. One allowed addition, in StartParts.tsx only: `data-testid="p3-ask-next"` on Next, `data-testid="p3-new-flyer"` on the flyer button, and `onFlyer` optional with the button hidden when it is absent (today's step 1 has all three and many tests use them). If lint complains about one, report it; do not rewrite the file. Do not touch `prototype/`.
2. Prove it: `git diff --no-index` between each pair prints nothing, except those three lines in StartParts.tsx. Paste that result in the PR.
3. `coursePayload(course, organiserId, now)` returns the save payload in the table below. It always sends `pattern` and `skip_dates`, on every save, first or later. Leaving `pattern` out would make the server read the course as weekly.
4. `courseRefusal(error)` turns a server refusal into: which mockup refusal it is (`limit`, `daily`, `rights`, `started`), or which screen and field to open, or "signed out", "no answer", "profile questions left", or the plain "Could not save. Your course is still here.". An unknown code is always that last one, never the raw server text.
5. `courseFromWorkspace(workspace, programme)` builds a CourseMake from a draft on the site (see "Opening a draft again").
6. Tests as listed below.

## Server contract (live in production)

`organiser_save_course_v1(p_series_id uuid, p_idempotency_key uuid, p_payload jsonb) returns jsonb`. It saves the whole course or nothing. The browser makes the series id. It is not in the generated types; job 2 calls it through the app's untyped rpc helper.

| Payload key | Value |
|---|---|
| `organiser_id` | the page id. Needed to create. Send it every time; it may not change later |
| `name` | trimmed |
| `classes` | a JSON number, 2 to 16: `classDates(course).length`. When picked that is the number of picked dates, NOT `course.count` |
| `pattern` | `week` = `weekly`, `fortnight` = `fortnightly`, `month` = `monthly`, `picked` = `picked` |
| `first_date` | YYYY-MM-DD, the first class. When picked it must equal the earliest of `dates` |
| `dates` | ONLY for `picked`: all class dates, sorted, no repeats, as many as `classes`. Never send it for another pattern |
| `skip_dates` | the skipped dates that fall inside the course, up to 20. Always sent; `[]` when none and always `[]` for picked. The first date cannot be skipped |
| `program` | the payload of `series.set_program` (the `days` tree the create form already builds in `src/modules/organiser/p3/new/model.ts`): one class item titled `Class` (as `programmeAnswer` in the mockup data.ts), with start and end time, level, and the teachers. Built with `everyAddAll` from `src/modules/organiser/p3/data/sessions.ts`, as `sessionsBuilt` does. Send it on EVERY save: a left-out programme keeps the stored one, so a removed teacher or level would stay. Blank times are allowed; if only one time is filled, send the item with neither |
| `signup_rule` | `sign_up_first` or `drop_in` |
| `late_join` | `{"rule":"any"}`, `{"rule":"upto","up_to":n}`, `{"rule":"no"}`; `null` when the rule is `drop_in` or the course is free (`isFree`). A price not typed yet is NOT free: send the late rule |
| `default_venue_id`, `default_city_id` | from the picked venue, as the create form sends them |
| `default_description`, `default_cover_image_url`, `default_ticket_url` | text or `null`. Never a `blob:` address: a picture not uploaded yet is left out |
| `payment_methods` | comma list, as in `model.ts` |
| `default_passes` | built with the existing `coursePriceModel.ts` ("One class" first, then "Whole course", GBP, at most one of each, ids that stay the same between saves); `[]` when free or no price |

A later save keeps the stored value of any key that is left out. So send every row above on every save, with `null` (or `[]`) when the person cleared it: venue, city, description, photo, ticket link, payment, prices. The one exception is a picked photo that is not uploaded yet: leave `default_cover_image_url` out; a removed photo is `null`. This differs from `createPayload` in model.ts, which leaves empty keys out.

Any key not named here and not a series field is refused. Smallest course the server keeps: name, classes, first date. That is what `canBeDraft` in courseMake.ts asks for; add a test that the two agree.

Reply: `{ok, course_save, series_id, created, status:'draft', run_id, pattern, classes, dates, skip_dates, first_date, last_date, version}`, plus `idempotent_replay:true` when the same key was already saved.

Refusals (match the code at the START of the message, never the whole text):

| Message starts with | What the person gets |
|---|---|
| `permission_denied: authentication_required` (code 42501), or an expired sign-in | signed out: sign in again, nothing lost |
| the onboarding refusal (reuse `isOnboardingRefusal`) | the profile questions, then back |
| `permission_denied: quota_exceeded` | `limit` (too many open) or `daily`, told apart as `quotaMessage` in `serverDraft.ts` does |
| `permission_denied: series.upsert (create) needs` or `permission_denied: caller does not own series` | `rights` |
| `invalid_payload: first_class_started`, `invalid_payload: past_date` | `started`: "Change the dates" |
| `invalid_payload: classes_required`, `classes_out_of_range`, `bad_pattern`, `bad_date`, `bad_dates`, `dates_count_mismatch`, `first_date_mismatch`, `first_date_required`, `bad_skip_dates`, `too_many_skips`, `dates_too_far` | dates screen, field `cm-first`, with the WORDS message that fits |
| `invalid_payload: name_required` | name screen |
| `invalid_payload: bad_late_join`, or `invalid_payload: default_passes` (course price refusal) | price screen |
| `invalid_transition: course_is_live` | it is already live: job 2 shows the "already" result |
| `invalid_transition: course_not_a_draft`, `not_a_course`, `organiser_is_fixed`, `date_has_people:`, `invalid_payload: bad_request`, `bad_organiser`, `unknown_keys`, `key_reused`, `course_save_failed:`, anything else | "Could not save. Your course is still here." |

Going live is a separate call (`series.set_lifecycle`) and can refuse with `publish_blocked: course_length_out_of_range` or `publish_blocked: course_dates_mismatch`: dates screen.

## Opening a draft again

The site gives back the dates, but NOT the pattern or the skipped dates (no read has them today). So: a copy on this phone with the same dates wins, because it holds the pattern. Without one, work it out from the dates: evenly 7 days apart = week, evenly 14 days apart = fortnight, otherwise `picked` with every date listed. Never guess a skip. Every date must come out exactly as stored; test that. Read `late_join`, `signup_rule`, prices, payment and the programme from the workspace; the raffle value comes from its own read (job 2).

## Tests

- Payload for each of the four patterns, with and without skips; pattern and skip_dates are present every time; `dates` only when picked; skips outside the course are dropped.
- Free course (no price entries, `late_join` null), a course with no price yet (`late_join` still sent), cleared fields sent as null, drop in, ticket link, no `blob:` address, same pass ids on a second save.
- Every refusal row above, and an unknown message.
- Draft to CourseMake and back gives the same dates for weekly, fortnightly, monthly, with a gap, and picked.
- London clock: a class today that has started, and one that has not.

## Six situations

- Signed out: `courseRefusal` returns "signed out"; the screens already draw it (cases name-signed-out, dates-signed-out, teacher-signed-out, price-signed-out, look-signed-out).
- No signal: `courseRefusal` returns "no answer" for a lost reply; the screens already draw it (the -no-signal cases).
- Reload or Back: `courseFromWorkspace` gives back the same dates and answers.
- Second save: the payload always holds the whole course, pattern and skip_dates included.
- Account type: owner and manager can save; a rights refusal gives `rights`.
- Off or not loaded: n/a because this job wires nothing up; job 2 answers it on screen.

## The mockup and how to see it

The mockup is a prototype folder, `prototype/courses-make/`, on branch `claude/courses-make-draw`. It is FROZEN at commit `bafd42c89`. Nobody edits it.
It draws the app's own parts with made-up data. Make your own pictures from that exact commit, in a folder of its own:

```
git fetch origin claude/courses-make-draw
git worktree add ../courses-mockup bafd42c89
cd ../courses-mockup && npm ci && npx playwright install chromium
node prototype/courses-make/build.mjs ../courses-mockup-out
node prototype/courses-make/walk.mjs ../courses-mockup-out
```

The walk writes one picture per case at 390x844 and 320x640 in `../courses-mockup-out/shots/`. The last line is "WALK DONE cases=.. failed=..".
Open one case by hand: `../courses-mockup-out/page.html#<case id>`. All case ids: `prototype/courses-make/screens/make/cases.json`.
Exact styles, sizes and words of the main cases: `docs/briefs/courses-make-spec/<case id>.json` on branch `brief/courses-make-web` (`git fetch origin brief/courses-make-web`, then `git show FETCH_HEAD:docs/briefs/courses-make-spec/<case id>.json`). These exist for: start-1-tile-picked, name-filled, dates-filled, teacher-filled, price-filled, look-ready, done-live, resume-drafts, page-filled, page-raffle, page-finished, page-cancelled. For any other case, read the computed styles from your own build.
If a screen cannot match its picture, stop and report it. Do not choose another look.

## Prototype checklist

- [ ] The 13 copied files are identical to the mockup's files, except the named addition in StartParts.tsx.
- [ ] Every word in WORDS stays in courseMake.ts and is not written a second time in courseSave.ts.
- [ ] Every refusal ends in a drawn state with a next step.
- [ ] Nothing in the app imports from `prototype/`.

## Rules

- Public repository: no secrets, no real names, no local paths, no person or team mentions in code, commits or the PR.
- No feature switch. Undo = revert the PR. Do not add, read or remove a flag for this work.
- Reuse what the app has. No new dependency. No edits to generated types. In JSX use HTML entities, not raw Unicode punctuation.
- Never test on a real organiser. Never merge, approve or apply anything. Never run `gh api`.
- Before the LAST push run: lint, the typecheck ratchet, all unit tests, `npm run check:integrity`, `AUDIT_STRICT=1 npm run check:images`, `npm run build`. Fix what your change broke; report a failure that main has too.
- PR body: "## Verified on real data" (say honestly what you could not check without a sign-in), "## Phone QA" (pictures at 390x844 beside the mockup, and nothing spilling sideways at 320 wide), the per-job CI table.
- End the PR body with a tap table (button | destination | prototype/OLD). Any OLD row = not done.

## Out of scope

Wiring, routes, saving, pictures (job 2). The page dancers see (job 3). The raffle screens (job 4). Card tickets for courses. Any database change.

## Stop

Stop after the push and report: what is done, what is not, the test results, and anything you were unsure of. The last commit message ends with `[worker-done <ticket>]`. Job 2 continues on this branch, so leave the PR open as a draft.
