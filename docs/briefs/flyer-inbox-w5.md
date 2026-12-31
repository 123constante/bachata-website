# Brief: Flyer inbox card: new event, not sure, could not read
Brief-version: 2
Branch: feat/flyer-inbox-w5 (exists: continue on it, do not recreate it)
Lane: careful, Opus. Repo 123constante/bachata-website. One PR. Base: main.
Size: 15 files, 1400 lines (match.ts already built)
Design: branch feat/flyer-inbox-draw (ac7fe4a97), prototype/flyer-inbox/screens/flyer-inbox/ Card.tsx (NewCard 250-323, choose 325-347, AskCard 349-365, Picker 366-384) and NewSituations.tsx (110-139: organiser pick, monthly). Owner said "build this". Copy the drawn markup exactly.

## SECOND RUN: read this first
The first worker ran out of context by reading whole files and SQL. Never read a whole file over 20 KB or a whole migration: grep, then read the slice.
- Item 5 (match.ts and __tests__/match.test.ts) is DONE. Build items 1 to 4.
- Read docs/handover/session-handover-2026-12-31-flyer-inbox-w5.md on the branch: its "Facts read on production" and "Design settled, not built" hold. Its three open questions are answered below. PR text draft: docs/handover/flyer-inbox-w5-pr-body.md.
- Unread cards: a database job makes apply accept a card with status ready OR failed. So NEVER change the status of an unread card (today sendReady and choose() mark it ready): keep the pick on the phone, send apply on the failed card, and show the not_read words for a not_ready or not_read answer too.
- "Guest" is NOT an organiser. It is the drawn section under "Who is the organiser?" (NewSituations.tsx, kind who): a DJ or teacher on the flyer whose name two people share (pick one, none pre-picked) or who has no profile (add by name). Build it as drawn and save the guest in the new event programme (series.set_program session people; p3/data builders, import only). If that cannot be saved without a database change, stop and report. Organiser stays required for Go live.
- You may change the one "a new event" case in __tests__/changePlan.test.ts.

## Goal
An admin can put a brand new event live from a flyer (one date or every week), and can say which event a flyer is for when the match is unsure or the flyer could not be read.

## What main lacks
- No new-event save from a card -- grep: savePlan( in the flyer-inbox module
- No "It is a new event" choice -- grep: It is a new event in the flyer-inbox module
- A "New event" inbox row does not open -- grep: canOpen in flyer-inbox/cardData.ts (false for no match)

## Files
- src/modules/organiser/flyer-inbox/NewEventCard.tsx (new)
- src/modules/organiser/flyer-inbox/AskCard.tsx (new)
- src/modules/organiser/flyer-inbox/newEventPlan.ts (new)
- src/modules/organiser/flyer-inbox/__tests__/newEventPlan.test.ts (new)
- src/modules/organiser/flyer-inbox/__tests__/match.test.ts
- src/modules/organiser/flyer-inbox/__tests__/changePlan.test.ts
- src/modules/organiser/flyer-inbox/__tests__/inboxModel.test.ts
- src/modules/organiser/flyer-inbox/__tests__/applyCard.test.ts
- src/modules/organiser/flyer-inbox/Card.tsx
- src/modules/organiser/flyer-inbox/CardPage.tsx
- src/modules/organiser/flyer-inbox/NewSituations.tsx
- src/modules/organiser/flyer-inbox/applyCard.ts
- src/modules/organiser/flyer-inbox/cardData.ts
- src/modules/organiser/flyer-inbox/inboxApi.ts
- src/modules/organiser/flyer-inbox/match.ts

## Facts already checked (2026-12-31, origin/main; verify before relying)
- p3/new/model.ts exports savePlan, createPayload, coverCommand, blankCreate, missingForLive. savePlan order: series.upsert (create), cover, series.set_recurrence or add_date, series.set_program, series.set_lifecycle live. Series id is client-made (newSeriesId in shared/seriesCommands.ts); organiser goes in organiser_ids; city is the venue's (shared/createCity.ts).
- p3/new/useCreateSave.ts sends those one by one. Here send them as ONE batch: flyer_inbox_apply_v1's p_items (event_command_batch_p5, atomic), p_programmes []. No test exists for create-plus-live in one batch: read the latest batch and writer migrations in the admin repo; if a create or weekly rule cannot run in one batch, stop and report.
- Upload the cover first into the new series folder (uploadEventPicture, events/media.ts) and pass the url into savePlan.
- Go-live check (_series_go_live_check_p5, mirrored by missingForLive): venue with a city, a date, a session with a title and BOTH times, a flyer, how dancers pay (new events start with door).
- sendApply, coverFor and refusal are private in applyCard.ts, so the new save belongs in that file.
- Organiser rows: p3/new/adminPicker.ts (adminPickerKey, fetchPickerRows, whoPages; only live pages selectable). Venue: VenueSheet from p3/new/sheets.tsx (includes add a venue). Event search: fetchMatchData as the current Picker does.
- inboxApi readEvent does not expose sessions, description or venue address yet; the reader returns them.
- flyer_inbox_apply_v1 refuses a card that was never read (reason not_read). A separate database job removes that refusal and accepts failed cards. Show not_read plainly ("This flyer could not be read, so it cannot be saved yet. Try reading it again.") and keep everything typed.
- Monthly, course and festival: open today's create screens, handing over the picture with holdPasted (p3/v2/pastedFlyer.ts). Picture only.

## Owner rules (win over the drawing)
- No price anywhere: drop the drawn Price field. Never read, show or save prices or ticket links.
- No crop strips: the whole flyer only (tap to zoom).
- Go live also needs the end time: when it is missing, "Still needed: end time."

## What to build
1. New event card, as drawn: Name, Date, "How often?" (One date only / Every <weekday>), Starts, Ends, Venue (Change, list, Add a new venue), Description, "Not new? Pick the event it belongs to", "Go live". "Still needed" as drawn plus end time; a past date says "Pick a coming date first." Organiser: the drawn "Who is the organiser?" step; pre-picked only on an exact name match, with the drawn Guest section below it; Go live disabled until picked. Typed values survive every error, reload and Back.
2. After Go live: card done, link to the live event, public caches invalidated as other saves do.
3. Not sure / could not read / no match / match gone: AskCard as drawn, with candidate rows (not for unread), search, "It is a new event", and "Try reading it again" for unread. A picked event behaves as today; "new" opens the new event card (blank boxes when unread, with the drawn sentence).
4. A no-match row and card say "New event" and open the new event card. "Not sure which event" stays for real candidates only (example "Moonlight Social": nothing like it on the calendar must not ask "Which event is it?").
5. match.ts: two names that differ only in date or time words must not count as a sure match on the name. Add tests for it and for the no-match case.

## Do NOT touch
The calendar, the shared dialog component, the p3, shared and events folders (import only), the database folder, workflows, scripts/**, .env*, any file not listed under Files. If something needs another file or a database change, stop and report.

## What can go wrong (test each one)
Double tap; card saved on another phone; batch refused half way (nothing is created); retry after a lost answer (same series id and idempotency key, never a second event); cover uploads but the save is refused; venue without a city; venue added then Back; organiser list fails to load; date passes while the card is open; London clock change week; end time after midnight; a flyer with several dates or several events (keep today's handling).

## Six situations (build and test each line; the reviewer ticks each)
- Signed out: sign-in prompt, returns to the same card.
- No signal: the card stays with everything typed, says so, nothing is sent; works on reconnect.
- Reload or Back: same card, typed values kept; a done card says it is saved.
- Second save: replay answers ok, no second event.
- Account type: admin only; anyone else sees "No access".
- Off or not loaded: standard loading and error state with Retry.

## Done when
Before the PR says done, trace the new-event save to the live pages: what the public event page and calendar read for name, date, times, venue, organiser, cover and description; write the trace in the PR body. One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), 390x844 and 320 wide; typecheck and the flyer-inbox tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Do not merge, approve or label.

## Prototype checklist
- [ ] New event
- [ ] Organiser pick
- [ ] Not sure which event
- [ ] Could not read
End with a tap table (button | destination | prototype/OLD); any OLD row = not done.
