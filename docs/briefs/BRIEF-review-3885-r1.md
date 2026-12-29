# Review: website PR 3885, "Teach this course again", round 1, deep (saves)

Design: none (db/docs/ci)

Model: sonnet

Brief-version: 2
Size: 1 files, 200 lines

GOAL: independent review before merge of the new dates and price save.

## What main lacks
- The teach-again flow -- grep: organiser_teach_course_again_v1

## Files
docs/review/3885-r1.md

## Six situations
Six situations: none (review only)

## What to do
Independent review. Do not edit the PR's code. Review origin/main...origin/claude/courses-r2-draw. Spec: docs/briefs/courses-r2-web-1.md on branch brief/courses-r2-web. Handover: docs/handover/2026-12-29-courses-r2-web-1.md on the branch.

Attack, with proof from code or a run command for every block:
- The save: one command per tap, same idempotency key on retry, new key when content changes. Double tap, no signal, reload, sign-out mid-save, refusal. Is typed input ever lost?
- Price: one price list per course. Skipped price keeps the old price with a warning. A typed price shows "This price also shows for the classes on now." only while classes are running (owner choice 2026-12-29, not in the mockup).
- Who sees the button: owner and manager yes, helper no; paused, draft, ended, 30 coming dates.
- Public event page: heading count and "Next course starts" line. Do existing weekly classes and parties change in any way? They must not.
- Do the tests fail when the change is removed?

Already known, do not report: AddMonthSheet has no caller (follow-up); no live course has two sets of dates.

Write the report to docs/review/3885-r1.md on branch claude/review-3885-r1. First line after the title: verdict PASS or BLOCK and the reviewed head sha. One-line headings. Tick the six situations: Signed out, No signal, Reload or Back, Second save, Account type, Off or not loaded.
