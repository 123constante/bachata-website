# New event page E1, fix round 2 (PR #3070)

Size: 5 files, 200 lines
Repo 123constante/bachata-website. Work on the EXISTING branch `claude/new-night-e` (head 9561d877b). Do not open a new PR. Flag `organiserMatchCreate` stays off.
Review: `docs/review/3070-r2.md` on branch `claude/review-3070-r2` (read it with git show).

## Files (only these, all under `src/modules/organiser/p3/new/`)
`model.ts`, `NewNightPage.tsx`, `sheetsD.tsx`, `newNightSheets.tsx`, `__tests__/newNightGaps.test.tsx`.

## Fixes
1. **Words that point at a missing button.** `liveBlock` adds " Save draft works now.", and `COPY.draftOnly` says "Save it as a draft for now". The New event page saves by itself and has no Save draft button. Give `liveBlock` an option that leaves out both (switch-off words then: "Going live needs the next platform update."). `NewNightPage` uses it. The 4-step create keeps today's words exactly. Update the test that expects the old sentence.
2. **Video sheet closes in the middle of an upload.** Its Close and Done are disabled while uploading, but tapping the dimmed background or pressing Escape still closes it, and the upload is lost. While an upload is running, background tap and Escape must do nothing. When it ends (success or failure) they work again. `VideoSheet` can report its busy state to the host with a prop; do not edit `sheetsNameDate.tsx`. A close forced by saving (`busy` on the page) is unchanged.
3. **Test that cannot fail.** The switch-off test ends its "4-step create appears" check with `.catch(() => undefined)`. Remove the catch and make the check real: it must fail on a blank screen.
4. **"Sent once" test counts too early.** Count the go-live command after the page has moved on to the event page, not right after the upload call.

## Tests
For fix 1: a blocked go-live on this page shows no "draft" words; the 4-step create's sentence is unchanged. For fix 2: background tap and Escape during an upload leave the sheet open; both close it afterwards. Run the new tests against the current head first where possible.

## Rules
HTML entities in JSX. Do not touch `useCreateSave.ts`. PR body from the template; both body check scripts exit 0.
