# Review: website PR for branch feat/admin-editor-1, round 1, deep (saves)

Design: none (db/docs/ci)

Model: sonnet

Brief-version: 2
Size: 1 files, 200 lines

GOAL: independent review before merge of the admin-in-organiser-editor change.

## What main lacks
- An admin bar in the organiser editor -- grep: AdminBar

## Files
docs/review/webadminjob1-r1.md

## Six situations
Six situations: none (review only)

## What to do
Independent review. Do not edit the PR's code. Review origin/main...origin/feat/admin-editor-1. Spec: docs/briefs/admin-editor-job1-web.md on branch brief/admin-editor-job1. Handover: docs/handover/admin-editor-job1-web.md on the branch.

Attack, with proof from code or a run command for every block:
- Can a non-admin see or do anything new? Can anyone get owner rights from the client that the server should refuse?
- Each status move: right command, sent once, right event, safe on double tap, no signal, reload. Is anything taken off or hidden that the admin was not asked about?
- Does any existing organiser behaviour change (the night read now waits for the admin answer for everyone: slow, failed or signed-out admin check must not leave the screen stuck)?
- Handover "Left" item 1: reads that still send organiser fail for an admin who does not run the event. Say what the admin sees, and whether it loses data or blocks a save.
- Do the tests fail when the change is removed?

Write the report to docs/review/webadminjob1-r1.md on branch claude/review-webadminjob1-r1. First line after the title: verdict PASS or BLOCK and the reviewed head sha. One-line headings. Tick the six situations: Signed out, No signal, Reload or Back, Second save, Account type, Off or not loaded.
