# Extra date S4a fix 4: phone Back from the add form reopens "All dates"

Size: 3 files, 120 lines
Design: docs/design/extra-date frames 28-33 (on branch brief/extra-date-s4)

Branch: claude/extra-date-s4a-list (PR #3178), head 7d58a36824eadfd2ef900af5e472f4db216b8384. Flag `organiserExtraDate`. With the flag off nothing may change.

Read the review first: `git fetch origin claude/review-3178-r4` then `git show FETCH_HEAD:docs/review/3178-r4.md`.

## B1 (blocker)
The live app is a data router (`app/entry.client.tsx`, `HydratedRouter`), so `navigate(..., { replace: true })` writes history a few microtasks later. In `EditorV2.tsx`, "+ Add a date" in the list replaces the list entry and opens the form in the same click; the form pushes its own history entry first, and the late replace then lands on the form's entry. Open the form only after the navigation has committed (for example `Promise.resolve(navigate(...)).then(...)`). Required:
- phone Back from the form closes the form only and leaves the editor on the same night; the list does not reopen, and the form's stored values behave as they did before the list existed;
- after closing the form with X or after a save, the next phone Back leaves the editor, never reopens the list.

## B2 (blocker, test)
`__tests__/datesPick.router.test.tsx` uses `BrowserRouter`, which writes history at once, so it cannot see this. Run the cases on `createBrowserRouter` + `RouterProvider` with the same async timing as `HydratedRouter` (an async pass-through `dataStrategy`). Add "+ Add a date, then phone Back" and "Add a date, X, then phone Back". Both must fail on 7d58a36824; say so in the handover with the run you did.

## Also
- N1/N2: a double tap on "Back" must not leave the editor, and a double tap on "All dates" must not push two entries. A ref guard is enough; test both.
- N5: give the `.ev2-sheet-title`, `.ev2-sheet-panel` and `.hint` rules in `datesSheet.css` the same extra class as the font rules, so `look.css` cannot win whatever the CSS order.

Leave N3 and N4 as they are. Another session works on the organiser screens: keep the `EditorV2.tsx` change to the dates-list wiring only.

Write docs/briefs/extra-date-s4a-fix4.handover.md: what was done, what was not verified.
