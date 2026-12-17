# Handover: first-name web fix round 1 (dt_8fbb4be0c8cd)

Done: `git mv src/lib/firstNameRule.ts src/modules/dancer-app/firstNameRule.ts`; imports updated in Auth.tsx, steps.tsx, PosterSteps.tsx, NeonAuthSteps.tsx and tests/client/firstNameLetter.test.tsx; `firstNameHasLetter` no longer exported. Isolation allow-list untouched. No state changes, so the first round's inventory still holds.

Ran: check-dancer-area-isolation (OK), check-knip (565, baseline 565, PASS), firstNameLetter.test.tsx (28 passed), check:mojibake (clean).

tsc run on e0fe5dd: 0 errors in branch files (25 repo-wide, none in touched files).

Not verified: browser walk (no UI change), the `gate` check (needs a review label, not this worker's).
