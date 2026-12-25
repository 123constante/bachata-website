# Brief: Profile button opens the right home with one loading screen
Brief-version: 2
Branch: claude/profile-tap-mockup
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 15 files, 600 lines
Design: https://claude.ai/artifact/7b8Enjmsb882tCZuZ6aUU3 (owner-approved, FROZEN). Source of the drawing: prototype/profile-tap/ on this branch.

## Inventory first
Before code, write docs/design/profile-tap/INVENTORY.md listing every screen state in prototype/profile-tap (shape organiser/dancer/unknown x loading/failed) and report coverage N of N in the PR body. (That one docs file is allowed beyond the Files list.)

## Goal
Tap Profile (or open /account): ONE loading screen, then the person's own home. The old "Your account" page and old "finish your profile" page never flash.
This branch already exists with the drawing on it: check it out, merge origin/main first. Do not start a new branch.

## What main lacks
- No single loading screen between a Profile tap and the person's own home -- grep: ProfileLoading
- The phone does not remember which home shape to draw for an account -- grep: bc_home_shape

## Files
- src/modules/dancer-app/gate/RedirectIfAllowed.tsx
- src/modules/dancer-app/gate/AllowedRedirect.tsx
- src/modules/dancer-app/gate/redirectModel.ts
- src/modules/dancer-app/gate/DancerAreaGate.tsx
- src/pages/Account.tsx
- src/components/AnimatedRoutes.tsx
- src/modules/organiser/p3/shell/P3Routes.tsx
- src/modules/dancer-app/shell/DancerAppRoutes.tsx
- src/lib/signedInHint.ts
- src/lib/personScopedStorage.ts
- package.json
- src/components/profile-loading/ProfileLoading.tsx (new)
- src/components/profile-loading/profileLoading.css (new)
- src/lib/profileHomeShape.ts (new)
- tests/e2e/profile-tap.spec.ts (new)

## What to build
1. MOVE prototype/profile-tap/ProfileLoading.tsx and profileLoading.css into src/components/profile-loading/ with git mv. The screen file is the approved drawing: do not rewrite it, only small additions. Point prototype/profile-tap/main.tsx at the new path. It only shows things; data and decisions stay outside. The dancer shape sits inside the real dancer shell (top bar and tabs); unknown shape is plain grey.
2. Buttons keep linking to /account. /account stays the ONLY place that decides. The decision rule is lib/accountRouting accountHome(); never write a second copy. Do NOT link buttons straight to a home: P3Routes and DancerAppRoutes have no profile check.
3. RedirectIfAllowed and Account draw only the loading screen until decided, never the old page. No PageTransition slide over the loading screen. When the decision is "stay" (old organiser link keys, gate refused, /account/dancer for someone who stays, set-up marker) the page draws as today.
4. /finish-profile: same loading screen while it is about to redirect to the questions or onward (unfinished dancer, or complete with onward target). Where it stays (failed read, organiser, set-up marker, poster rule) it draws as today. Never hide a finish screen that has typed input.
5. Unfinished profile beats organiser: they still reach the questions first. New organiser with no page still goes to start (r4Notices useNoPageRedirect).
6. DancerAreaGate sends a failed gate back to /account: /account must not loop. A test proves it.
7. src/lib/profileHomeShape.ts: remember per account (key bc_home_shape) which grey shape to draw, organiser or dancer. It picks the shape ONLY, never where the person goes. Register it in lib/personScopedStorage.ts so sign-out clears it. Unreadable or blocked storage = unknown shape.
8. Same loader as the Suspense/loading state in P3Routes (organiser home only) and DancerAreaGate, so shape does not change between steps. Preload the home code while deciding. Change no other organiser screen.
9. Failed read, or paused offline with nothing cached: "We could not load this" + Try again (the drawing's Failed state), never the old page. Try again refetches. After 15 seconds still loading: the same failed state.
10. Bottom tabs on the loading screen work like the real ones and go to that tab of that home. Back from a home returns to the page Profile was tapped from (replace redirects only).
11. signedInHint.ts: on an event subdomain a remembered signed-in phone sends Profile to https://www.<domain>/account (not /account/dancer), so organisers reach the organiser home.
12. Keep old comments true: update the comments that describe the old "draw today's page first" behaviour.
13. Tests: unit tests for each account type (finished dancer, unfinished, photo only, organiser, open request, old link keys, signed out, failed read, offline). tests/e2e/profile-tap.spec.ts: slow network at 390x844, record every screen between tap and home per account type, FAIL if the old account or finish page text ever appears, and check no sideways overflow at 320 wide. Add the spec BY NAME to test:e2e in package.json. Show the new tests fail on unfixed code. Update existing tests that expect the old behaviour.
Note: claude/editor-dead-code also edits P3Routes.tsx (small flag cleanup). Keep your edit there minimal; if it merges first, merge origin/main and keep its removals.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: Profile reads as sign-in; after sign-in the person returns to the page tapped from, as today.
- No signal: "We could not load this" with Try again, which works when signal returns; also after 15 seconds of loading.
- Reload or Back: /account decides fresh each time; Back from a home goes to the page before the tap, never a loading or old page.
- Second save: n/a because nothing is saved on the server.
- Account type: finished dancer to /app/home, unfinished to the questions, organiser and open request to organiser home, admin same as their type, gate refused keeps the old page.
- Off or not loaded: no new switch; the chunk retry stays as today and a failed lazy chunk never leaves a blank screen.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
