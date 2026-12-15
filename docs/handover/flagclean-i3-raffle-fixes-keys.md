# Handover: flag cleanup I3 — remove raffleWinFixes and raffleWinFixes2 keys

Ticket: dt_e43201ec876c. Brief: docs/briefs/BRIEF-flagclean-i3-raffle-fixes-keys.md (branch brief/flagclean-i3-raffle-fixes-keys, sha 44f108cbf64ee8226b04aaaae30aa370a5ec2985).

## Done
- `src/lib/featureFlags.ts`: deleted the `raffleWinFixes` and `raffleWinFixes2` keys (and each one's comment line). Edited with `scripts/safe-edit.py` (two hunks, the second removed a leftover blank line).
- `scripts/flag-expiry.json`: deleted `"raffleWinFixes",` and `"raffleWinFixes2",` from the `grandfathered` list. JSON re-parsed as valid.

## Pre-delete check
- `git grep -n "flags\.raffleWinFixes\|flags\.raffleWinFixes2" -- src` on origin/main: 0 hits. No source reader remains.
- Non-reader mentions left alone (comments and JSON allowlist text, not reads): `src/modules/dancer-app/screens/home/raffleWinModel.ts:50` (comment), `scripts/dancer-area-isolation-allowlist.json:307` (note string).

## Checks
- `node scripts/check-flag-expiry.mjs`: passed (123 flags).
- `npx tsc --noEmit -p .` on the branch head: 0 errors (no errors in touched files).

## Left / not done
- No tests edited, nothing under src/modules/dancer-app/ or src/modules/raffle-win/ touched, other raffle switches untouched, Vercel env vars untouched.
- The `VITE_ENABLE_RAFFLE_WIN_FIXES` and `VITE_ENABLE_RAFFLE_WIN_FIXES2` env vars are not removed from Vercel (out of scope per brief; owner step if wanted).

## Next steps
- Owner review and merge of the PR (worker never merges or approves).
- Optional: remove the two Vercel env vars after merge.
