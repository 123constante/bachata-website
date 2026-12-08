# BRIEF: stop held ratings being sent under another account (fix 1 on PR #2933)

Brief-version: 2
Size: 2 files, 50 lines
Repo: bachata-website. Commit on the existing branch `claude/dancer-held-ratings-s3` (head 9ddf1bf90). Do not merge or approve.
Stop after the push and report. Switch stays default OFF. No wording or screen change.

## What main lacks
- extends: a send run keeps going after the signed-in person changes. -- #2933

## Files
1. `src/modules/dancer-app/screens/nights/heldRatings.ts`
2. `src/modules/dancer-app/screens/__tests__/dancerRateS3.test.tsx`

## Change
- `useSendHeldRatings`: if the signed-in user changes (sign-out or another account) while a run is in flight, no
  further entry from the old user's snapshot is sent. Unsent entries are not removed by the run.
- Do not let that stop the new user's own held ratings being sent: check how the `running` lock behaves across the switch.
- A re-run of the effect for the SAME user (StrictMode, re-render) must still not double send, and must not stop the run.

## Tests
- User changes while the first send is pending: the second entry is not sent.
- A newer tap on the same event made while its send is pending survives.
- StrictMode render: exactly one call per entry.
Each new test must fail if the line it guards is removed.

## Checks
The touched test file, `npm run typecheck` (no new errors against main). PR body Verified / Not verified block unchanged
except for what you add.
