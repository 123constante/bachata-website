# Brief: Sign out of all devices never claims false success
Brief-version: 2
Branch: claude/signout-everywhere-honest
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 2 files, 120 lines
Design: no screen: none (db/docs/ci) - the existing "signed-out-locally" warning is reused, no new wording

## Goal
"Sign out of all devices" must not report plain success when the server refused the revoke, because other devices then stay signed in.

## What main lacks
- extends: sign out of all devices treats a refused 401, 403 or 404 revoke as success -- grep: signed-out-locally

## Files
- src/hooks/useAuth.tsx
- src/hooks/__tests__/useAuthSignOutEverywhere.test.tsx (new)

## What to build
1. In `signOut`, only for `everywhere` (scope "global"): a 401, 403 or 404 from `supabase.auth.admin.signOut` is not proof of revocation (an expired access token gets the same answer). Refresh the session once (`supabase.auth.refreshSession()`) and retry the revoke once with the new token. Success = "signed-out". Refresh fails, or the retry errors in any way = "signed-out-locally".
2. `everywhere` with no access token in hand = "signed-out-locally", not success.
3. Refresh and retry stay inside the existing SIGN_OUT_SERVER_WAIT_MS cap (3 s); running out = "signed-out-locally".
4. Ordinary sign-out (scope "local") behaves exactly as today, and sends no refresh.
5. The four-step order documented in `signOut` (server, device, leave, memory) stays. The device is always cleared. A refresh during step 1 must not leave a session or personal key in storage afterwards.
6. Check both callers that show the outcome (src/pages/AccountSettings.tsx, dancer-app OptionsScreen) really warn on "signed-out-locally"; report in the PR, do not edit them.
7. Keep existing comments; correct only the one that says 401/403/404 means already gone.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: no session and an ordinary sign-out stays "signed-out"; no session with everywhere gives "signed-out-locally".
- No signal: revoke throws or times out, device cleared, everywhere shows the warning.
- Reload or Back: after reload the device stays signed out, including when a refresh ran during sign-out.
- Second save: a second tap while the first runs must not show success for a refused revoke.
- Account type: n/a because sign-out does not differ by account type.
- Off or not loaded: client fails to load still returns "failed" and changes nothing.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests cover 401 then success, 401 then refresh failure, retry refused, timeout, local scope unchanged; existing sign-out tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
