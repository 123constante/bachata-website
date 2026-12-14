# Brief: extra date S3c web-b FIX round (flag organiserExtraDate, off)
Brief-version: 1
Branch: claude/extra-date-s3c-web-b (PR #3168 is open; push to the SAME branch, head cc5f782e6, code same as 3e20a8c34. Do not open a second PR.)
Lane: careful, Sonnet. Repo 123constante/bachata-website.
Size: 5 files, 400 lines
Design: price sheet = mockup frame 04, every value written below. Nothing else on the form changes look.

Never run `gh api` (it hangs on a permission prompt here). Read files with `git fetch origin <branch> && git show FETCH_HEAD:<path>`.
Review to read first: docs/review/3168-r1.md on branch claude/review-3168-r1.

## Files
- src/modules/organiser/p3/v2/AddDateForm.tsx
- src/modules/organiser/p3/v2/AddDatePriceSheet.tsx
- src/modules/organiser/p3/v2/addDate.css
- src/modules/organiser/p3/shared/addDate.ts
- src/modules/organiser/p3/v2/__tests__/addDatePriceTimes.test.tsx
Do not edit SessionSheetV2.tsx, V2Sheet.tsx or EditorV2.tsx (other jobs own changes there). If a fix cannot be done without them, stop and report.

## Step 0: inventory first
Before changing code write INVENTORY.md text INTO THE PR BODY or handover: every field, state and option of the price sheet and the time editor, from the admin app, the current Website and the public page, each with file:line, GAPs listed. End with a coverage count (items covered / total).

Write each test first and see it fail on 3e20a8c34.

## Blocking
B1 + B2 (CHANGED after fix round 1: do NOT send set_session_delta). Session edits are sent as ONE new command, {kind:'occurrence.set_programme', payload:{sessions: buildPayload(rows)}}, with the same buildPayload NightBody.tsx uses and the COMPLETE session set of the date. The server side of this kind is built in parallel in the admin repo (branch claude/extra-date-s3c-db2); build the client to this contract, mock the RPC in tests. Remove the occurrence.set_time first-start/last-end shortcut. Send nothing when sessions are untouched. Tests: (a) class 19:00-21:00 + party 21:00-02:00, move class start to 20:00: the party still ends 02:00; (b) change only the party start: the command carries it; (c) change title, type or a DJ in the sheet: the command carries it, and the block shows "changed" (send only what organiser_set_occurrence_programme_v1 accepts for an existing session; if the sheet offers an edit the server refuses on an existing session, disable it with a reason if possible in your files, else report it); (d) untouched form sends p_date_commands [] as today; (e) "Back to the usual times" restores everything and sends nothing.
The sheet's Remove button: pass the real count of remaining classes/parties, and make Remove work (that block disappears for this date only and is sent as removed, "Back to the usual times" brings it back). With one left it stays disabled with the sheet's own reason.

B3. Phone Back with the time editor open closes only the editor. Route it through the same history entry mechanism as the other sheets (`openSheet` / `sheetOpen`). Also: closing it with X or Done must leave the history balanced. Test popstate with the editor open: form stays, earlier typed changes stay, stored keys not cleared.

## Price sheet must match the mockup (390px wide, all px, not rem)
Own markup and classes in AddDatePriceSheet.tsx + addDate.css (no V2Sheet: no grab handle, no round X). Keep role=dialog, aria-modal, scrim tap closes, phone Back closes (existing history mechanism), body does not scroll behind, sheet scrolls if the keyboard covers it.
- font: the same family as .adf. scrim rgba(20,8,0,.45), sheet at the bottom: background #fff, radius 22px 22px 0 0, padding 16px, flex column, gap 10px.
- header: height 40px, title "Price" 19px/700 rgb(29,10,3); right: text button "Close" 19px/600 rgb(185,72,26), no background, no border.
- labels 12px/400 rgb(107,95,87): "Price at the door (&pound;)", "Online ticket (&pound;)" (more than one paid type: keep the existing per-type label). Input under label, margin-top 3px: height 50px, width 100%, 12px/600 rgb(29,10,3), padding 12px, border 1px solid rgb(185,173,162), radius 12px, background #fff. Do not let iOS zoom or restyle it: keep 12px as drawn.
- "For <weekday> <date> only." 13px/400 rgb(107,95,87), line-height 17.55px.
- "Done": 52px high, full width, background rgb(29,10,3), white 15px/700, radius 14px, no border.
- "Back to the usual price" (only when changed): same size as Done, white background, 1px solid rgb(185,173,162), text rgb(29,10,3).
- error line under its field: existing .err wording, 12px.
Every colour set explicitly on the element (the global button styles turn buttons orange).

## Small ones from the review
- Price box summary shows door AND online whenever either changed ("&pound;10 door &middot; &pound;9 online").
- Online price fields only for ticket types the server accepts: kind 'night' (read `kind` with the ticket types; if TYPE_COLS lives outside the files above and cannot be extended from them, report it).
- addDate.ts: plain sentences for `night_cancelled`, `command_failed` and the envelope-level `invalid_payload: owner_add_date_v1 ticket.night_price payload`.
- Write &pound; as an entity in JSX strings.

## Done
All tests pass, tsc clean for branch files, pushed to claude/extra-date-s3c-web-b, handover lines appended to docs/briefs/extra-date-s3c-web-b.handover.md.
