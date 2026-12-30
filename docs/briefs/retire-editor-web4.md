Brief-version: 2
Branch: claude/retire-editor-web4
Repo: website (123constante/bachata-website)
Lane: careful. Kind: ui.
Size: 3 files, 120 lines
Design: owner click 2026-12-30 in chat. One new line of words on the drawn flyer sheet, nothing else changes on screen.

# Website 4: a flyer pasted for one night is saved on that night only

The admin app can paste a flyer for ONE night of a repeating event or course. It will open `/account/p3/events/<series id>?night=<date id>&pasted=1`. Today the sheet ignores `night` and saves the flyer on the whole event. It must save it on that night only. No feature switch; undo = revert the PR. No database change. Typed input and the pasted picture are never lost on any error.

## What main lacks
- the pasted flyer sheet cannot save one night only -- grep: nightFlyerLine

## Files
- src/modules/organiser/p3/v2/PastedFlyerSheet.tsx
- src/modules/organiser/p3/v2/FlyerFromAdmin.tsx
- src/modules/organiser/p3/v2/__tests__/retireEditorPeopleFlyer.test.tsx

## Rules
- `?pasted=1&night=<id>` on an event that is not a one-off: "Use this flyer" saves ONE step, `occurrence.set_override` with `cover_image_url` on that date, through the editor's own save, with undo values from the date's `coverImageOverride`. No series step. Follow the night flyer save in NightBody.tsx.
- The sheet then says exactly: "It takes the place of the flyer on Sat 19 Dec only." (the night's own date, the app's existing short date format). Show this line for a night even when there is no flyer yet. Put the line's text behind a `nightFlyerLine` helper. Add no new styling.
- The "old flyer" for the button word ("Keep the old one" / "Not now") is the night's own flyer, else the event's.
- `night` that is not a coming, not cancelled date of this event: never fall back to the whole event and never save. Show no sheet. Say in the PR body what the editor shows then.
- `night` on a one-off: same as today (date and event together). No `night`: same as today.
- The festival admin page is unchanged (a festival flyer is for the whole event).
- After a failed save the picture stays and Try again works; the upload is reused; a second tap does nothing.
- Removing `pasted` from the address keeps `night`.

## Done when
- Tests fail without the change and cover: night save sends only the night step, the line shows the date, unknown or cancelled night saves nothing, no-night and one-off unchanged, failed save keeps the picture, second tap.
- Run the unit tests you touched, typecheck, lint and build.
- PR body gives the address format for the admin job and ticks the six situations.

## Six situations
- Signed out: sign in and come back with `night` and `pasted` still in the address; nothing is sent.
- No signal: say so, keep the picture, Try again works.
- Reload or Back: nothing was saved and the screen says nothing false.
- Second save: button off while sending; one request.
- Account type: the sheet follows today's editing rights.
- Off or not loaded: loading state or the screen as it is today; never save to the whole event while dates are not loaded.
