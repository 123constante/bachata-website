# Review: website PR 3886, course words on lists, round 1, quick

Design: none (db/docs/ci)

Model: sonnet

Brief-version: 2
Size: 1 files, 200 lines

GOAL: independent review before merge of the course words.

## What main lacks
- One mapping for the course lines -- grep: courseRowLabel

## Files
docs/review/3886-r1.md

## Six situations
Six situations: none (review only)

## What to do
Independent review. Do not edit the PR's code. Review origin/main...origin/claude/courses-r2-words. Specs: docs/briefs/courses-r2-web-2.md and courses-r2-web-3.md on branch brief/courses-r2-web. Handover: docs/handover/courses-r2-words.md on the branch.

Attack, with proof from code or a run command for every block:
- Do weekly classes, parties or socials change in any way on any list? They must not.
- Missing, null or odd course facts: no crash, no wrong line, no "undefined". Old server replies without the course object.
- Dates and London day rollover in every line.
- Read parsers: can a new field make a whole list fail to load?
- Embed and share picture: nothing sideways at 320 wide, nothing broken for non-course events.
- Do the tests fail when the change is removed?

Write the report to docs/review/3886-r1.md on branch claude/review-3886-r1. First line after the title: verdict PASS or BLOCK and the reviewed head sha. One-line headings. Tick the six situations: Signed out, No signal, Reload or Back, Second save, Account type, Off or not loaded.
