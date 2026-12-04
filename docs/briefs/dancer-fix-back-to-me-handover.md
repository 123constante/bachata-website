# Handover: dancer-fix-back-to-me (dt_35b4941cdb6c)

Done (all behind new flag `dancerBackToMe`, VITE_ENABLE_DANCER_BACK_TO_ME, default OFF):
- `GlobalLayout` shows one "Back to Me" link (-> /app/me) on the five paths in `BACK_TO_ME_PATHS` (settings, settings/delete, areas, attendance, my-tickets); the old chevron is suppressed there.
- `components/account/BackToMe.tsx`: dancer = signed in with zero organiser profiles (same query as Account.tsx); organiser-only sees nothing.
- Settings: "Back to Options" hidden with flag on; foot "Sign out" becomes the 44 px outline button (still opens the confirm step).
- My attendance heading "My attendance" (matches breadcrumb) with flag on.
- Test: `components/account/__tests__/backToMe.test.tsx` (5 routes table-driven, dancer, organiser).

Left / next: replace review 789 S1 assertions only when the flag goes on by default (they still pass with flag off); browser walk at 390x844; PR body per brief (name 789 S1); /code-review.
Not verified: no browser walk, no real-data survey, no /code-review, PR not opened (gh unavailable by rule), Vercel preview not checked.
tsc (tsconfig.app.json) run: 0 errors in branch files (52 pre-existing elsewhere).

## Round 2 (dt_b201d6bdf063): review fixes
- `BackToMe` takes a `fallback`; it renders the page's old back control for organiser-only, signed-out, loading and read-failed. `GlobalLayout` now passes its chevron as that fallback (chevron hidden only when Back to Me actually renders). No more users without a back control.
- `AreaFrame` (non-pill header) mounts `BackToMe` on `/account/areas` with the Account link as fallback.
- New `components/account/__tests__/backToMeFlagOn.test.tsx`: flag ON, GlobalLayout x 5 paths (dancer: link, no chevron), organiser-only / signed-out / read-failed keep chevron, AreaFrame both ways, Sign out 44px button.
- Review 789 S1 (crumb keeps `?from=app` so "Back to Options" survives one tap) still passes flag off; with the flag on "Back to Options" is gone by design, so S1's assertions need replacing when the flag defaults on. Stale comments in ProfileSwitcher, ProfileSwitcherR4, optionsModel left (over the 5-file cap).
- Known gap: a user with both dancer and organiser profiles gets no Back to Me link (kept as is; keeps old back control).
- Not verified: AccountSettings "Back to Options" hidden and MyAttendance heading are source-regex guards only, not renders; no browser walk at 390x844; no real-data survey; no /code-review; preview not checked.

## Round 3
- Settings now hides "Back to Options" only when Back to Me really renders (shared `useShowsBackToMe`), so dual-role people keep a back control; removed the no-op `useLocation()`. Flag off unchanged.
- Tests: touched account tests + AccountSettings tests pass; tsc run on HEAD: 0 errors in branch files. Not verified: browser walk at 390x844, prod data shape survey.
