# Handover: pause-until W7 (hero date tile shows the back-on date)

Ticket dt_f01d7bdb712e. Branch `claude/pause-until-w7`, base origin/main ebfe3ed.

## Done
- `DateBlock` takes a new `backOn` prop. `backOnDateParts(backOn, now)` builds WEDNESDAY / 20 / JANUARY
  from the YYYY-MM-DD key (isRealDateKey + londonTodayKey + keyToUtcNoon, formatted in UTC; no local
  `new Date()` parsing). Same validity rule as the banner's `backOnLongLabel`: real key, today or later (London).
- Gate lives in one exported helper `tileBackOn(flags.pauseUntil, page.isPaused, page.backOn)`; BentoPage
  passes it. Flag off / not paused / no date / past date = null = today's tile unchanged. Cancelled and
  ended paths ignore backOn. `buildDateLabel` untouched.
- Tests: `src/modules/event-page/bento/blocks/DateBlock.pausedBackOn.test.tsx` (flag on/off, no date, past,
  today, not paused, cancelled/ended, invalid strings, BST 2026-07-01, winter 2027-01-20, backOnLongLabel BST).
- Inventory: `docs/handover/pause-until-w7-INVENTORY.md` (2 GAPs: cover date label, share subtitle).
- Item 5 (banner weight): read `src/index.css` (base layer only sets h1/h2 weights and organiser-scoped
  classes; no `font-synthesis`, no `[role=status]` rule, no global div font-weight reset), `tailwind.config.ts`
  (no fontFamily/fontWeight override), fonts (`@fontsource-variable/inter` = variable 100-900, imported in
  `src/main.tsx` and `app/root.tsx`). No source cause found, so EventPausedBanner.tsx is NOT changed.
- Item 6: no change to the change-date sheet.

## Verified
- `npx vitest run src/modules/event-page`: 57 files, 520 tests pass.
- tsc run on branch head: 0 errors in branch files.
- `npm run check:mojibake`: clean.

## Not verified
- No browser walk at 390x844 (cloud worker, brief says cannot walk). Dell walk should check the tile and
  measure the banner heading's computed font-weight (item 5: source shows nothing overriding `font-bold`;
  possible causes outside source: font not yet loaded / fallback face, device rendering).
- No real-data shape survey run this slice (tile logic is pure on `back_on`; W5 surveyed the paused shapes).
- PR not opened by this worker (brief forbids gh api; plain git only) - needs orchestrator/owner to open it.

## Next
- GAPs #4/#5 in the inventory if the owner wants every date on the paused page to agree.
