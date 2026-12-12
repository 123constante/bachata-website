# Fix round: website#3087 (event status wiring, flag organiserMatchEventPage)

Size: 4 files, 120 lines
Design: owner-approved frozen mockup `night-timeline.html`; spec values are in `docs/briefs/ev-shell-w2b.md`.

Read this brief with `git fetch origin brief/ev-shell-w2b && git show FETCH_HEAD:docs/briefs/ev-shell-w2b-fix.md`. Never run `gh api`.

Work ON the existing branch `claude/ev-shell-w2b` (PR #3087). Do not open a new PR. The original brief is `docs/briefs/ev-shell-w2b.md`.
Do not edit `v2/EventStatusSheets.tsx` or `v2/eventStatusModel.ts`. Flag off must keep today's DOM and words. All paths are under `src/modules/organiser/p3`.

## First: INVENTORY.md
Before building, write `INVENTORY.md` (scratch file, do not commit): every field, state and option of "Cancel every <day>" from the admin app, the current Website and the public page (no date rows, only past dates, a date today, coming dates all cancelled, mix; cancel reason; sold count) with what the screen does in each, file:line cited (`v2/EveryBody.tsx` `upcomingOf` and `cancelEventDo`, `v2/useEventStatus.tsx`), GAPs listed. End with a coverage count and paste it in the PR body.

## Fixes
1. **Cancel every <day> with nothing to cancel (13 of 43 live weekly events on prod).** Today `cancelEventDo` builds no steps, `saveNow` returns `{ ok: false, error: null }`, and every try says "Not saved. Try again.". New: when no coming night is left to cancel (use the same rows `cancelEventDo` cancels, so the two can never disagree), tapping "Cancel every coming <day> instead" does NOT open the cancel-all sheet. The End sheet stays open and shows `No coming <day>s to cancel.` through its `error` prop. Nothing is sent. With coming nights, behaviour is unchanged.
2. **One-off link status test.** `v2/OneOffBody.tsx` shows the link for anything `life` calls Live, which includes `pending_review` or null. Use the same strict `lifecycle_status === 'live'` test as `v2/EveryBody.tsx`.
3. **No "archived" pop-up flash after remove.** The original brief asked for a test and it is missing. Add one that renders the page through the real `WorkspaceGate`, removes, and asserts the archived pop-up is never shown, including when the workspace refetch returns archived. If it fails, fix the order in `v2/useEventStatus.tsx`.
4. Delete `docs/briefs/HANDOVER-ev-shell-w2b.md` from the branch and do not commit a new handover file. Put handover words in the PR body or the commit message.

## Tests
In `v2/__tests__/eventStatus.flag.test.tsx`. Fix 1: weekly with only past dates, tap, assert the words, no cancel-all sheet, no save call. Fix 2: `pending_review` one-off shows no link. Each new test must fail on the current head (fix 3 may already pass).

## Done when
`npx tsc --noEmit -p tsconfig.app.json` has 0 errors in your files and the organiser tests pass. Push to the same branch with `[worker-done <ticket>]` in the last commit subject.
