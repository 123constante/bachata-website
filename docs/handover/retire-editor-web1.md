# retire-editor-web1 handover

Done: the whole brief is built and pushed on claude/retire-editor-web1 (PR #3923).
Left: PR #3923 still has its old title and "TO FILL" body. This session may not run `gh api`, and `gh pr edit` is refused here (403), so the real-data-verified and phone-qa-section checks stay red until the text below is pasted in.
Title: feat(organiser): admin makes a course, paste a link fills the form
tsc run on 07376b9: 0 errors in branch files.
CI checks per job and the preview URL: not read, for the same reason.

PR body, already passed by both body checkers:

---

Website 1 of "retire the old editor": an admin can make a course for the organiser they picked, and admins and organisers can paste an event link and get the create form filled in. No switch, no database change. Undo: revert this PR.

## Wired
- Admin step 1 is the drawn screen. "A course" opens the course screens for the picked organiser and saves with `organiser_save_course_v1` for that organiser only. An unfinished course shows only under its own organiser.
- "Paste a link" on step 1, the link screen, and the call to `event-smart-import` with the person's own token. The answer goes through the same code as a flyer, so the same rules apply.
- A link read as a course opens the course screens. A form filled from a link says "link", not "flyer".

## Not wired, or different from the brief
- "Organiser at the limit" (`admin-limit`) never shows: the server does not apply the 25-open or 20-a-day limit to admins, so stopping them would be untrue.
- The server has two cap codes, `monthly_budget` and `daily_limit`. Both show the drawn words "used up for this month", which is not exact for the daily one.
- The picture on the page is not filled in. It is on another site and the server does not copy it.
- A course read from a link shows no "From your flyer" card, because that card's title is outside this brief's files. So a venue we could not match is not mentioned there.
- "Festival over several days" keeps today's rule: a link for admins when the new editor is on, else "Coming soon".
- One line is not in the drawing: "The link says it starts at 20:00. Add the end time." It shows when the page gives no end time. Notes shared with the flyer say "page" or "link" instead of "flyer".
- With the older step form (`organiserMatchCreate` off), an admin who goes Back to step 1 sees the old step 1. That file is outside the brief.
- If a request fails while the phone says it is online, the screen says "We could not read that link".

## Drawing
StartParts, StartTile and LinkScreen are the drawn files, unchanged. NewNightPage: 1 drawn line replaced, 4 added.
One existing test changed (`createAdmin.test.tsx`): on step 1 "For X" is now the drawn line, not the frame's line, so the test looks for the words there.

## Six situations
- [x] Signed out: nothing is sent; signing in comes back to the link screen with the link in it
- [x] No signal: says so, keeps the link, works again when the signal is back
- [x] Reload or Back: nothing was saved and nothing false is said; a late answer is ignored; a course comes back from this phone
- [x] Second save: a second tap on the course save or on "Fill the form" sends nothing
- [x] Account type: admin gets "A course" and "Paste a link", organisers get "Paste a link" added, a person with no organiser page gets neither
- [x] Off or not loaded: the loading states of today

## Prototype checklist
- [x] Step 1: "A course" (admin)
- [x] Step 1: "Paste a link"
- [x] Link screen: field, "Fill the form", "Type it in instead", Back
- [x] Each link state in cases.json
- [x] Filled form words say "link"

## Verified on real data
- Shapes surveyed: production, read-only counts on 30 Dec 2026. 56 organisers, 53 live and active (49 of them with no active flag set, which still count as active); at most 7 open events on one organiser; no draft courses exist. The live source of `event-smart-import` and `organiser_save_course_v1` was read for error codes, field types and admin rules.
- Checks run: on 07376b9, tsc 0 errors, build passes, knip, mojibake, dancer-area isolation, integrity, legacy-table, legacy-RPC and chunk-cycle checks pass. Full unit suite: 48,430 passed, 5 failed (all in integrityCouldNotRun, which fails the same way on main), and 3 contract test files could not start here (2 need a database key; trackAuthStep passes when run alone). bundle-budget, images, lazy-route-css, lint:architecture, wallclock-brand and rpc-typing fail here with the same number of output lines on main.
- NOT verified: a real link read (it costs money) and a real course save (it writes to production). First-load-requests and doc-weight could not run here. No separate code review was run.

## Phone QA
- Sizes checked: 390x844 and 320x844, nothing spills sideways
- Walked: the real app with a made-up server. Admin step 1, course chosen, course name screen, unfinished course, no signal; link screen empty, typed, reading, not read, not a web link, used up, no signal, signed out; the filled form.
- Not verified: a real phone, the Vercel preview, and the "Opening" and signed-out drawings of admin step 1, which this screen does not reach.

## Taps
| button | destination | prototype/OLD |
|---|---|---|
| A course, then Next (admin) | course screens for the picked organiser | prototype |
| Change / Cancel (admin) | Who is it for? | prototype |
| Festival over several days (admin) | festival create, as today | prototype |
| Carry on | that course, where it was left | prototype |
| Start from a flyer | flyer screen | prototype |
| Paste a link | link screen | prototype |
| Fill the form | the create form or course screens, filled in | prototype |
| Type it in instead / Back | step 1 | prototype |
| Sign in | sign in, then back to the link screen | prototype |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDs2Aph7kPUWetpXZC
