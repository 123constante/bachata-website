# Brief: top nav v2 leftover nits (W2 + P261 N2/N3), navV2 off
Brief-version: 2
Branch: claude/top-nav-v2-nits
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, 90 lines

READ THIS BRIEF WITH: `git fetch origin brief/top-nav-v2-nits && git show FETCH_HEAD:docs/briefs/top-nav-v2-nits.md`.
NEVER run `gh api` in this repo (it sits on a permission prompt forever).
Reviews behind the nits: `git fetch origin claude/review-2567-r2 && git show FETCH_HEAD:docs/review/2567-r2.md` (N2, N3) and `git fetch origin claude/review-2560-r2 && git show FETCH_HEAD:docs/review/2560-r2.md` (nit 1).

## Goal
Close the small leftovers from the top nav v2 reviews before the flag is ever turned on. Flag VITE_ENABLE_NAV_V2 OFF must stay byte-for-byte today's behaviour. No visible change with the flag off; no copy change.
Design: owner-approved mockup v6 (unchanged): https://claude.ai/artifact/By5MSavbL7xk81BqKzi3qs

## What main lacks
- N2 guard: F5 back() checks dismissing ref -- grep: ownEntry.current && !dismissing.current

## Files
- src/components/search/SearchOverlay.tsx
- src/components/search/__tests__/SearchOverlayNavV2.test.tsx
- src/components/GlobalHeader.tsx
- src/lib/featureFlags.ts
- src/components/__tests__/GlobalHeaderNavV2.test.tsx

## What to build
0. INVENTORY: not needed (no new screen, no new field; nits only). Say so in the PR body.
1. N2 (SearchOverlay.tsx ~108, the `!open` branch of the navV2 history effect): call `window.history.back()` only when `ownEntry.current && !dismissing.current`; reset BOTH refs either way. Test: X click (dismiss pending, no popstate yet) then `open` set false by the parent = `history.back` called exactly once.
2. N3 (same effect, ~119): if the component unmounts while open and `ownEntry.current && !dismissing.current`, remove the pushed entry with one `history.back()`. Use a separate unmount-only effect (empty deps reading refs) so the open/close effect's cleanup on re-render does NOT back. Test: render open, unmount, `history.back` called once; render open, X, unmount before popstate = still once total.
3. W2 spacer (GlobalHeader.tsx ~257): with navV2 ON and flags.searchV5 OFF, check the phone and computer bars at 390 and 1280 wide: the old HeaderSearch plus the `flex-1` spacer must not leave a squashed search or a double gap. If both grow, give only one of them flex-1 for that case. If there is no defect, leave the code, and say what you measured in the PR body. navV2 off: unchanged.
4. Flag comment (featureFlags.ts:19): it says the computer bar adds "Festivals, Sell tickets and a menu button"; GlobalHeader.tsx:49 says the computer bar is Tonight, Festivals, Venues, Community (Organisers in the menu). Make the comment match the code. Comment only.
5. 2560-r2 nit 1: in GlobalHeaderNavV2.test.tsx move the flag-off test out of the `navV2 on` describe into its own describe. No assertion change.
Not in scope: P261 N1 (network-panel check; done in the release walk).

## Checks before done
- `npx vitest run src/components/search src/components/__tests__/GlobalHeader` green; new N2/N3 tests FAIL on origin/main's SearchOverlay.tsx first (write that in the PR body).
- `npx tsc --noEmit -p .`: 0 errors in touched files. `npm run check:mojibake`.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
