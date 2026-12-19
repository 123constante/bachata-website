# BRIEF: remove the "Show my photo when I'm going" switch from the dancer Edit screen

Brief-version: 2
Repo: 123constante/bachata-website
Branch: claude/going-photo-switch-removal from main
Lane: normal, Opus. Small deletion, one PR.
Design: none (a control is removed; nothing new is drawn)
Size: 8 files, 250 lines
Feature file: C:/Users/ecual/.claude/plans/FEATURE-whos-going-faces.md (job E). Step 1 (DB) is merged and applied: admin#3619, the going readers show the photo for every public profile.

## What main lacks
- removes: the photo switch row on the Edit screen and every send of show_going_photo -- grep: `GoingPhotoSwitch` and `photoSwitchLabel` in src/modules/dancer-app and src/modules/going

## Files
src/modules/dancer-app/screens/edit/GoingPhotoSwitch.tsx (delete)
src/modules/dancer-app/screens/edit/EditScreen.tsx
src/modules/dancer-app/screens/me/model.ts
src/modules/dancer-app/api/types.ts
src/modules/dancer-app/api/errors.ts
src/modules/dancer-app/api/rpc.ts
src/modules/dancer-app/api/fixtures.ts
src/modules/going/goingCopy.ts
src/modules/dancer-app/screens/edit/__tests__/goingPhoto.test.tsx (replace)

## What to build
OWNER DECISION 2026-12-19: the photo shows for every public profile, so the switch goes. No flag: ships direct.
1. Delete GoingPhotoSwitch.tsx. In EditScreen.tsx remove the lazy import (line ~65) and the whole `GOING_CHECKIN_ENABLED && (<Suspense>...)` block with its comment (~lines 580-588). Keep the `Suspense` import (still used elsewhere). Remove `GOING_CHECKIN_ENABLED` import only if now unused.
2. model.ts: remove `show_going_photo` from the form draft type/seed (~212, 234), the `if (GOING_CHECKIN_ENABLED) candidate.show_going_photo = ...` line (~407) and the `|| key === 'show_going_photo'` in fieldForKey (~431). Remove `GOING_CHECKIN_ENABLED` import if unused.
3. api/types.ts: drop 'show_going_photo' from SAVE_KEYS (~114) so it is never sent; drop the type field (~53). api/errors.ts:70 label, api/fixtures.ts:73, api/rpc.ts:135 read: remove. If tsc complains about a generated type (src/integrations/supabase/types.ts), leave that file alone (the DB column still exists).
4. goingCopy.ts: remove photoSwitchLabel and photoSwitchLine (~72-73).
5. Replace goingPhoto.test.tsx with one small test file: the Edit screen has no switch named like the old label, and Save after editing another field sends a delta with no show_going_photo key. Delete the old UI and delta tests; keep nothing about the removed switch.
6. Words check: grep the whole repo for "Show my photo when I" and "This adds your photo": none left in src/ (tests/ snapshots too).
Do NOT touch: the Supabase generated types, any admin repo file, the faces tile or people sheet, raffle code.

## Done
npm run typecheck (or tsc), the tests you touched, and a grep proving no `show_going_photo` is left under src/modules except the generated types. Stop after the push and report. Do not merge.
