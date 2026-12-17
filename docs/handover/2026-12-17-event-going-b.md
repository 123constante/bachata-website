# Handover: event page Who's going box + everyone grid (job B of 3)

Ticket dt_4286f05f3366. Brief: `brief/event-going:docs/briefs/BRIEF-event-going-b.md` (v2). Branch `claude/event-going-b` from origin/main f2e8f6b. No PR (brief: push only).

## Done
- `RsvpBlock.tsx`: new box as in mockup v11. Pure mapping `whosGoingBox()` gives every state: signed in, going, signed out, guest, unfinished, no profile ("Set up my profile" -> `finishProfileHref(returnTo)`, the same place `SetupPromptCard` goes), saving, save failed / rate limit / not found / unknown (save-failed look), couldn't check own list (button off + Try again), loading (skeleton), list failed ("I'm going" stays usable), ended, ended and went, cancelled (+ going), paused (+ going), nobody yet ("1st / will it be you?"). No occurrence = no box.
- No untick: once going, a flat `role=status` label ("✓ You're going" / "✓ You went"); the box only calls `going.tap()` when the shared view's action is `go`. End-of-night re-check on tap kept. Optimistic count, rollback and one save in flight come from the unchanged `useNightGoing`.
- Faces: up to 5 overlapping 46px faces; your own face first as "You" (only when counted, i.e. profile not unfinished or missing); your own row removed by dancer profile id, or by first name when your page is hidden (`useMyDancerSummary`, read only when you're going). Names line "You, Ana and 5 others ›".
- `EveryoneGrid.tsx` (new, lazy): sheet, 4 across, gold rings (mockup `.cm-*` CSS scoped under `.eg-sheet`, 60px under 360px wide), asks `get_nights_going_v1` with p_limit 200 when opened; names already loaded show first, a failed read keeps them, "+N more" when the count is higher than the list. Names link to the dancer page with `emitProfileView` (context `event-page:going`); hidden page = name only. Escape, the dim backdrop and Close all shut it.
- `RsvpBlockPlaceholder.tsx`: now mirrors the box's loading look (title, glow box, three blank blocks). It still imports only the switch.
- Shared going module (`goingState`, `useNightGoing`, `GoingButton`, `GoingPeople`, `GoingPeopleSheet`, `goingCopy`) is **not changed**, so the festival hub and organiser screens behave as before. Its tests pass unchanged (343 tests).

## Tests
- `src/modules/event-page/bento/blocks/__tests__/whosGoingBox.test.tsx` (new, 37): every state, "no state with going=true has a button", own face/name rules, the grid merge.
- `tests/client/rsvpBlock.test.tsx` rewritten (18): mounted lazily like BentoPage; the exact go payload; already going sends no `set_my_going_v1` at all; grid asks for 200, links and counts a view; placeholder pinned to the box.
- Old-tile pins brought up to date: `tests/client/goingCritique.test.tsx` (the placeholder's message line became three blocks), `tests/client/eventSignInPrompt.test.tsx` (the 44px check now reads the box button's 52px class), `tests/regression/today/eventRsvp.today.test.tsx` (settled = skeleton gone; 14 snapshots updated on purpose, checked by eye: e.g. going = "4 / going / You, Ana and 2 others › / ✓ You're going"). These 3 files are outside the brief's file list; without these updates they fail against the new box.

## Checks run
- tsc run on the final commit: 0 errors (whole project).
- vitest: the files above + `src/modules/going` all pass.
- `npm run check:mojibake`: clean.
- `npm run build` ok. `check:chunk-cycles` and `check:bundle-budget` FAIL, but they fail **the same way on origin/main** (same lib-account <-> lib-event-rules cycle; /event 424.3 KB across 55 files on both). So this branch adds nothing to /event's first load.

## Not verified
- No browser walk at 390x844 / 320 / 1280: there's no `.env` in the sandbox, so the app can't reach Supabase. Needs a walk on the Vercel preview.
- No prod shape survey run by me; I relied on the feature doc's 2026-12-17 shapes (91 nights: going 0=87, 1=3, 2-8=1; photos 2).
- Under 360px the sheet faces shrink via CSS media query; not seen in a browser.
- `/code-review` not run (budget). `npm run pre-ship` and the full lint chain not run.
- Job C (auto-save after sign-in) isn't in this branch, by design.

## INVENTORY (event page Who's going box)
Sources: current Website `src/modules/event-page/bento/blocks/RsvpBlock.tsx` (main f2e8f6b), `src/modules/going/goingState.ts:240-330` (states), `goingCopy.ts:40-70` (words), `useNightGoing.ts:180-278` (reads/writes), `goingRpc.ts:39-65` (person fields). Admin app: no going controls (feature doc O1/A1). Public page = this box.

| # | Field / state / option | Main (file:line) | This branch | GAP |
|---|---|---|---|---|
| 1 | Title Who's going / Who went | RsvpBlock.tsx:82 | kept | - |
| 2 | Night line | RsvpBlock.tsx:69 (date + time) | date only | - (owner) |
| 3 | Count | GoingPeople going-count | big number | - |
| 4 | Faces (8 in a row) | GoingPeople.tsx:112-160 | 5 overlapping 46px + "You" | - |
| 5 | Person photo / initial / link / hidden page | GoingPeople.tsx:54-141 | same rules, box + grid | - |
| 6 | emitProfileView | GoingPeople.tsx:137 | grid cards | box faces open the grid, not a page |
| 7 | Everyone list (200) | none (8 max) | EveryoneGrid | - |
| 8-21 | States: loading, signed_out, anonymous, profile_unfinished (unfinished / no profile), can_tap, going, saving, error, rate_limited, night_ended (+going), night_cancelled (+going), event_not_live (+going), list failed, own list failed | goingState.ts:245-310 | all mapped in whosGoingBox | no_profile: main sent people to WhatsApp, now Set up my profile |
| 22 | Undo / un-go | goingState.ts:250,256,262,289 | removed on event page only | - |
| 23 | Sign-in prompt | RsvpBlock.tsx:128 | kept | - |
| 24 | Retry people / retry mine | RsvpBlock.tsx:95, GoingButton onRetry | kept | - |
| 25 | Placeholder | RsvpBlockPlaceholder.tsx | mirrors new loading look | - |

Coverage: 25 of 25 rows handled; 0 open GAPs (2 noted changes: no-profile destination, faces open the grid).

## Next steps
1. Walk the Vercel preview at 390x844, 320 and 1280 on a night with going > 0, plus signed out / going / ended.
2. Run `/code-review` (screens with saves = a risky class: one round).
3. Owner decides PR timing alongside job A (chat box, sticky bar, BentoPage) and job C (auto-save).
