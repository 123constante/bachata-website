# BRIEF 4: account pages keep a clear way back to the dancer app

Fixes: F4 (P2), F9 (P3), F11 (P3). Repo: Website. Behind a switch, off. No code in this brief.

## Problem

From Me, "Account settings" and "Your areas" open dark public-site pages with search, menu and the full orange footer.

- Settings opened with `?from=app` shows "Back to Options". There is no Options screen: `/app/options` redirects to `/app/me`.
- Settings opened without it, Delete account, Your areas, My attendance and My tickets have no link back to the dancer app. Breadcrumb parents differ: "Your account", "Your dancer profile", "Account".
- My attendance: heading "My Event Attendance", breadcrumb "My attendance". The page is not linked from the app.
- Settings: "Sign out" is a small underlined text link; "Sign out of all devices" beside it is a full button.

## Scope

Wording and links only. Do not restyle these pages into the poster look (that is a bigger owner decision). Breadcrumbs go through `buildBreadcrumbs(routeId, ctx)` only; never hand-roll.

## Files (max 5)

- the account settings page (the file that renders "Back to Options": grep that string)
- `src/lib/accountRouting.ts` (where the back target is decided)
- `src/pages/MyAttendance.tsx` (heading; lines 188 and 202 "Browse events")
- the breadcrumb builder entry for these routes (grep `buildBreadcrumbs`)
- one test file

## Note for the PR body

This replaces the Back-to-Options wording that review 789 S1 kept on purpose (ProfileSwitcher.tsx:216, ProfileSwitcherR4.tsx:80, accountSettings.ts:32, accountRouting.ts:57 and the tests that assert it). Name 789 S1 in the PR and update those tests. With the switch off nothing changes.

## Acceptance test

1. For a dancer, Settings, Delete account, Your areas, My attendance and My tickets each show one back link with the same words, "Back to Me", going to `/app/me`. Table-driven test over the five routes.
2. With the switch on, "Back to Options" is never rendered for a dancer (`/app/options` only redirects to `/app/me`).
3. My attendance heading and breadcrumb use the same name.
4. "Sign out" is a button at least 44 px high, same style as "Sign out of all devices". It still opens the confirm step.
5. For an organiser-only user these pages are unchanged.
6. Switch off: unchanged.

## Screens to re-walk

`/app/me` then Account settings and back; `/app/me` then Your areas and back; `/account/settings/delete` (view only, type nothing); `/account/attendance`; `/account/my-tickets`.
