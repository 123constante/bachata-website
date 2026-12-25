# Brief: Public raffle screens (event box, entry, festival, /raffles), the approved new look
Brief-version: 2
Branch: claude/raffle-public-screens
Lane: careful. Repo 123constante/bachata-website. Base origin/main. One PR. Model: opus.
Never merge, approve or apply to production. Stop after the push and report.
Size: 22 files, 1600 lines
Design: owner-approved drawing 2026-12-24 at commit 39853deb1 on origin/draw/raffle-job3-timeline; pictures in prototype/raffle-job3/shots (cases 4, 7, 8, 9, 10); the drawing's report is docs/handover/raffle-job3-draw-timeline.md on that branch.

## Goal
Owner clicked "Build this". One switch decides everywhere. An event with no raffle shows nothing. The screens were drawn on the real app files: move those files into main, then feed them from the new server read. Do not redraw or restyle.

## What main lacks
- the box never reads the per-date read -- grep: raffle_event_box_v1

## Files
- src/components/raffles/RaffleNightCarousel.tsx
- src/components/raffles/RaffleRedesignA.tsx
- src/components/raffles/RaffleWinnersWall.tsx
- src/components/raffles/raffleTimeline.css (new)
- src/components/raffles/raffleTimelineFonts.ts (new; the organiser branch claude/raffle-organiser-screens may add the same file, keep it byte-identical to the drawing)
- src/lib/raffleBoard.ts
- src/lib/personScopedStorage.ts
- src/hooks/useRaffleEventBox.ts (new)
- src/hooks/useRaffleSwitch.ts
- src/hooks/useRaffleBoard.ts
- src/modules/event-page/bento/BentoPage.tsx
- src/modules/event-page/bento/blocks/RaffleBlock.tsx
- src/modules/event-page/bento/modals/RaffleEntryDialog.tsx
- src/modules/event-page/sections/FestivalRaffleSection.tsx
- src/modules/event-page/utils/raffleCountdown.ts (deleted on the drawing)
- tests/e2e-phone/invite-w2-golive.phone.spec.ts
- the tests for these files that differ on the drawing branch, plus new tests

## What to build
1. Check out the drawing's src files listed above from origin/draw/raffle-job3-timeline. Main has not changed the drawing's files since; verify with `git log 39853deb1..origin/main -- <files>`. Never copy prototype/, docs/ or knip.json lines.
2. New hook over `raffle_event_box_v1(p_event_id, p_occurrence_id)` (live on prod; use rpcLoose). Reply: `{on, past, night, pastWinners}`. `night` has the keys of one `raffle_public_board_v1` night (parse it with the board's parser), present only when on and not past, at any distance. `pastWinners` is `[{firstName, avatarUrl, profileSlug}]`, only when on and past.
3. Event page box and festival box use this read for the date being viewed. They no longer use `useRaffleSwitch` + board for this. /raffles keeps the public board. Festival never follows legacy `has_raffle`.
4. Rules: read off or failed = no box at all, no other raffle text on the page. A failed background re-read never closes an open entry screen or clears the typed number. A past date shows its own winners (photo and first name) or nothing, no way to enter, no next raffle. A date more than 60 days away shows the box and the line "Winners can pick this event once it is less than 60 days away.". No "Entries closed" state. A photo that fails to load shows the avatar fallback with the name.
5. Keep the pool id and session id of an entry on the phone, so a number that fails WhatsApp after the dialog stopped waiting says why on the next visit of that box (`get_raffle_pool_wa_status_v1`). One shared check for event page and /raffles. Add the stored keys to the sign-out clear list in personScopedStorage.ts.
6. Query key `['raffle-box', eventId, occurrenceId]`. If `PUBLIC_QUERY_ROOTS` is on main (PR #3624), add `raffle-box` there with a test; if not, say so in the PR body.
7. Fix the phone spec: with raffle v2 the button reads "Enter the raffle".
8. Remove `useRaffleSwitch.ts` only if nothing uses it after 3. Leave other dead code (old dialog branch, old styles): it goes one release later.

## Things that can go wrong (test each)
- Today, day 60, day 61, day 90, past date, cancelled date, switched off after a win.
- Read fails while the entry screen is open: screen and typed number stay.
- Stored pool id from another phone or a removed row: nothing shown, keys cleared.
- Winner with no photo or a broken photo.
- Changing date on the page: the box follows that date, matched by id, never by date string.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the box and entry are public; same as signed in.
- No signal: box hidden until the read answers; a failed entry keeps the number and says it did not send.
- Reload or Back: state is read again; the stored ids survive reload.
- Second save: entering twice with one number gives "already in", as today.
- Account type: n/a because every visitor sees the same box.
- Off or not loaded: no box.

## Do NOT touch
EventCalendar.tsx and other density-exempt calendar files, src/components/ui/dialog.tsx, src/modules/dancer-app/** (own PR later), src/modules/organiser/**, supabase/**, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push. PR body has "## Verified on real data" (Shapes surveyed / Checks run / NOT verified) and "## Phone QA" (Sizes checked 390x844 and 320 / Walked / Not verified). Tests green, typecheck clean, `npm run check:mojibake`, `node scripts/check-knip.mjs` and `npm run check:dancer-area-isolation` pass, the checks CI fails most run before the push.
