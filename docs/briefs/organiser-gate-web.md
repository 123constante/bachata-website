# Brief: Organiser gate: Website half
Brief-version: 2
Branch: claude/organiser-gate-web
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 5 files, 150 lines
Design: docs/design/organiser-gate/ (spec md per state: no-profile, rare-refusal, back-after-finishing, finished-profile; frozen mockup, owner "Build this: Smaller" 2026-12-19)

## Goal
A signed-in person with no finished dancer profile who opens /start-organiser goes to the live Finish screen first, and comes back to the who step. If the server later says profile_incomplete, show the refusal screen (spec rare-refusal) with a Finish button, never the generic failure. Who-step label changes. Website half only: ships first, inert until the DB gate (separate admin PR) is applied. No switch.

## What main lacks
- Who step label asks what do you call your events -- grep: What do you call your events
- Profile gate on start-organiser route -- grep: startOrganiserGate

## Files
- src/modules/organiser/self-signup/SelfSignupPage.tsx
- src/modules/organiser/self-signup/selfSignupModel.ts
- src/lib/accountRouting.ts
- src/lib/__tests__/accountRouting.test.tsx
- src/modules/organiser/self-signup/__tests__/selfSignup.test.tsx

## What to build
0. Write INVENTORY.md first (every state and option on /start-organiser and Finish, file:line); report coverage count at the end.
1. accountRouting.ts: add /start-organiser to the gated targets (isDancerGatedTarget, via the gated-path list) so FinishProfile hides Skip and says the existing DANCER_GATE_REASON. Update accountRouting.test.tsx rows by design (isSignedInOnlyTarget, focusChrome not-now target): /start-organiser must NOT become signed-in-only: signed-out visitors still reach the email step.
2. SelfSignupPage.tsx: AFTER the flag check (flag off stays NotFound) wrap the body in DancerProfileGate so a signed-in no-profile person is sent to /finish-profile?returnTo=/start-organiser BEFORE the who step. Signed-out visitors and finished profiles see no change (test both). Do not add sessionStorage save/restore: nothing is typed before the gate (owner decision).
3. selfSignupModel.ts refusalView: reason profile_incomplete => new action finish_profile; selfSignupApi onboardOrganiser/parseOnboardResult must map BOTH ok:false reason profile_incomplete and an rpc error whose message contains profile_incomplete to that refusal (not kind failed). Refusal screen renders exactly spec rare-refusal.md: Step 1 of 2, h1 Finish your dancer profile first, Still to add list, button Finish my profile (navigates to finishProfileHref(/start-organiser)), hint You will come back here to create your page. You may need to type your details again.
4. Who step: label aria and visible text Organiser name => What do you call your events? with placeholder For example: Latin Nights, and city label as in spec back-after-finishing.md. This is a visible live change (owner saw it).
5. Tests per failure: profile_incomplete as ok:false, as rpc error text, unrelated error still generic; double tap on Create my page; gate loading shows the checking skeleton; admin and finished profile unchanged.
6. Build the visible screens from the spec md files (exact CSS, sizes, text), not from description. Screen check at 390x844 against the spec PNGs.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
