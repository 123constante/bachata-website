# BRIEF: Organiser S2.13, keep text typed just before the page closes, and keep `sid` on two more routes (switch organiserDraftV2 stays OFF)

Size: 5 files, 300 lines.
Inventory: write INVENTORY.md and a coverage line (covered N of N) before code. Put it in `docs/INVENTORY-organiser-s2-13.md`.

Repo: 123constante/bachata-website. Branch `claude/organiser-s2-13-v2-close-flush-and-sid`, from `main` (S2.12 #2981 is merged there, merge commit 393a819e0).

## Why
The flag-on phone walk on the Dell (preview of main 393a819e0) passed everything except one case, and the review of #2981 left two more gaps. These three must be fixed before the owner turns the switches on.

## Read first
- The review of #2981: branch `origin/claude/review-2981-r1`, file `docs/review/2981-r1.md`. Findings R1 and R2 are in this job. Its probes (jsdom, BrowserRouter) are tests you can rebuild.
- `src/modules/organiser/p3/new/useCreateSave.ts` lines about 466 to 520: the debounced fields sync and its hide/unload flush (S2.6 to S2.10). A flush on `pagehide` already exists.

## Problem 1 (walk finding, scenario 4): text typed in the last second before the page closes never reaches the server
Walk result, two runs on a real draft: description "WALK close two" typed at step 3, page closed 1.2 s later. The draft row exists with its name, the description is NULL on the server, and after reopening the page says "No description". Also: tab hidden then closed at once, the sync request started but never finished, server kept the older text. A full page load away from the form: no command sent, description NULL. The walk closed a headless browser, so a real phone may differ; the full-page-load variant does fire pagehide and also lost the text.
Find the real cause first (a failing test or a probe that proves it), then fix. Candidates to check, do not assume: the sync send is a normal fetch that the browser cancels on unload (the repo already uses `keepalive: true` for pagehide sends in `src/lib/eventLinkClicks.ts` and `src/lib/clientErrorReporter.ts`); the send waits on an async step (session or token read) before it fires, so it never leaves; the flush skips because of the S2.7 to S2.10 gap rules (`HIDE_GAP_MS`, `lastHideSendAt`) or because `earlyLanded` or `created()` is false; the 800 ms debounce timer is still pending and `flush()` finds nothing to send because the change is not yet in `syncLatest`. Fix at the narrowest layer. Do not weaken the S2.6 to S2.10 rules (one write wins, at most one sync a minute, hide gap) except where the proof shows they drop real text.
Test: with the switch ON, early create landed, type into a field, fire `pagehide` (persisted false) before the debounce ends: exactly one sync command carrying the new text is sent. Same for `visibilitychange` hidden. Run it against unfixed code first; it must fail there.

## Problem 2 (R1): Back to step 1, then tapping the same kind again, drops `sid`
`KindTilesStep.pick()` in `CreateStepsV2.parts.tsx` builds a fresh link with no `sid` and, when the stored draft is marked created, forgets it. Repeat: name and date at step 2 (create lands, link has `sid`), Back to step 1 (link has `sid`), tap the same kind: link has no `sid`, the form still shows the name, a reload shows an empty name, retyping makes a SECOND create. Fix: tapping the SAME kind as the held created draft keeps the draft (and its `sid` on the link). Tapping a DIFFERENT kind still starts a new blank event as today.

## Problem 3 (R2): the second phone back at step 2 lands on a copy of step 2 without `sid`
Only when `VITE_ENABLE_ORGANISER_CREATE_LOOK` is true. The leave guard pushes its own history entry when something is typed; `landed()` replaces THAT entry with the `sid` link, so the entry under it still has none. After the create lands the guard is off, so the phone back is not caught. The reviewer's suggested fix covers R1 and R2: while the screen holds a created draft and the link has no `sid` (or another one), put the held `sid` back on the link with a replace, not a push. Make it one small effect in `CreateStepsV2.tsx`. Never add a history entry.
Tests for both routes (R1: re-tap same kind keeps `sid` and makes one create in total after a reload; R2: with a real browser history, name and date, Next, phone back, phone back: the link has `sid` and a reload keeps the name). Run against unfixed code first; both must fail there.

## Files
`src/modules/organiser/p3/new/useCreateSave.ts`, `src/modules/organiser/p3/new/CreateStepsV2.tsx`, `src/modules/organiser/p3/new/CreateStepsV2.parts.tsx`, one new test file next to `createStepsV2.stepsFixes.test.tsx`, and the inventory doc. If the cause of Problem 1 needs a sixth file, say so in the inventory and keep to 400 lines. No migration. No admin change.

## Not in this job
The review nits N1 to N5 of #2981, the nits of review 2979 and the Forward-from-step-2 note. The switch stays OFF.

## Rules
Typed input is never lost on any error. With the switch OFF nothing may change from main: pin it with a test. Use HTML entities for punctuation in JSX. Run `npx vitest run src/modules/organiser/p3/new`, `npx tsc --noEmit -p .` and `npm run check:mojibake`. Put the PR body in the inventory doc under "### PR body", with a Verified on real data section and a Phone QA section that says plainly the worker did not walk 390x844. Commit message ends with the done marker the dispatch gives you.
