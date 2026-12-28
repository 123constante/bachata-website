# Brief: name rule: the not-listed card on the Dancers page
Brief-version: 2
Branch: claude/name-rule-card
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 10 files, 500 lines
Design: branch claude/name-rule-draw at 2c9503777, folder prototype/name-rule/ (owner "Build this" 2026-12-28, version 1798421828-7eab, mockup FROZEN); approved page https://claude.ai/artifact/UCoRZaut8D1jQ6c3Q84EUm
MERGE IS HELD by the orchestrator: it merges together with admin PR 3797 (the database side). Do not merge.

## Goal
A signed-in dancer whose profile is not finished sees on /dancers why they are not listed and one way to fix it.

## What main lacks
- the not-listed card on the Dancers page -- grep: NotListedCard

## Files
- src/modules/community-page/CommunityPage.tsx
- src/modules/community-page/NotListedCard.tsx (new, moved from the drawing)
- src/modules/community-page/notListedCard.css (new, moved from the drawing)
- src/modules/community-page/ListedSlot.tsx (new, real data)
- src/lib/profileCompletion.ts
- src/pages/FinishProfile.tsx
- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx (path: find with git grep nextAfter)
- src/lib/publicName.ts
- src/components/CommunitySpotlight.tsx
- tests/client/notListedCard.test.tsx (new)

## What to build
`git fetch origin claude/name-rule-draw`; read prototype/name-rule/vite.config.mjs (COMMUNITY pairs) and ListedSlot.tsx. The drawing is the spec. Do not commit the prototype folder.
1. MOVE NotListedCard.tsx and notListedCard.css verbatim (git checkout from the draw branch; change import paths only, small additions allowed, no rewrites). Apply the COMMUNITY pair to CommunityPage.tsx.
2. ListedSlot.tsx asks the real data who is looking. Signed out: today's block, no card. No dancer profile row: no card. Teacher, DJ or organiser account (not dancer only): no card. Unfinished dancer: the card with their missing items (first name, city, dance role, photo). Loading: no flash of the card. No signal or a failed read: today's "Create your free profile" block, no card. Archived own profile: no card and no sign-up link; offer the site's existing "Message us" contact (reuse it).
3. After a save, refetch the community-profiles query (it has a 5 minute staleTime). Show "Saved. You are on this page now" only if their id is in the refetched list, and only once (one-time marker). A finished visitor otherwise sees no card and no line.
4. From the card, /finish-profile?returnTo=%2Fdancers asks only the missing required items, then returns to /dancers. It must not walk the later onboarding steps, and empty buyer_roles must not put roles first on this path.
5. Hide the completion banner on /dancers (BANNER_HIDDEN_ON in profileCompletion.ts).
6. publicName.ts and CommunitySpotlight.tsx: a blank first name with a hidden surname never shows any part of the surname.
7. Tests: every card situation in steps 2 and 3; step 4 asks only the missing items and returns to /dancers; step 6. Run new tests against unchanged main first.

## Prototype checklist
- [ ] Card "You are not on this page yet" with count, four items, one button, matching the drawing
- [ ] Short-name-only case reads "Your first name is too short" and the button reads "Fix my name"
- [ ] "Saved. You are on this page now" line after saving from the card
- [ ] Nothing spills sideways at 320 wide
TAP TABLE in the handover: button | destination.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, src/modules/raffle-win/**, the class join, teacher check, profile editor, claim, admin join and add person screens (another job), supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files (if a listed path is wrong, use the real one and say so in the PR).

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: Dancers page unchanged; public name screens refuse short names.
- No signal: Dancers shows today's block; a failed save keeps the typed name.
- Reload or Back: after a save, the saved line is not repeated and the card is gone.
- Second save: ignored while busy; saving the same name twice is harmless.
- Account type: card only for dancer-only accounts; the name rule applies to every person.
- Off or not loaded: no switch; no card until the profile is loaded.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
