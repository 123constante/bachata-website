Brief-version: 2
Branch: claude/editor-missing-screens-3
Lane: careful
Size: 14 files, 1450 lines

## Goal
Admin creates and edits a festival in the organiser event editor: new festival form, days and sessions, passes, pictures, ticket link, copy, move dates, put live. Job 3 of 3. Website repo only. One branch from origin/main, one PR. The server part is merged and applied (admin migration 20270328100631).

## What main lacks
- A new-festival form -- grep: FestivalNew
- An admin festival page with days, passes and pictures -- grep: FestivalPage

## Spec = the drawn files (owner said "build this")
Branch origin/feat/editor-missing (head ffd51cc6), folder prototype/editor-missing/screens/festival/. Read with git show; never merge or rebase that branch, and prototype/ never ships.
- FestivalNew.tsx, FestivalPage.tsx, FestivalDay.tsx, FestivalExtras.tsx and festival.css move into src/modules/organiser/p3/festival/ unchanged: same markup, classes and words. Only import paths and type imports may change; small additions are allowed, a rewrite is not.
- index.tsx shows the wiring (the date shifting there is mockup only, see 3). cases.json lists every state to reproduce. data.ts shows the shapes.

## Files
- src/modules/organiser/p3/festival/** (new: the drawn files, containers, festivalApi.ts, tests)
- src/modules/organiser/p3/r4/R4FestivalTop.tsx (an admin prop that hides the day strip and the "ask the team" note)
- the events/:seriesId route element (R4EditorGate) so an admin on a festival gets the new page
- src/modules/organiser/p3/new/: ONE small entry so the admin's Festival tile opens the new-festival form. Another window owns p3/new: change nothing else there and rebase before the push.
Do NOT touch: p3/screens/EventPage.tsx, p3/v2/AdminOnly.tsx, v2/EditorV2.tsx, shared/selfServeApi.ts and selfServeErrors.ts (job 2 runs at the same time there; reuse their exports, put new calls in festivalApi.ts), courses screens, prototype/, workflows, .env*.

## What to build
1. Admin only, hidden for others. An organiser on their own festival sees exactly what they see today.
2. Create: name, organiser, first and last day (1 to 14, first day not past), optional place, ticket link, flyer. Makes a DRAFT, then opens its page. Reuse the create, venue and flyer commands p3/new already uses. A ticket link must be http or https and safe to open. Typed input survives errors, reload and leaving half way.
3. Moving the first day: send only the new first day. The server shifts pass days. Do NOT shift pass days in the client; reread passes after the save. A pass whose only day was removed comes back with covers_days [] : show the drawn "Check these passes" state.
4. Programme saves use series.set_program, which DELETES whatever is left out, with per-date changes. Always send the whole tree as read (every day, section, session, person, id and unknown field) with only the edit applied, with expected_version. A stale version is refused: keep the typed input and offer "Load their changes".
5. Passes: name, price, currency, note, days. Keep every other key of each pass (type, tier, early_bird_price, sale dates, unknown keys). No quantity.
6. Pictures and ticket link: removing them removes them from the public page. Copy = series.duplicate, one key per tap set, and say headliners are not copied. Put live = the existing put-live command and its checks.
7. R4FestivalTop reads public data, so a draft shows day 1 only: the admin page takes its days from the workspace.
8. Put in the PR body whether an admin can still reach the type row on a festival after this change. Do not invent one.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- signed out: sign-in screen; typed festival fields kept
- no signal: "Not saved", input kept, Try again
- reload or back: nothing half-saved; create keeps the typed fields
- second save: buttons disabled while saving; a second tap or retry never makes a second festival or copy
- account type: admin only; the server refuses others
- off or not loaded: no switch; the old editor stays; loading and error use the standard states; undo = revert

## Tests (each fails if its behaviour breaks)
Editing one session sends every other session, person and field unchanged; pass save keeps unknown keys; double tap creates once; move first day sends no covers_days; non-admin sees no new page; typed input kept after a refused save.

## Done when
typecheck, lint, check:rpc-typing, check:p3-refusal-reasons and vitest on p3 and shared are green; every state in cases.json looks like the drawing at 390x844 and nothing spills sideways at 320; PR body lists checks run, what was NOT verified, minutes and redos. One push. Never merge or approve. Stop after opening the PR and report; last commit subject ends with the [worker-done ...] marker.
