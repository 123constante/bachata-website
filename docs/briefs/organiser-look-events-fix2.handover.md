# Organiser Events look fix2 — handover

Fixes in `R4EventsV2.tsx` (display only, no model or css change):
1. Removed the "Events" kicker; big number and label now sit in the h1. Empty faces never had a kicker (title only), so none kept.
2. Event rows no longer end with a chevron; only the Past nights count row keeps one.
3. Spacing: number-label gap 10, kicker margin 6, section gap 24.
4. Opened Past nights list has no second heading (one "Past nights").
5. Row second line: leading full date text dropped, shown as place &middot; time; if not splittable it is left as the model gives it.
6. Redirect test asserts the landing path.

Notes: the exact mockup file for Events screens was not found in the repo (`docs/design/profile-dash/organiser-events-option-b.html` is a different design), so values follow the brief.
Checks: vitest r4 28 files / 436 tests pass; tsc 0 errors; check:mojibake clean.
