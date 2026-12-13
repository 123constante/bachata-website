# Brief: extra date S3b: the "+ Add a date" button and the add form (flag organiserExtraDate, off)
Brief-version: 2
Branch: claude/extra-date-s3a
Lane: careful, Sonnet. Repo 123constante/bachata-website. Same PR (#3163) as S3a.
Size: 4 files, 390 lines
Design: docs/design/extra-date/ on branch brief/extra-date-s3b (48-floating-look, 49-floating-paused, 02-form-pre-filled, 05-added, 12-ten-extras, 13-finished, 14-paused, 15-day-taken, 21-past-day, 22-sending, 23-no-signal, 24-refused, 26-signed-out). Copy those sizes, colours and texts exactly (px, not rem). Garbled characters in the spec files stand for &lsaquo; &rsaquo; &middot;: write them as HTML entities in JSX.

## Goal
An organiser adds one extra date from the event page. S3a on this branch holds every rule and the send (shared/addDate.ts); this slice draws it. CI knip fails now because `sendAddDate` and two types have no user: this slice uses them.

## What main lacks
- no "+ Add a date" button and no add-date form -- grep: AddDateForm

## Files
- src/modules/organiser/p3/v2/AddDateForm.tsx (new)
- src/modules/organiser/p3/v2/addDate.css (new)
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/v2/__tests__/addDateForm.test.tsx (new)

## What to build
0. First write the inventory INTO THE PR BODY (no extra file): every field, state and option of this button and form, from the design files and shared/addDate.ts, each with file:line; report coverage (items covered / total) at the end.
1. Flag off: nothing changes, not one pixel. Flag on, in BOTH page looks (organiserMatchEventPage on and off): floating button per spec 48 (bottom right, above the bottom bar if there is one; never covers the last control, add scroll padding). Use `addDateButton(ws)`: `show:false` draws nothing; `blocked` draws the greyed button with that text shown (specs 49, 12, 13, 14). Not on the "every week" tab.
2. Form (spec 02), a full screen over the page: "Close", title "Add a date", the note line, a Date input (min today London, max today plus 12 months), the usual session blocks, the four tiles Venue / Price / Flyer / Description filled from the series&rsquo; usual values (NOT from a one-night change), the online-sales line only if online tickets are on, and one button "Add <weekday day month>". Default date: the first day from tomorrow that has no date. In this slice the blocks and tiles are read only (editing comes next slice): draw them as plain boxes, not as buttons.
3. Nothing is saved before the button is tapped. Tap: `sendAddDate`. While sending: "Adding&hellip;" (spec 22), button disabled, a second tap does nothing.
4. Success: close the form, reload the workspace (same reload the editor already uses), show the new date (`?night=<occurrence_id>`), toast "Date added" (spec 05).
5. Failure: `addDateProblem(error, date)` decides the line and action (specs 15, 21, 23, 24, 26). The form stays open with the date kept. open: "Open that date" goes to that night. bring_back: "Bring it back" uses the editor&rsquo;s existing bring-back for that date. retry: "Try again" resends with the SAME idempotency key. sign_in: "Sign in again" uses the app&rsquo;s existing sign-in path and the chosen date survives the trip (sessionStorage, keyed by series; cleared on success or Close). add: the normal button.
6. Idempotency key: same key while the date is unchanged, new key when the date changes. After a version_conflict reload the workspace so the next tap sends the new version with a new key.
7. Tap targets at least 44px. Phone back button closes the form, not the page.

## Tests
Table-driven render test: each addDateButton state; default date skips taken days; double tap sends once; each error action renders its line and control and keeps the date; key reused on retry, new on date change; flag off renders nothing.

## Do NOT touch
The density-exempt calendar files, src/components/ui/dialog.tsx, shared/addDate.ts rules (a small signature fix is allowed, say so), supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
Walk at 390x844 on the preview with mocked or prod-shaped data against the specs; PR body keeps "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and gets "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); PR title no longer says "no screen"; every CI step that applies is green, knip included; last commit subject ends with the [worker-done ...] marker.
