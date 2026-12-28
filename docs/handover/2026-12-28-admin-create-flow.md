# Admin creates an event for any organiser: handover

Branch `claude/admin-create-draw`, PR #3853. Brief: `docs/briefs/admin-create-flow.md` on `brief/admin-create-flow`.

## Done
The whole brief is built, tested and pushed, on top of main `31a63a7`.

## Open
1. **PR #3853 still has its old title and body.** `gh pr edit` is refused in cloud sessions and the job forbids `gh api`. Title to use: `feat(organiser): admin creates an event for any organiser; step 1 asks How often`. The body is below; both PR body checks pass on it.
2. Preview URL for the body: the Vercel API is blocked from the session.
3. Decide which form opens in production. With `VITE_ENABLE_ORGANISER_MATCH_CREATE` on it is the one-page `NewNightPage`, not the drawn steps 2 to 4, and its Back goes to My events rather than step 1.
4. Walk with real saves, and the measured comparison with the drawing (the window's job).
5. `/code-review` was not run.

## Where things are
- Route and admin path: `CreateFlow.tsx` (`AdminCreate`). Step 1: `HowOftenStep` in `CreateStepsV2.parts.tsx`.
- One draft per organiser: `claimDraftFor`, `moveDraftTo`, `changeSeriesOrganiser` in `useCreateSave.ts`.
- Tests: `createAdmin.test.tsx`, `stepOne.test.ts`, `model.matrix.test.ts`, and `tests/e2e/walk-p3-create-kinds.spec.ts`.

## PR body

An admin can create an event for any live organiser. Step 1 asks one question, "How often?", for organisers and admins alike. No database change, no switch. Undo: revert this PR.

## What changed
- Admin: "Who is it for?" picker, then "For X" with Change on every create step. The organiser is only ever the picker row named by `?o=`.
- Step 1 is the drawn "How often?" screen. The kind tiles, "What's on?" and the pay question are gone.
- Every 2 weeks: the typed first date now sets the weekday. A one-day event's kind comes from its classes and parties when it is saved.
- A draft belongs to one organiser. Another organiser's draft is put away and comes back only for that organiser.
- Change after the early draft exists sends `series.set_organisers` on the same row. Admin go live first reads whose event it is, and stops if it is not only the picked organiser.

## Verified on real data
- Shapes surveyed: read-only counts on prod. Organiser pages: 52 pickable (live, `is_active` null or true), 1 live but switched off (greyed), 1 draft (greyed), 1 archived (not listed); every page has a city, 2 have no photo, longest name 34 letters. Events: one_off, recurring, course and festival, with 0, 1 or 2 organisers. No saved repeat uses a 2 week gap yet, so every 2 weeks has no prod example. Job 1 (`20270328100620 admin_flyer_upload`) is applied on prod.
- Checks run: see "Checks" below.
- NOT verified: real saves on prod or a preview (the window does that walk), the measured comparison with the frozen drawing, a real admin sign-in, the admin cover upload for another organiser, `check:self-serve` (this session cannot reach the database API).

## Phone QA
- Sizes checked: 390x844, 360x640, 320x640 (Playwright, made-up data, `walk-p3-create-kinds.spec.ts`, 7 of 7 passed). 0px wider than the screen on the picker, step 1 and the form. Step 1 choices are at least 44x44, none overlap, no text spills. Picker rows and search are at least 44px high.
- Walked: picker, greyed row, pick a 70 letter name, step 1, Next, step 2, Change, pick another. Organiser step 1 has no "For" line. Also the older form at 360x740 with its Sessions sheet.
- Not verified: contrast numbers, a real phone, steps 3 and 4 in the browser (unit tests only), the one-page form in the browser. The "Change" button is 40px high, as drawn.

## Checks
- Green: typecheck (0 errors), `check:knip`, `check:dancer-area-isolation`, `check:mojibake`, `check:legacy-tables`, `check:organiser-hidden-ids:self-test`, `check:p3-specs-not-skipped`, production build, and the phone walk.
- Unit tests, full run: 46,908 passed. 17 failed in 5 files, and the same 17 fail on main in this session: `integrityCouldNotRun` and four `*.contract` files. 4 more in `P3Routes.exits` were from this change (the first screen is now "Checking your access"); that test is updated and passes.
- Already red on main here, same result: `lint:architecture` (51), `check:rpc-typing`, `check:images`, `check:lazy-route-css` (same list of files), `check:bundle-budget` and `check:p3-refusal-reasons` (both cannot run here).
- `scripts/prepush-check.mjs` does not exist. The git hooks in `.githooks` did not run: the files are not executable in this checkout.
- GitHub checks were not read from this session.

## For the reviewer
- With `VITE_ENABLE_ORGANISER_MATCH_CREATE` on, the form after step 1 is the one-page `NewNightPage`, not the drawn "Name and date" steps. It has the "For" line, but its Back still goes to My events. This PR does not change which form opens. The production value was not readable from here.
- An organiser with 2 or more pages: step 1 now says Cancel and goes to My events, as drawn. Before, it went back to the page question.
- The early draft for an admin runs only when `organiserDraftV2` is on (`NewNightPage`: `organiserMatchCreate`).
- Organiser owners skip the go-live read-back: their access does not allow it.
- "Not live yet" is a screen rule only.
- Wording follow-up: `CreateFlow.tsx` (the older form) still says "Party, no times yet".
- While a save is half finished, Change is off, so the unsent parts are not lost.
- Tests changed because the brief removes what they tapped: the kind tiles are now "How often?" taps (`howOften.ts`), and the tile geometry walk now measures step 1. 24 test files that open this screen got a "not an admin" answer.
- `/code-review` was not run.

## Effect on requests reaching Vercel
None. Admins make 2 more Supabase reads when they open New event, and one more at go live.

Preview: not known from this session (the Vercel API is blocked). Needs owner: copy it from the Vercel comment on this PR.

| Button | Destination | prototype/OLD |
| --- | --- | --- |
| Picker: My events | My events | prototype |
| Picker: a row | Step 1, or back to the step Change was tapped on | prototype |
| Picker: Try again | Reads the list again | prototype |
| For line: Change | Picker | prototype |
| Step 1: Cancel (organiser) | My events | prototype |
| Step 1: Back (admin) | Picker | prototype |
| Step 1: Next | Step 2 | prototype |
| Step 1: Start from a flyer | Flyer reader | prototype |
| Step 2: Back | Step 1, same organiser | prototype |
| Step 2: + Add a class or party | Sessions sheet | prototype |

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDJW5gTxvfGg9ssD5r
