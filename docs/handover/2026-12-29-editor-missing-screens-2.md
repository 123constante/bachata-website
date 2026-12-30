# Editor missing screens 2: handover (2026-12-29)

PR #3868, branch claude/editor-missing-screens-2, code head ed48eae.

Done: both screens, tests, one review round (4 findings fixed, 2 kept as intended server behaviour).

Left: the PR body is still the bot's TO FILL stub. The cloud session could not edit it (gh pr is refused there, gh api was banned by the task). Paste the body below. tsc run on ed48eae: 0 errors in branch files.

---

## Summary
Admin gets two screens in the organiser event editor: change an event's type, and an archived event page (look only, restore, copy). Website only; server part already applied (admin migration 20270328100631).

## Verified on real data
- Shapes surveyed: read-only counts on prod of every series by archived x format x rule x date count x coming dates x date today (includes 0 dates, 1 date, 100+ dates, courses, festivals); server function bodies read for restore_ended, collapse, upsert, workspace can_restore.
- Checks run: tsc clean; vitest p3 and shared 540 files pass; knip, mojibake, dancer-area isolation, legacy-tables, legacy-program-rpcs, integrity pass; browser walk of both drawn cases.json plus tapped flows through the real containers at 390x844 and 320x640, 56 runs, 0 failed, made-up data.
- NOT verified: no save was made against the real server; can_restore is false for every archived event when read without an admin session, so the restore population on prod is unknown; preview URL not fetched; phone test.

## Phone QA
- Sizes checked: 390x844 and 320x640
- Walked: type row, choose, pick from 4 and 52 dates, confirm, saving, no signal, festival refused, one night to repeats; archived page can and cannot restore, today question, done, refused, admin history rows.
- Not verified: a real phone; a signed-in admin session against production.

## Already red on main (not this PR)
- npm run lint: the same 7 links fail on origin/main (includes check:rpc-typing). check:p3-refusal-reasons: CANNOT RUN (bundle) on both. check:images with AUDIT_STRICT=1 fails on both.
- npm run test:unit: 47604 pass, 17 fail in 5 contract/integrity files (eventViewCompat, integrityCouldNotRun, latestEvents, occurrenceProgram, publicEventPageLineup); the same 17 fail on origin/main.

## Choices to check
- A course shows as Repeats; One night cancels its other coming classes (the server's collapse accepts courses).
- Small additions to the drawn files: Reload on a stale save, Change it off when no coming date can be kept, festival to Repeats asks for the day, two symbols written as escapes.
- The drawn archived page left the Admin only rows unstyled; adminBar.css now gives them the editor's row layout.
- History opens for an admin on an archived event (read only); before, the row would have shown the archived page again.
- RepeatSheetV2 has a new `always` prop: without it, keeping the day it opened on saved nothing.
- One existing test changed: adminRoute expected the "Open the old editor" link, which the brief removes.
- Time: about 90 minutes. Redos: test mock shape, walk harness (session hash and picker-text taps), one review round.
