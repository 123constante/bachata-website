# Brief: Create page picker matches its mockup (flag organiserMatchCreatePicker)
Brief-version: 2
Branch: claude/match-create-picker
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, about 80 lines

## Goal
With the flag ON, the "Which organiser page is this for?" screen (/account/p3/create when the login has 2+ organiser pages) looks exactly like the frozen mockup frame new-night/starter-two-picker at 390x844. Look only. Flag OFF = today's screen exactly (same DOM, same CSS).

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write or overwrite it. This work adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
Spec to build from (exact sizes, colours, text; build from it, not from a description): docs/design/match/create-picker/starter-two-picker.md. Mockup frame has: NO grey "Back to bachatacalendar.co.uk" bar, NO Organiser header, NO bottom nav, NO "New event" h1; only a text back link "‹ My events" (orange, 15px/600, at 16,10, height 40), then the big title (23px/700 centred, margin 24px 0 16px), then the page tiles (2px border, radius 18, white), then the grey note. Background white.
Live today: R4Shell draws the exit bar (r4-exit) and bottom nav (r4-tabs); StartScreen's Screen wraps in P3PushedShell (header "‹ Events" + h1 "New event").

## What main lacks
- flag organiserMatchCreatePicker (new, VITE_ENABLE_ORGANISER_MATCH_CREATE_PICKER, in src/lib/featureFlags.ts, default false) -- grep: organiserMatchCreatePicker
## Files
- src/lib/featureFlags.ts (add the flag next to organiserReviewMatch)
- src/modules/organiser/p3/r4/R4Shell.tsx (flag ON and path is the create picker, i.e. pathname under `${P3_BASE}/create` showing the picker: do not draw r4-exit and r4-tabs. Touch ONLY this branch; other match flags edit this file too)
- src/modules/organiser/p3/new/StartGate.tsx (flag ON, `pick` screen only: render the mockup's structure: back link "‹ My events" to the events list, no h1 header, title, tiles, note. Flag OFF branch untouched)
- src/modules/organiser/p3/new/create.css (flag-scoped rules only, under a `[data-mcp="on"]` scope or similar; no change to existing rules)
- src/modules/organiser/p3/new/__tests__/matchCreatePicker.flag.test.tsx (new: flag off = old DOM; flag on = no h1 "New event", link text "My events", tiles still call go(id), disabled tile still disabled)

## What to build
1. Read the spec md and src/modules/organiser/p3/onboarding/ObShell.tsx + __tests__/reviewMatch.flag.test.tsx (the earlier flagged match job: copy its pattern for flag, scope attribute and test).
2. Add the flag. Hide exit bar and bottom nav in R4Shell for the picker only when the flag is ON.
3. In StartScreen, `pick` case only, flag ON: replace the P3PushedShell header with the mockup's back row, title and tiles. Keep every data-testid, the disabled "Cannot take new events right now" tile state, and the navigate logic.
4. CSS values exactly as in the spec (font sizes, colours rgb(29,10,3) / rgb(185,72,26) / rgb(107,95,87), tile border 2px solid rgb(232,226,220), radius 18px, initials face 30px circle rgb(15,118,110) white 12px/700).
5. Measure on the flag-on preview at 390x844 against the spec boxes; the tile at y=152.1 height 92.9 and the note at y=356 are the checks. Fix any pixel difference.

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
