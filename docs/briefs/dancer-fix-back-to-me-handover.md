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
