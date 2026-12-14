# Brief: extra date S4b, remove an added date (flag organiserExtraDate, off in production)
Brief-version: 1
Branch: claude/extra-date-s4b-remove
Lane: careful, Sonnet. Repo 123constante/bachata-website. Base: main at a0985b3c6 or later.
Size: 5 files, 400 lines
Design: docs/design/extra-date/{06-remove-sheet,07-removed,08-tickets-sold-cancel-only,09-people-going-cancel-only,05-added}.json on this brief branch (brief/extra-date-s4). Every text, size, colour and gap comes from these files. Never build from the words below where a file says otherwise.

Never run `gh api` (it hangs on a permission prompt here). Read files with `git fetch origin <branch> && git show FETCH_HEAD:<path>`.

## Files
- src/modules/organiser/p3/v2/RemoveExtra.tsx (new: a React context for "the added date on screen", the link, the sheet, the cancel-only note)
- src/modules/organiser/p3/v2/removeExtra.css (new)
- src/modules/organiser/p3/v2/CancelNight.tsx (NightCancelArea reads the context)
- src/modules/organiser/p3/v2/EditorV2.tsx (provide the context around the night slot, only when flags.organiserExtraDate, the event is weekly and the picked date has added_by_hand === true; do not touch the DatesSheet line or the title line, another worker owns them)
- src/modules/organiser/p3/v2/__tests__/removeExtra.test.tsx (new)
Do not edit NightCard.tsx, NightBody.tsx, NightCancelled.tsx, DatesSheet.tsx, EventShell.tsx or V2Sheet.tsx. Both night layouts already draw NightCancelArea.

## Step 0: inventory first
Before code, write into the PR body every state of the night page's cancel area (event cancelled, series ended, night cancelled, live night; flag organiserMatchEventPage on and off) with file:line and what an added date must show in each. End with a coverage count.

## Behaviour
The date row from the server already carries added_by_hand, removable, tickets_sold, going, guest_list (shared/seriesModel.ts).
1. Added date, removable === true, today or later: "Remove this date" link (frame 05) INSTEAD of the cancel control. Also shown under a cancelled added date that is removable (the cancelled lines and "bring back" stay). Not shown when the event is cancelled or the series has ended (noButtons).
2. Tap: sheet (frame 06) built on V2Sheet with closeWord "Close": title "Remove <long date, no year>?", body, primary "Remove this date", secondary "Keep it". Phone Back closes the sheet only: use the same history mechanism the other sheets of this editor use. Buttons disabled while sending; a double tap sends once.
3. Send through the onSave the context gives (EditorV2's saveNow), one step: target 'series', part "date", order 0, version null, id = series id, command {kind:'series.remove_date', payload:{occurrence_id:<id>, remove_extra:true}}, options {noUndo:true}, label "Date removed". After success the page shows the next coming date (frame 07).
4. Refusals keep the sheet open with one line (role="alert"): error text containing "has_bookings" -> "Somebody has now bought or joined, so this date can only be cancelled."; "past_date" -> "This date has passed, so it cannot be removed."; anything else -> "That did not work. Nothing has changed."
5. Added date that is live and NOT removable: a note above the existing cancel control (frames 08, 09). tickets_sold > 0: "N tickets sold on this date, so it can only be cancelled." (1 ticket: "1 ticket sold ..."). Else going and/or guest_list: "4 people are going and 2 are on the guest list, so it can only be cancelled." with correct singulars ("1 person is going", "1 is on the guest list"), only the part that is above 0. Else: "This date has other records, so it can only be cancelled." The cancel control of an added date reads "Cancel <short date>" where the layout already supports a text link (cancelLabel); do not restyle the cancel control itself and do not change the cancel sheets.
6. removable undefined (old server answer) or date not added by hand, or flag off: today's screen exactly, no note, no link.

## Tests (write first)
Each numbered point above, both values of organiserMatchEventPage, the exact command sent, flag off renders no new text, a normal weekly date renders no new text. CI must be green. Do not add files beyond the list.
