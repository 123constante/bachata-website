# GAPS ev-shell r5 (origin/main 494e3b6fd, flag organiserMatchEventPage, 18 cases at 390x844)

Method: compared mockup and live side by side for all 18 cases, then traced each difference to its code.
Paths are relative to src/modules/organiser/p3/ unless shown in full. Spec values come from
~/.claude/plans/specs/ev/night-timeline/ev-<case>.json.
I could not run the code or count pixels (the worktree has no node_modules), so the cases each cause fixes are judged by eye.

## Causes, most cases fixed first

1. TAP SCRIPT: the page behind a sheet is scrolled down. 7 cases: end, end-tonight, pause-ask, cancelall, remove-sold, remove-ask, one-end.
   The script taps getByText(t).last() near the page bottom and never scrolls back up. The mockup shows the page top behind the sheet.
   File: AppData/Local/Temp/claude/s/663033782543/scratchpad/ev-taps.cjs.
   Fix: once the sheet is open, scroll the window and the main scroll container to 0,0 before the screenshot.
   After this fix, end, end-tonight and remove-sold should differ only in font edges.

2. FIXTURE: no programme is seeded for each date, so the night timeline is empty. 3 cases: ev-night, one-night, one-end.
   NightBody.tsx:94-95 calls useDateProgramme(date.id), which reads ['occurrence-programme', id]
   (shared/selfServeApi.ts:329, rpc organiser_get_occurrence_programme_v1). The stub leaves that read pending.
   Fix: in r4/__fixtures__/eventFixture.tsx, seed one Programme per mockup date (editable true, version 1, sessions
   and sessionPeople as in the mockup timeline). The current programOf (L54-64) is seeded only as series.program.

3. FIXTURE: the Guests and raffle tiles are not seeded. 3 cases: ev-night, one-night, one-end.
   NightHub.tsx:103-131: Guests reads [GL_KEY, occurrenceId, 'names', '', PAGE] (GuestSheet.tsx:19); raffle reads
   raffleNightsQueryKey(seriesId) (events/raffle/RaffleParts.tsx:62). Live shows Guests hidden or "-" and raffle "-".
   Mockup: Sold 12, Guests 4, In the raffle 12; three tiles 114 x 109.9, gap 8, margin 12px 0 0, number 34px/800.
   Fix: seed a guest list of 4 names and raffle nights with 12 entries for the night shown.

4. FIXTURE (and maybe a flag): the "5 going" card is missing. 3 cases: ev-night, one-night, one-end.
   NightHub.tsx:155-163 shows it only when p3GoingOn() (screens/P3Going.tsx:11 = flags.organiserP3 && GOING_CHECKIN_ENABLED)
   and goingKeys.event(userId, 'series:<id>') has a night for this occurrence (going/useMyEventGoing.ts:50).
   Mockup: "5 going", faces A, B, C and +2 (30px, background rgb(15,118,110)).
   Fix: seed goingKeys.event(userId, `series:${seriesId}`) with a view whose slot is 'night' and a night for the
   occurrence (going_count 5, three people). Check that GOING_CHECKIN_ENABLED (src/lib/goingCheckin) is true on the
   preview. I have not checked its value.

5. SCREEN CODE: there is an extra "This night's price" link. 3 cases: ev-night, one-night, one-end. NEEDS AN OWNER DECISION.
   NightBody.tsx:233 renders nb-quiet "This night's price" between the tiles and the cancel area. The mockup has no
   such link: the tiles lead straight to "Cancel Fri 11 Dec" (button.quiet, margin 10px 0 0, 14px/600, rgb(179,38,30), h44).
   Fix, if the mockup wins: hide the link when the flag is on, or move it into Tickets. That takes away a feature, so ask the owner.

6. SCREEN CODE: the footer buttons are not equal widths. 3 cases: ev-night, one-night, one-end (and any shell footer).
   v2/EventShell.tsx:124-131 and v2/eventShell.css:15-19 use a flex row with .evs-btn at flex 1 1 0. Live, "See it as
   dancers see it" is wider than Share. Mockup: both 175 wide, ghost padding 4px 8px, 15px/600/18px.
   Fix: `.evs-page .evs-btns{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:<spec gap>}`.
   The cause is not proven; the long label's min-content width is the most likely reason.

7. SCREEN CODE: the gap above the ghost buttons in status sheets is doubled. 3 cases: pause-ask, cancelall, remove-ask.
   The panel is a flex column with gap 10 (eventStatus.css), and the ghost/keep buttons in v2/EventStatusSheets.tsx
   also get inline style marginTop:10 (L83, L100, L136, L161, L182). That makes a gap of about 20px where the mockup has 10.
   The sheet is about 10px taller. The confirm buttons have inline marginTop 12 (L134, L159); check this against the spec
   gap above the main button.
   Fix: remove marginTop:10 from the ghost buttons, then measure again. The remove-sold sheet (L187-189) and the end sheet already match.

8. SCREEN CODE: a grey band shows below the content on the My events states. 4 cases: paused, restarted, liveagain, ended.
   r4/r4EventsMatch.css:2: .r4me has a white background with margin -14px 0 -24px. The shell (#FDFDFD) shows below it.
   L60-62 fix this only for :has(.r4me-plain).
   Fix: apply the L60-62 white-background rule to every .r4me page, not only to .r4me-plain.

9. FIXTURE: the wrong list rows for the one-off states. 2 cases: one-paused, one-ended.
   eventFixture.tsx:90-103 rowsOf: one-paused = [ws('paused'),SUN,PAST] and one-ended = [ws('ended'),SUN,XMAS,PAST].
   Mockup one-paused: no chips; "Winter social" with a Paused pill; paused block; "Sat 19 Dec" row; Past parties.
   Mockup one-ended: no chips; Finished block; Past parties; no Next party.
   Fix: one-paused = [ws('paused'), PAST]; one-ended = [ws('ended'), PAST]. Then check that the code draws the
   paused one-off head and the "Sat 19 Dec" row. That is not verified yet.

10. FIXTURE: no organiser page name. 3 cases: one-night, one-end, ev-every (and the Every captures behind cancelall/remove).
    The workspace has organiser_ids [ORG] (L69-78), but ['org-organiser-pages', ORG] is never seeded, so the row shows
    E.organisersN(1) = "1 organiser" (OneOffBody.tsx:51-55, EveryBody.tsx:104).
    Fix: seed ['org-organiser-pages', ORG] = [{ id: ORG, name: 'Latin Nights London' }].

11. FIXTURE: the one-off music value. 2 cases: one-night, one-end.
    L69-78: default_music_styles for WS is ['Bachata','Sensual Bachata']; the mockup shows "Bachata, Sensual".
    Fix: WS music = ['Bachata','Sensual'].

12. FIXTURE: the "Not claimed" tag is missing on Sofia. Affects ev-every, plus the Every page behind cancelall/remove-ask.
    v2/NightBody.tsx:48-58 useInviteTags reads unclaimedKey(dateId, ids) = ['unclaimed-teachers', dateId, ...sortedIds]
    (v2/ClassInvites.tsx:93, rpc organiser_unclaimed_teachers_v1). The stub leaves it pending, so no tag is shown.
    Fix: seed that key with [{ profile_id: <Sofia id> }] for the date the Every tab shows. The ids must exactly match teachingIds(rows).
    Spec: tag 12px/700 rgb(107,95,87).

13. FIXTURE: the ticket is not tied to the night, so the tile shows "0 Sold". 1 case: ev-night.
    v2/EditorV2.tsx:93-96 counts a weekly night only when a ticket type has occurrenceId === picked.id. The fixture
    (L123) has one ticket type for the whole series. Fix: set occurrenceId 'fx-bf-4' (Fri 11 Dec) on the BF ticket type, or add a night ticket type.

14. SCREEN CODE: the chip is not highlighted on "ended". 1 case: ended.
    r4/R4EventsMatch.tsx:247 highlights the chip on `g === cur && !finShown`. The ev-ended mockup has the Fridays chip highlighted.
    Fix: highlight on `g === cur` (and check that no other case's mockup shows all chips off while Finished is shown: removed and lastnight do not).

15. SCREEN CODE: the Finished block is about 8px lower and taller. 1 case: ended.
    r4/MatchStates.tsx:80-93 and r4/r4EventsMatch.css:64-83. Spec: note y123.3 h235.9, padding 10px 12px; pill y129.3
    h23 (css L77 padding 4px 10px); title margin 8px 0 0; ghost margin 12px 0 10px; main h52 margin 12px 0 0; link h40;
    "Next party" at y374.2. Measure top and height against these values after cause 8. The offset may come from the
    chip row height (cause 14) and not from the block.

16. SCREEN CODE + FIXTURE: the "Last night" note is missing. 1 case: lastnight.
    No code draws "Last night: Fri 18 Dec / Keep it going". The only copy is in the old screens/StatusSheet.tsx:143.
    Spec: div.note bg rgb(251,234,223), radius 12, padding 10px 12px, margin 0 0 12px, y215.5 h80.3; b 15px/900 centred;
    button.link 15px/600 rgb(185,72,26) h40. The fixture also needs an end date (Fri 18 Dec) on bf('live') for the
    lastnight case. NEEDS AN OWNER DECISION: the mockup strip still shows dates after 18 Dec.

17. UNCLEAR (fixture or code): the "removed" case has a different list. 1 case: removed.
    Mockup: Fridays/Sundays chips (Fridays highlighted), the toast, then "Next party" Christmas Social Sat 19 and Past parties.
    Live: no chips; the toast on top; then the Bachata Sundays head, Share, "Edit every Sunday", Sunday tiles, then Next party XMAS.
    rowsOf removed = [SUN,XMAS,PAST]. The mockup keeps a Fridays group holding XMAS, which is a Saturday.
    NEEDS AN OWNER DECISION before any fix.

18. SCREEN CODE (not determined): the Every tab layout. 1 case: ev-every.
    The timeline starts about 8px low (spec div.date margin 2px 0 14px, first slot y113.2). The Name/Music rows are about 3px
    too high. In the Social block, the pills should sit at the bottom of the block (block h128, button.open h60).
    I did not read EveryBody.tsx / nightBody.css closely enough to give the line.

19. FONT RENDERING ONLY: text edges differ on every case, even where the layout matches. Cases where this is the only
    difference: paused, restarted, liveagain (after cause 8) and end, end-tonight, remove-sold (after cause 1).
    Not fixable in code. If this alone stays above 0.5%, the threshold or the capture needs an owner decision.

## Fix batches (5 source files or fewer, 400 lines or fewer, no shared files)

- A, fixture data: r4/__fixtures__/eventFixture.tsx only. Causes 2, 3, 4 (seed), 9, 10, 11, 12, 13, plus the lastnight
  end date from 16. About 120-180 lines. Fixes most of ev-night, one-night, one-end, one-paused, one-ended, and ev-every's tag and name.
- B, tap script: ev-taps.cjs (outside the repo). Cause 1. About 10 lines. Fixes the 7 sheet captures.
- C, sheets and footer: v2/EventStatusSheets.tsx, v2/eventShell.css (and v2/EventShell.tsx only if needed). Causes 6, 7. About 20 lines.
- D, My events: r4/R4EventsMatch.tsx, r4/MatchStates.tsx, r4/r4EventsMatch.css. Causes 8, 14, 15, 16 (code). About 60-90 lines.
- E, night and Every bodies: v2/NightBody.tsx, v2/EveryBody.tsx, v2/nightBody.css. Causes 5 (after the owner decides) and 18. About 30-60 lines.
- Run order: B and A first (largest effect, no UI risk), then C, D, E. Capture again after each batch.

## Needs an owner decision

- Cause 5: remove "This night's price" from the night page (the mockup has none), or update the mockup.
- Cause 16: should the lastnight strip still show dates after the last night (18 Dec)?
- Cause 17: in "removed", the mockup keeps a Fridays group holding a Saturday party. Is the mockup right?
- Cause 1: scrolling to the top before capturing a sheet changes how the walk is done.
- Cause 19: the font-edge floor may make 0.5% unreachable on some cases.

## Could not determine

- No pixel percentages of my own. Which cases end up within 0.5% after the fixes must be measured again.
- Whether GOING_CHECKIN_ENABLED is true on the preview (cause 4).
- The exact lines for the ev-every timeline offset, the row heights and the Social block (cause 18).
- Whether the paused one-off head and the "Sat 19 Dec" row draw correctly once the rows are fixed (cause 9).
- Whether the Finished block offset (15) is its own cause or comes from the chip row (14).
