# Event page round 2, job 4: fix the independent review findings on PR #3486 (look change, no switch)

Brief-version: 2
Branch: claude/event-going-r2
Fix-of: #3486
Size: 10 files, ~300 lines (one screen, cannot be split)
Model: opus
Base: the branch head f7e70e414 (merge origin/main if it moved)
Design: docs/design/event-going-r2/mockup.md on branch brief/event-going-r2 (frozen)

An independent reviewer FAILED job 3. Fix what is below, in this order, push after each with [skip preview]. All rules of the first brief and finish2.md apply (fetch origin brief/event-going-r2, show docs/briefs/event-going-r2/brief.md and finish2.md). Never run `gh api`. Never edit the screen-check comparer.

## Owner decisions (2026-12-18, final)
- Font: keep the site's Inter. The mockup's Libre Franklin is a mockup mistake. In the screen-check cases add ONE exception for font-family and the text widths it causes, reason "owner click 2026-12-18: site font Inter; mockup used Libre Franklin". Do not add a web font.
- Saving: MATCH THE MOCKUP. While "I'm going" saves, the count stays as before the tap and your own face is not added; only after the save succeeds does the count go up and your face appear. Save fails: nothing changed, "Try again" as now.
- Accepted as is (keep exceptions with reasons): dimmed cancelled date tile, pop-up close is the shared dialog icon, tiles stay links, TICKETS bar line height, "Try again" 44px tap target.

## Inventory first
Before building, write INVENTORY.md (not committed): every field, state and option of the event page boxes and pop-ups from the admin app, the current Website and the public page, file:line cited, GAPs listed; extend the job 3 inventory. End the job with a coverage count (staged cases of 30, items matched).

## Fix (proof for each: the screen-check case passes or the exception is written)
1. BLOCKING bug: `src/modules/event-page/bento/blocks/RsvpBlock.tsx` ~line 68 `BOX_COPY.unfinished` is the hard-coded "Add your city and photo to say you're going." The text must follow what is really missing: use `unfinishedText(viewer.missing)` from `src/modules/going/goingState.ts` (fields first_name | based_city_id | dance_role | avatar_url). Table-driven test: every one-field and two-field missing combination gives a sentence naming exactly those fields; update `whosGoingBox.test.tsx` expectation (its row has missing city+photo, so it still reads "city and photo"). The screen-check case may keep its sample data (city + photo missing).
2. Optimistic count (owner decision above). Test: saving shows the old count and no own face; saved shows +1 and the face.
3. Headings "Group chat", "Who's going", "Dance level at the Social" run full width (390 at 390px, x=0) as in the mockup, text position unchanged (negative margin or full-bleed wrapper, not a padding change that moves text). Check at 320 and 768 too.
4. Share icon: the mockup puts it on the breadcrumb row at the top right (spec button.share ~340,114 at 390). The build puts it at the right edge of the title (`EventTopBoxes.tsx`, `absolute -top-[44px] right-0`). Put it where the spec says, icon about 20px, tap target 44px, covers nothing at 320/390/768/1280.
5. Everyone sheet with 23 people opens scrolled past its header ("23 going" at y 63.7 vs 202.7 in the spec). Prove whether the runner scrolls or the sheet height is wrong, and fix the real cause so the title and first row show.
6. Ended case: the build shows an extra "This night has finished / Friday 11 December" box with its own share icon (`NightNotes.tsx`) that the mockup's ended screen does not have. Compare with the ended spec PNG; if the mockup has no such box, remove it for the new look; if it is old-page stand-in, say so in the exception with the file and why.
7. Venue with no name and no address: must still hide the whole venue box (old `!hasVenue` rule; `BentoPage.tsx` ~421 puts venue in hiddenBlocks always, `VenueBlock.tsx:27` returns null, leaving an empty column). Restore the hide and add a test.
8. Stage the 5 missing cases: sold-out, not-on-sale-yet, choose-a-night, checking-tickets (env VITE_ENABLE_PUBLIC_TICKETING + VITE_ENABLE_EVENT_SHEET_BAR; answer the in-site ticketing probe RPC, see bento/InSiteTicketProbe.tsx) and guest-tapped (the preload's fake /auth/v1/user must be able to answer as an anonymous session for that case; that is your own preload file, allowed). Also `full-page` must scroll so the whole Who's going box is in the shot. A case you really cannot stage: leave failing and say why.
9. Tidy (no extra PR): remove `vi.mock('@/modules/event-page/bento/EventQuickActions')` from `__tests__/primaryKindNight.test.tsx` and `removedExtraDatePage.test.tsx`; delete the TapHintSticker lines in `scripts/dancer-area-isolation-allowlist.json` (~142, 433) if the isolation check still passes.
10. Browser walk at 320, 390, 768, 1280 again; look at every case PNG next to the spec PNG yourself.
11. knip, `npm run lint`, `npm run typecheck`, `npm run test:unit`. Fill PR #3486 body from `docs/handover/event-going-r2-pr-body.md` via the PR body helper in the first brief if available; update that file with the final coverage count (target 30 of 30 staged) and final screen-check output.

## Done
Handover and pr-body file updated (keep its two headings). Delete `docs/handover/event-going-r2.md` when nothing is left. PARTIAL only if something is really left, with the exact next step. Head commit subject ends `[worker-done <ticket>]`.

## What main lacks
- changes: review fixes for the event page round 2 -- grep: unfinishedText(viewer.missing)

## Files
src/modules/event-page/bento/blocks/RsvpBlock.tsx
src/modules/event-page/bento/blocks/__tests__/whosGoingBox.test.tsx
src/modules/event-page/bento/EventTopBoxes.tsx
src/modules/event-page/bento/BentoPage.tsx
src/modules/event-page/bento/blocks/VenueBlock.tsx
src/modules/event-page/bento/blocks/EveryoneGrid.tsx
src/modules/event-page/bento/blocks/NightNotes.tsx
scripts/screen-check.event-r2.cases.mjs
docs/handover/event-going-r2-pr-body.md
docs/handover/event-going-r2.md
