# GAPS ev-shell r6 (walk 6, preview/ev-shell3 = 6201f5ff6, diffs in scratchpad d6)

Code read at C:/tmp/wt-prevhome (6201f5ff6). Spec values come from plans/specs/ev/night-timeline/ev-<case>.json.
Sizes are CSS px at 390x844 (the side-by-side images are 2x).

## Fixed since r5 (seen in the r6 shots)

- 1 tap scroll: ev-taps.cjs now scrolls to the top before the capture. The page behind every sheet is at the top.
- 6 footer widths, 7 doubled ghost gap, 8 grey band, 9 one-off rows (one-paused), 10 organiser name, 11 music,
  13 Sold 12, 14 ended chip highlight: all match now.
- 2 programme fixture: the timeline draws on ev-night and ev-one-night.
- 3 raffle seed: "12 In the raffle" shows. Guests is still missing, but the cause is the preview build (cause C below), not the seed.
- 18 Every layout: ev-every now matches the spec, except the tag (cause A).
- 5 "this night's price" / "No door this night": owner kept both (not a gap).
- 17 removed: owner decided the mockup is right (a Saturday party stays in the Fridays group). It is now cause F, a code gap.

## Causes, most cases first

### A. FIXTURE: Every-tab people have role 'teacher', so no "Not claimed" tag. 6 cases
Cases: ev-every, plus the Every page behind the sheet in ev-end, ev-pause-ask, ev-cancelall, ev-remove-sold, ev-remove-ask.
- Mockup: Sofia has the tag "Not claimed" (spec y296.7). Her pill is 164.3 wide, so James wraps to a second row and the Improvers block is 153.8 tall.
- Live: there is no tag. Sofia and James share one row, so the Improvers block is about 44px shorter and everything below it sits about 44px higher.
- Why: the fixture's `person()` at r4/__fixtures__/eventFixture.tsx:56 sets `role: 'teacher'` (or 'dj').
  `teachingIds()` at v2/NightBody.tsx:42 keeps only `role === 'teaching'`, so the Every tab (v2/EveryBody.tsx:194) asks about no ids.
  `useInviteTags` (NightBody.tsx:50) then never runs the unclaimed query.
  The seed at eventFixture.tsx:150 is correct. The night page works because its read uses 'teaching' (eventFixture.tsx:121-123).
  Real series.program rows store the PeopleRole words 'teaching' / 'djing'.
- Fix: eventFixture.tsx:56 becomes `role: type === 'dj' ? 'djing' : 'teaching'`.
- Type: fixture.

### B. SCREEN CODE: the night page keeps the old spacing that the Every tab dropped. 3 cases
Cases: ev-night, ev-one-night, ev-one-end (the page behind the sheet).
The spec timeline is the same on the night page and the Every tab: first slot y113.2, class open area 39.8, add button then chips 4px apart.
- Timeline top. Mockup: first slot y113.2. Live: about 7.5px lower.
  Cause: v2/nightBody.css:1 `.nb-root { margin: 8px 0 0 }`. Only the Every tab resets it (nightBody.css:33).
- Class blocks. Mockup: block h107.8, open button h39.8. Live: about 4px taller, and the pills about 4px lower.
  Cause: nightBody.css:9 `.nnt-open { min-height: 44px }`. Only Every resets it, at nightBody.css:34-35 (0, and 60 for a party).
- Add button to the chips. Mockup: 4px gap, chips margin `4px 0 0`. Live: 18px gap.
  Cause: nightBody.css:18 `.nb-chips { margin: 18px 0 12px }`. Only Every resets it (nightBody.css:36).
  The going card's own margin-top of 12 (nightHub.css:3) then gives the spec's 12px gap.
- Fix: in nightBody.css, set line 1 to `margin: 0`, line 9 to `min-height: 0`, and line 18 to `margin: 4px 0 0`.
  Add `.nb-root .nnt-party .nnt-open { min-height: 60px; }`.
  Then delete the four every-shell overrides at lines 31-36, because they become the base rules.
  The class open area drops to 39.8, as the frozen mockup draws it. The whole block stays the tap target, so this is not a tap-size regression.
- Type: screen code.

### C. PREVIEW BUILD: the "5 going" card and the Guests tile are switched off in the walk build. 3 cases
Cases: ev-night, ev-one-night, ev-one-end.
- Mockup: a going card (A B C +2, "5 going", y422.8 h56 on one-night), then three tiles: Sold 12 / Guests 4 / In the raffle 12.
- Live: no going card, and only two tiles (Sold, In the raffle).
- Cause 1: v2/NightHub.tsx:160 needs `p3GoingOn()` (screens/P3Going.tsx:11), which is `GOING_CHECKIN_ENABLED`.
  That is true only when `VITE_ENABLE_GOING_PREVIEW === 'true'` on a preview (lib/goingCheckin.ts:19-30).
- Cause 2: the Guests tile hides when `!flags.organiserGuestListLive` (v2/GuestSheet.tsx:24, NightHub.tsx:109).
  That flag reads `VITE_ENABLE_ORGANISER_GUEST_LIST_LIVE`.
- The preview script scratchpad/pv-ev.mjs:6 sets neither variable.
- The fixture seeds are right: the going key at eventFixture.tsx:146 matches useMyEventGoing (modules/going/useMyEventGoing.ts:49),
  and the guest key at eventFixture.tsx:141 matches useGuestRead (GuestSheet.tsx:20).
- Fix: add 'GUEST_LIST_LIVE' to the flags list at pv-ev.mjs:6. Also upsert `VITE_ENABLE_GOING_PREVIEW=true` for the branch
  (a separate key, because it has no ORGANISER_ prefix). Then redeploy the preview.
- Type: preview build script (outside the repo; I run it, no PR).
- NEEDS OWNER DECISION (release, not the walk): the going switch is OFF on production by owner decision (goingCheckin.ts:4).
  When organiserMatchEventPage goes on for everyone, the night page will show no "5 going" card.
  So prod can only match the mockup if the owner turns going on.
  Also check that production has VITE_ENABLE_ORGANISER_GUEST_LIST_LIVE=true; if it does not, the Guests tile will be missing on prod too.

### D. SCREEN CODE: the "Last night" note is not built. 1 case: ev-lastnight
- Mockup (spec):
  - Between Share (y157.5, h48, margin-bottom 10) and "Edit every Friday" sits div.note at y215.5, h80.3.
  - Note box: bg rgb(251,234,223), radius 12, padding 10px 12px, margin 0 0 12px, text centred.
  - Line 1: b "Last night: Fri 18 Dec", 15px/900, block.
  - Line 2: button.link "Keep it going", 15px/600, rgb(185,72,26), h40.
- Live: no note, so everything below sits about 92px higher.
- Cause: no code draws it. The words exist only in the old screens/StatusSheet.tsx:143.
  The My events home read has no end date (shared/homeModel.ts:23-41), so R4EventsMatch cannot know the last night.
- Fix (r4/R4EventsMatch.tsx, r4/r4EventsMatch.css):
  - Read `useEventWorkspace(cur?.row.id)` (shared/runCommands.ts:24) only when `evp && cur && isSeries(cur)`.
  - When `series.recurrence_rule.end.kind === 'until_date'` and that date is today or later, draw the note.
  - Place it after `top(head)`, before the "Edit every" link at R4EventsMatch.tsx:265.
  - Label: `Last night: ${dow.slice(0,3)} ${day} ${mon}`, using the existing `parts()`.
  - "Keep it going" sends the same repeat command the Every tab uses (v2/EveryBody.tsx:180-182: `dayChangeCommand(rule, weekday)` with payload `end: { kind: 'none' }`).
    Send it through the existing saveNow / series command path. Then refetch the workspace and home.
  - Add a busy guard, and an error line on failure.
  - New CSS class `.r4me-lastnote` with the spec values above.
  - The fixture already sets until_date 2026-12-18 on the workspace (eventFixture.tsx:157); no fixture change is needed.
- Journey difference (same batch): after "End after the last night", the mockup returns to My events
  (night-timeline.html:897, `home=true`). The real code stays on the event page (v2/useEventStatus.tsx:109).
  Change line 109 to `return done(P3_PATHS.events)`, so the note is what the owner sees next.
- Not a gap: the mockup strip still shows Fridays after 18 Dec. The fixture's FRIDAYS reproduce that, so the shot can match.
  Real data stops at the end date.
- Type: screen code (a save, so it needs a deep review).

### E. SCREEN CODE: one-ended shows the "nothing coming" line and a "+ New event" footer under the Finished block. 1 case: ev-one-ended
- Mockup: the Finished note at y57 (h235.9), "Past parties" at y304.9, then the tab bar. No other line and no footer.
- Live:
  - Above the Finished block: "Nothing coming up. Open a past party to run it again." This pushes the block down about 17px.
  - A sticky "+ New event" button above the tab bar.
- Cause: `face` is 'none-coming' (R4EventsMatch.tsx:165: no coming groups once the one-off ended).
  That draws R4EventsMatch.tsx:242 and the footer at R4EventsMatch.tsx:314-316. Neither checks `finShown`.
  The Finished block already has its own "Add an event" button.
- Fix: R4EventsMatch.tsx:242 becomes `face === 'none-coming' && !finShown`, and R4EventsMatch.tsx:314 becomes `(face === 'empty' || face === 'none-coming') && !finShown`.
- Type: screen code.

### F. SCREEN CODE + FIXTURE: after Remove, the removed series' chip stays selected and empty. 1 case: ev-removed (the owner kept the mockup)
- Mockup (spec):
  - Chips "Fridays" (on) and "Sundays" at y57, h52.3.
  - Then the toast at y123.3, "Next party" Sat 19 Dec Christmas Social at y178.5, and "Past parties" at y354.5.
  - No series head, no Share, no Edit every, no date tiles.
- Live: no chips, the toast on top, then the Bachata Sundays head, Share, "Edit every Sunday", the Sunday tiles, then Next party.
- Cause: the removed series is gone from the rows (eventFixture.tsx:103). So `series` holds only Sundays (R4EventsMatch.tsx:122):
  the chips need more than one (R4EventsMatch.tsx:244), and `cur` falls to Sundays (R4EventsMatch.tsx:130).
  The nav state carries only the toast words (v2/useEventStatus.tsx:121; MatchStates.tsx:15-29).
- Fix:
  - useEventStatus.tsx:121: add the removed series and its weekday to the state, e.g. `{ p3Toast, p3RemovedDay: 'Friday' }`.
    Take the weekday from the series rule or the first date.
  - MatchStates.tsx useCarriedWords: return `removedDay`.
  - R4EventsMatch.tsx: while `evp && carried.removedDay && chosen === null`, put a first chip `${removedDay}s` (on) in front of `series`.
    Draw the chip row when the total is 2 or more. Skip the head section (R4EventsMatch.tsx:260).
    Show "Next party" (R4EventsMatch.tsx:278) when `cur || ghost`. Tapping another chip clears it (`setChosen`).
  - Fixture: eventFixture.tsx:112 adds `p3RemovedDay: 'Friday'` to the ev-removed state.
- Type: screen code + fixture. This copies the frozen mockup's behaviour (the list does not jump after a remove).

### G. FONT EDGE / SUB-PIXEL: the ghost button label sits about 1px lower in the sheets. 5 cases
Cases: ev-end, ev-pause-ask, ev-cancelall, ev-remove-sold, ev-remove-ask ("Keep it on", "Back", "Keep it", "Pause it").
- The CSS matches the mockup class: v2/eventStatus.css:21, min-height 48, border 1.5, flex centred.
- There is no spec element for the sheet buttons, so I cannot pin a value.
- Fix: none now. In the next walk, read the computed `getBoundingClientRect` of the label and compare it with the mockup page.
  Act only if the difference is at least 1px in the DOM.
- Type: font-edge only (probably).

### H. FONT EDGE / SUB-PIXEL: the Finished pill and the block under it sit about 1px lower. 1 case: ev-ended
- Spec: span.live "Finished" y129.3, h23, padding 4px 10px, line-height 16.2. Then b.fintitle y157.5, margin-top 8.
- Code: r4/r4EventsMatch.css:77-79 gives the same values (line-height 16.2 / 1.35 at 12px, padding 4px 10px).
- Fix: none until a DOM read shows a real 1px difference. Same check as G.
- Type: font-edge only (probably).

### I. FONT EDGES on every case. 18 cases
Text anti-aliasing differs even where the layout matches. Cases where this is the only difference: ev-end-tonight, ev-paused,
ev-restarted, ev-liveagain, ev-one-paused.
It cannot be fixed in code. If one of these stays above 0.5%, use the per-row TEXT_AA waiver in bin/screen-ledger.mjs,
and only when the pixels otherwise match.

## Fix batches (5 files or fewer, 400 lines or fewer, no file in two batches)

- Batch 1, Sonnet (about 30 lines). Fixes A and B.
  Files: r4/__fixtures__/eventFixture.tsx (A: role words; F: add `p3RemovedDay: 'Friday'` to the ev-removed state at line 112) and v2/nightBody.css (B).
  Quick review.
- Batch 2, Sonnet, deep review (save) (about 150-220 lines). Fixes D, E and F (code).
  Files: r4/R4EventsMatch.tsx, r4/MatchStates.tsx, r4/r4EventsMatch.css, v2/useEventStatus.tsx.
  The state key `p3RemovedDay` must match Batch 1.
- Batch 3, me, no PR (2 lines). Fixes C.
  File: scratchpad/pv-ev.mjs (add GUEST_LIST_LIVE, and VITE_ENABLE_GOING_PREVIEW=true for the branch). Run it before the next walk.
- No batch: G, H and I. Measure them in the next walk.
- Order: Batches 1 and 2 run in parallel (they share no file). Then a new preview with Batch 3's script, then a walk and a shot-diff.

## Needs owner decision

- Going on prod (C): the mockup's "5 going" card shows only if the going switch is on. It is OFF on prod by owner decision.
  Either turn going on before this release, or accept the night page without the card on prod
  (a mockup change, or a ledger note that it matches with going on).

## Per-case table

| Case | Remaining causes |
|---|---|
| ev-night | B, C, I |
| ev-every | A, I |
| ev-end | A, G, I |
| ev-pause-ask | A, G, I |
| ev-paused | I |
| ev-restarted | I |
| ev-ended | H, I |
| ev-liveagain | I |
| ev-lastnight | D, I |
| ev-cancelall | A, G, I |
| ev-remove-sold | A, G, I |
| ev-remove-ask | A, G, I |
| ev-removed | F, I |
| ev-end-tonight | I |
| ev-one-night | B, C, I |
| ev-one-end | B, C, I |
| ev-one-paused | I |
| ev-one-ended | E, I |
