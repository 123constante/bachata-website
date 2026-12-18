# REVIEW BRIEF: website PR 3493 r1 (who's going faces C)

Brief-version: 2
Repo: 123constante/bachata-website
Review of: claude/going-faces-c-ui (PR 3493, head 0a252a533)
Branch: claude/review-3493-r1 from main
Lane: normal review (not deep: the database part is already merged and deep-reviewed). Read-only: do not edit app code.
Size: 1 files, 80 lines
Design: none (review doc only)

## Files
docs/review/3493-r1.md

## What main lacks
- changes: a review verdict doc for PR 3493 -- grep: 3493-r1

## Read
- docs/design/who-going-spec/FEATURE-whos-going-faces.md and the six spec JSON files on branch brief/going-faces-c (the owner's rules and the frozen design).
- docs/handover/going-faces-c-ui.md on the PR branch.
- `git diff origin/main...origin/claude/going-faces-c-ui`.

## Judge (each with proof from current code or a command you ran)
1. A signed-out viewer never sees a name or photo: neither in the DOM nor in what the client keeps from the server reply (blurred placeholders must not be the real names).
2. Signed-in: dancer-kind face links to the dancer page; initial-kind and hidden-profile faces never link.
3. Sign-in gate: Google and WhatsApp buttons both reach /auth and return to the same night with the sheet closed; closing the sheet by Close, scrim or back loses nothing.
4. The event page reads get_nights_going_people_v1 only; organiser screens, festival hub still read get_nights_going_v1 (unchanged).
5. "I'm going" locks with no Undo and no tap-to-undo; a failed save leaves the button as before; cancelled night keeps name-off.
6. Line text for 0, 1, 2, 5, 6, 200, 201+ people; past and cancelled copy; error and loading states.
7. Anything in the diff outside the going faces job.

## Output
docs/review/3493-r1.md with one-line headings exactly: `## Verdict` (PASS, PASS WITH NITS or BLOCK), `## Findings` (numbered; each with file:line and proof), `## Nits`. A BLOCK needs proof (a failing run or a code line). Run `npx vitest run` on the going tests if node_modules can be installed. Push once, last commit subject ends with the worker-done tag, stop and report.
