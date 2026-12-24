# Brief: move the party chat change out of PR 3597

Brief-version: 2

## What main lacks
- changes: party chat change moved out of the batch reads PR -- #3597

## Files
src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx
src/modules/dancer-app/screens/nights/partyChatApi.ts
src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx
tests/batchReadsParty.test.ts
docs/handover/n1-web-screens-pr-body.md

Branch `claude/n1-web-screens` (head 4b5a5d80816a98795902f3358ddc8727e452a65f). Push only there, no force.

CI check `dancer-area-isolation` fails because the party chat change shares the PR with shared screens. It gets its own PR later.

1. `B=$(git merge-base HEAD origin/main)`
2. `git checkout $B -- src/modules/dancer-app/screens/nights/PartyWeekPicker.tsx src/modules/dancer-app/screens/nights/partyChatApi.ts src/modules/dancer-app/screens/nights/__tests__/partyWeekPicker.test.tsx`
3. `git rm tests/batchReadsParty.test.ts docs/handover/n1-web-screens-pr-body.md`
4. Change nothing else. Do not delete, skip or loosen any other test. Do not edit the PR body.

Checks before push: `npm ci --ignore-scripts`; `npx tsc --noEmit -p .`; `npm run check:dancer-area-isolation`; `node scripts/check-knip.mjs`; `npx vitest run tests/batchReads.test.tsx`.

One commit. Report head SHA and check results, then stop.

Size: 5 files, 90 lines

## Six situations
- Signed out: n/a because this restores main code
- No signal: n/a because this restores main code
- Reload or Back: n/a because this restores main code
- Second save: n/a because nothing saves
- Account type: n/a because this restores main code
- Off or not loaded: n/a because there is no switch
