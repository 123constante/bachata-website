Brief-version: 2
Branch: claude/courses-r2-draw
Design: https://claude.ai/artifact/CQNrLUgFCQxBpqTAuuJgat (owner said "build this" on 2026-12-29; frozen at commit bd92d8bdf)

# Courses release 2, web job 1 of 2: "Teach this course again"

Size: 15 files, 1100 lines

## Files
src/modules/organiser/p3/new/course/nextrun/NextDates.tsx
src/modules/organiser/p3/new/course/nextrun/NextPrice.tsx
src/modules/organiser/p3/new/course/nextrun/NextCheckDone.tsx
src/modules/organiser/p3/new/course/nextrun/NextStep.tsx
src/modules/organiser/p3/new/course/nextrun/NextCourseBox.tsx
src/modules/organiser/p3/new/course/nextrun/teachAgain.ts
src/modules/organiser/p3/new/course/nextrun/teachAgain.test.ts
src/modules/organiser/p3/new/course/nextrun/useTeachAgain.ts
src/modules/organiser/p3/new/course/nextrun/TeachAgainFlow.tsx
src/modules/organiser/p3/screens/AllDatesScreen.tsx
src/modules/organiser/p3/r4/MatchStates.tsx
src/modules/organiser/p3/data/dates.ts
src/modules/event-page/bento/blocks/WeeksLadderBlock.tsx
src/modules/event-page/bento/blocks/courseBooking.ts

One more file is allowed where the route needs it.

Runs at the same time as job 2 (branch `claude/courses-r2-words`). No shared files.

## Goal

An organiser gives a live or finished course new dates, and a new price, in one save. Same page, same link.

## Start

The branch `claude/courses-r2-draw` already exists and holds the mockup. Continue on it:
`git fetch origin && git checkout claude/courses-r2-draw && git merge origin/main`. Do not start a new branch.

## What main lacks

- The flow and its one-save call -- grep: organiser_teach_course_again_v1
- The entry button on a course -- grep: Teach this course again

## The mockup

`prototype/courses-r2-nextrun/` (FROZEN at `bd92d8bdf`, never edit). `screens/nextrun/index.tsx` is the journey, `screens/nextrun/data.ts` the cases.

- `views/NextDates.tsx`, `NextPrice.tsx`, `NextCheckDone.tsx`, `NextStep.tsx`, `NextCourseBox.tsx`, `courses.css`, `showField.ts`: move into `src/modules/organiser/p3/new/course/nextrun/`, byte-for-byte except the import paths. Reuse the release 1 file instead where one is identical (`courses.css`, `showField.ts`). Paste `git diff --no-index` of each pair in the PR.
- `views/AllDates.tsx` and `views/FinishedCourse.tsx` show how the app's `p3/screens/AllDatesScreen.tsx` and finished block must look.
- `views/WeeksLadderBlock.tsx` is a changed copy of `src/modules/event-page/bento/blocks/WeeksLadderBlock.tsx` (swapped in by the alias in the mockup's `vite.config.mjs`). Move its changes into the app file.

Build the pictures yourself: `node prototype/courses-r2-nextrun/build.mjs <out>` then `node prototype/courses-r2-nextrun/walk.mjs <out>`. Exact styles of the main cases: `docs/briefs/courses-r2-spec/nextrun/*.json` on branch `brief/courses-r2-web`. A screen that cannot match: stop and report it.

## Behaviour

- Entry: All dates of a live or ended course, and the finished-course block. It replaces "Add next month" on courses only; other weekly events keep "Add next month". Owner and manager only (same role check the server makes); paused, draft and 30-dates cases are the drawn reasons. Line under the button: "New dates and price. Same page, same link."
- Steps: dates, price, check the page, done. Carried over and not asked: times, how to pay, booking rule, joining late, link, raffle switch. New dates start after the current run's last class; 2 to 16 classes. The dates screen says at once when the new classes would pass 30 coming dates (standard error).
- No "run" in any user-facing word. No Undo offer after this save (undo would restore the prices only).
- Public page while the current run is going and the new one is saved: the drawn "Next course starts <date>, price" box. Today the page's price and join line follow the next class (`bento/blocks/courseBooking.ts`), so it can say "Joining has closed" with the new run open. Fix as drawn.
- A cancelled class keeps its cancelled mark on All dates (test this).
- Typed input survives Back, a reload, sign-in and every error.

## Server contract (live in production)

`organiser_teach_course_again_v1(p_series_id uuid, p_idempotency_key uuid, p_payload jsonb) returns jsonb`, signed in only. Not in the generated types: use the untyped rpc helper, as `p3/new/course/useCourseSave.ts` does. One key per save, the same key on retry, a new key when the person changes something.

| Payload key | Value |
|---|---|
| `classes` | number 2 to 16, required (when picked: the number of dates) |
| `pattern` | `weekly`, `fortnightly`, `monthly`, `picked`. Always send it |
| `first_date` | YYYY-MM-DD; required unless picked |
| `dates` | picked only: exactly `classes` different dates |
| `skip_dates` | up to 20; `[]` when none and for picked |
| `default_passes` | `{id, name, price, kind}` with kind `one_class` (first) or `course`. Leave the key out when both prices are empty, which keeps the old prices. A non-empty list replaces the whole stored list. Build it with `coursePriceModel.ts` as `courseSave.ts` does |

Any other key is refused. Reuse `courseSave.ts` for the date and price parts; do not write them twice.

Reply: `{ok, course_again, series_id, already_saved, made_live, prices_saved, status, version, run_id, run_no, pattern, classes, dates, occurrence_ids, skip_dates, first_date, last_date}`, plus `idempotent_replay` on a repeated key. `already_saved` gets the drawn "once, not twice" words.

Refusals are raised errors; match the start of the message: signed out (`permission denied for function`, `authentication_required`); `onboarding_incomplete` (profile questions, then back); `permission_denied: caller does not own series`; `invalid_transition:` `not_a_course`, `course_paused` ("Restart the course first"), `course_is_draft`, `course_not_live`, `date_cap`; `invalid_payload:` `classes_required`, `classes_out_of_range`, `bad_pattern`, `bad_date`, `first_date_required`, `first_date_mismatch`, `dates_count_mismatch`, `bad_dates`, `bad_skip_dates`, `too_many_skips`, `past_date`, `first_class_started`, `dates_too_far`, `dates_not_after_last` (dates screen, "Pick a later date"), `bad_prices` (price screen); `daily_limit:` and `publish_blocked:`. Anything else: "Could not save. Nothing changed. What you typed is kept." Never show raw server text.

## Tests

Payload for the four patterns with and without skips; price both empty leaves `default_passes` out; course price only; every refusal above plus an unknown one; button shown, off with reason, or absent for each lifecycle and role; a weekly non-course event still offers "Add next month"; typing kept after error and reload; second tap makes one call key.

## Six situations

- Signed out: the drawn sign-in message, return to the same step with typing.
- No signal: "Not saved yet", typing kept.
- Reload or Back: same step, same typing.
- Second save: same key, same answer, one run.
- Account type: owner and manager; a helper sees no button.
- Off or not loaded: no button until the course and role are known; never blank.

## Rules

- Public repository: no secrets, no real names, no local paths, no person or team mentions.
- No feature switch. Undo = revert the PR.
- Reuse what the app has. No new dependency. No edits to generated types. HTML entities in JSX, not raw Unicode punctuation.
- Never test on a real organiser. Never merge, approve or apply. Never run `gh api`.
- Before the LAST push: lint, typecheck ratchet, all unit tests, `npm run check:integrity`, `AUDIT_STRICT=1 npm run check:images`, `npm run build`.
- PR body: "## Verified on real data" (say what you could not check without a sign-in), "## Phone QA" (390x844 beside the mockup, nothing spilling sideways at 320), a tap table (button | destination | prototype/OLD).

## Out of scope

The course words on lists (job 2). Cancel a class, Change dates, raffle words, card tickets, any database change.

## Stop

Stop after the push and report done, not done, test results and anything unsure. Last commit message ends with `[worker-done <ticket>]`.
