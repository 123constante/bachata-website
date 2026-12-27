# "When is it?" dates: website job (FEATURE-social-dates)

Brief-version: 2

## What main lacks
- changes: one "When is it?" sheet on the organiser event page with three answers (Every week / Every month / I pick the dates) -- grep: DatesSheet
- changes: create asks the same three answers -- grep: sheetsNameDate
- changes: public page and organiser home say when there is no coming date -- grep: has_coming_date

## Files
- prototype/when-is-it/ (the frozen drawing: read it, do not change what it draws)
- src/modules/organiser/p3/new/, p3/v2/ (DatesSheet, WhenSheet, CancelReason, CancelNight), p3/events/schedule.ts, p3/r4/ (R4HomeMatch, R4EventsMatch)
- src/modules/event-page/bento/ (DateBlock, EventStickyActionBar)
- the error-text file selfServeErrors.ts, and tests for everything below

Repo `123constante/bachata-website`. Work on branch `claude/when-is-it-draw` (head 38aa2563d): it already holds the drawing. Merge `origin/main` into it first. One branch, one PR.

## Server contract
Admin repo `123constante/bachata-admin`, `docs/briefs/when-dates-contract.md`. Use the copy on `main`; if admin PR #3790 is not merged yet, use branch `claude/when-dates-server`. If you cannot read that repo, stop and report. Never ship a screen that calls a server behaviour the contract does not promise.

## The drawing is the spec
Owner said "build this" on 2026-12-27. The drawing is FROZEN.
- `prototype/when-is-it/vite.config.mjs` lists which drawn file stands in for which app file. Move each drawn screen file into the app at that place. Do not rewrite it; small additions only (real data, saving, the contract's error states).
- `screens/editor/cancelAdditions.mjs` lists the exact additions to the real `CancelNight.tsx`.
- `cases.json` in each `screens/*` folder lists every state and its words. Every one must appear in the app exactly. CSS, sizes and words come from the drawn files, never from this brief.
- Made-up data (`data.ts`, `workspace.ts`, `rpc.ts`, `session.ts`, `Frame.tsx`) stays in `prototype/`.
- Not drawn: "People have booked this night" (reason sheet). Use the app's one standard design.
- If a screen cannot match, stop and report which one and why.

## Behaviour
1. Picked dates are stored with no repeat rule. A single picked night at create is a one-off, as "One date" is today.
2. Every switch: call preview first, show every date that would come off, then save the same envelope with `shown` and one reason if booked dates are cancelled. `dates_changed` = preview again, choices stay.
3. Weekly/monthly to picked: `series.stop_repeating` with the id of EVERY coming date listed (load all pages, contract section 7).
4. Skip and unskip work for monthly too. `has_bookings` and `has_raffle_entries` open the reason sheet. `has_raffle_entries` needs plain words in selfServeErrors.ts.
5. No coming date (`has_coming_date` false, recurring events only; check `lifecycle_status` first): "No date announced yet", no ticket bar, no past date as headline, no date in share card or Google data. A link to a past night still shows that night.
6. Home / My events: "When is your next one?" when an event has no dates coming.
7. Old picked dates on one clear pattern (3+): suggest it, fill the sheet only, Save still needed.
8. Remove the "ask the team" text for picked dates.
9. Courses, festivals and one-offs look and behave as before.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: sign in, come back to the same sheet with the choices kept.
- No signal: choices stay on screen and it says not saved.
- Reload or Back: leave warning while unsaved; after a save show server truth.
- Second save: nothing changed = nothing sent; a repeat press sends once.
- Account type: team member without manage rights reads only; dancer gets no editor.
- Off or not loaded: no half-drawn sheet; the older editor still works if the editor v2 flag is off.

Also: version conflict keeps the choices with Try again; a paused event shows the sheet read-only.

## Rules
No new switch (undo = revert the PR). Must work with the feature flags as production has them today; say in the report which of the flags in `vite.config.mjs` the new screens depend on. Nothing spills sideways at 320 px; check at 390x844. Run tests, typecheck, lint and build before the push. Do not merge. Stop after the push and report.
