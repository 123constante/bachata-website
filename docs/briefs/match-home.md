# Brief: Organiser Home matches its mockup (flag organiserMatchHome)
Brief-version: 2
Branch: claude/match-home
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, about 380 lines

## Goal
With the flag ON, the organiser Home (/account/p3, tab Home, flag organiserHomeV2 already live) looks exactly like the frozen mockup frames at 390x844 for these cases: tonight, after, salesoff, draftnight, draftphoto, sthalf, stcheck, stmore, stpay (specs below). Flag OFF = today's screen exactly (same DOM, same CSS).

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write or overwrite it. This work adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
Specs to build from (exact sizes, colours, text; build from them, not from a description): docs/design/match/home/<case>.md, one per case. Common shape of every frame, top to bottom: page title "Home" (centred, bold) with NO grey "Back to bachatacalendar.co.uk" bar; ONE bordered card (2px orange border, radius 18, padding 16, centred text) whose content changes by case; then the heading "Next 3 events" and a bordered list (1px, radius 16) of rows: name (bold, ellipsis) + "Fri 11 Dec · 12 sold" muted, and an orange outlined "Share" button (44px high) at the right; then "N things waiting for you" list (rows "<Name> hasn't joined yet" + "Teaching <class> at <event> on <date>." + orange outlined "Resend"); then one gold-border tile "3 answers left / Finish your profile ›"; then a full-width "+ New event" button; bottom tabs Home/Events/Tickets/You.
Card per case: tonight = kicker "Tonight · <name>", title "Scan tickets at the door", sub "9 of 12 are in.", orange button "Open door scanner", outlined button "See who is in". after = kicker "Last night · <name>", title "Send the next one to your group chats", sub "9 came in. 12 tickets sold.", button "Share your next event". Normal selling day (no card case in the list): title "Send it to your group chats", sub "12 tickets sold so far.", button "Share this event". salesoff = title "Turn on ticket sales", sub "People can't buy tickets for your events yet.", button "Turn on ticket sales"; list rows show "Sales off" (orange bold) instead of "N sold". draftnight / draftphoto = kicker "Tonight · <name>", title "Put it live to sell tickets" / sub "Dancers can't see it yet." / button "Put it live" (draftphoto: sub "Add a cover photo first." button "Add a cover photo"), then a Drafts box (see the spec file). sthalf / stcheck / stmore / stpay = the Stripe set-up cards (progress bar in sthalf; copy is in each spec file).
Live today: src/modules/organiser/p3/r4/R4HomeV2.tsx (card with 72px big number, one 52px button, list "Next 3 nights" of links) and R4Home.tsx (exports WaitingList(rows,pageId) = the "N things waiting for you" data with Resend; DraftsBox.tsx; StripeStatusCardV2.tsx). Data you need already exists there: nights, sold (door read totalCount), came-in (door read inCount), link + share (shareText), waiting invites + resend. Do not invent data; where a number is not available show what the live screen shows (no number), never a made-up one.

## What main lacks
- flag organiserMatchHome (new, VITE_ENABLE_ORGANISER_MATCH_HOME, in src/lib/featureFlags.ts, default false) -- grep: organiserMatchHome
- the mockup card/list/waiting/tile layout above -- grep: r4mh-

## Files
- src/lib/featureFlags.ts (add the flag next to organiserMatchCreatePicker)
- src/modules/organiser/p3/r4/R4HomeMatch.tsx (new: the flag-ON Home body. Reuse the V2 model r4HomeV2Of and the R4HomeV2 data hooks and handlers by importing or lifting them. Reuse the WaitingList data and handlers, restyled. Class names prefixed r4mh-)
- src/modules/organiser/p3/r4/r4HomeMatch.css (new: all r4mh- rules, values copied from the specs)
- src/modules/organiser/p3/r4/R4Home.tsx (one branch only: flag ON and organiserHomeV2 ON, render R4HomeMatch instead of R4HomeV2; the exit bar is handled in R4Shell below)
- src/modules/organiser/p3/r4/R4Shell.tsx (flag ON and Home path: do not draw the r4-exit bar; use the R4PickerCtx pattern already in this file; touch only that branch)
- src/modules/organiser/p3/r4/__tests__/matchHome.flag.test.tsx (new: flag off = old DOM; flag on = tonight shows "Scan tickets at the door", after shows "Send the next one to your group chats", salesoff shows "Sales off" tag and no sold number, Share on a row calls shareText, Resend calls resend)

## What to build
1. Read the nine specs, R4HomeV2.tsx, R4Home.tsx (WaitingList), r4HomeV2Model.ts, R4Shell.tsx (picker pattern), and src/modules/organiser/p3/new/__tests__ match flag tests for the flag/test pattern.
2. Add the flag. Build R4HomeMatch from the V2 model: same faces (none/saleoff/selling/tonight/after), new markup and CSS.
3. Font stack must be "Inter Variable" (plain Inter renders serif). Spec px values exactly; tap targets 44px+.
4. Keep every data-testid the old screen has where the element still exists; keep error and skeleton states exactly as V2.
5. Measure the flag-on preview at 390x844 against each spec's boxes; fix every pixel difference. Sections below the first 844px: scroll and compare to the same offsets in the spec.

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies run and the per-job table in the PR body; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
