# Brief: ev-b3 A1 fix round 1 (PR 3161)
Brief-version: 1
Branch: claude/ev-b3-a1
Lane: normal, Sonnet. Repo 123constante/bachata-website. Same PR, no new one.
Size: 3 files, 80 lines
Design: none (no layout change beyond removing one border the frames do not have)

## Goal
Make CI green and fix the low review findings.

## What main lacks
- No AI help in the description sheet -- grep: event-describe

## Files
- src/modules/organiser/p3/v2/AboutSheet.tsx
- src/modules/organiser/p3/v2/aboutMatch.css
- src/modules/organiser/p3/v2/__tests__/aboutMatch.test.tsx

## What to fix
1. `knip` is red: remove `export` from DESCRIBE_FUNCTION, TIDY_MAX, askDescribe, cleanFacts, countLinks (keep any that the test imports only if knip accepts it; else test through the component).
2. cleanFacts: cap `music` and `sessions` at 10 items each (the server refuses longer lists; check supabase/functions/event-describe in the brief's contract: facts lists max 10).
3. Empty event name: the server always refuses. Disable both AI buttons then, with a one-line reason "Add a name first to get help writing.".
4. Write mode: never send `text` longer than the server limit of 2000 characters (cut to 2000 in write mode; tidy keeps its own limit).
5. `.am-box`: remove the top border (not in the frames).
6. Test: NightBody and EveryBody pass the expected facts to the invoke call (or, if that needs too much setup, test AboutSheet with the facts props and say so in the commit body), plus one test each for items 2 and 3.

## Do NOT touch
Any other file. workflows, .env*.

## Done when
One push; `npx knip` shows no new unused exports; tsc 0 errors in touched files; last commit subject ends with the [worker-done ...] marker.

## First: INVENTORY.md
Before changing code write INVENTORY.md in your handover notes (do not commit it): every field, state and option of the description sheet from the admin app, the current Website and the public page, with file:line, GAPs listed. End with a coverage count.
