# Handover: flag expiry sweep slice 1

Done: `scripts/flag-expiry.json` (137 grandfathered keys, `expires` empty), `scripts/check-flag-expiry.mjs`
(guard, `--list-expired [--today]`, `--self-test`), two package.json scripts, two lint-chain links
(self-test first), `scripts/__tests__/checkFlagExpiry.test.mjs` (node:test, same folder and runner as the
other script tests; vitest does not cover scripts/).

Ran: `check:flag-expiry` and self-test exit 0; new test 5/5; `check-script-conventions` passes
(no allowlist change); `--list-expired` prints `{"today":..,"expired":[],"undated":137}`.

Not run / left: weekly cloud task (later brief). No workflow added, featureFlags.ts untouched.

Lint chain on this branch: 6 links red (check:onboarding-write-doors, check:no-social-word, lint:architecture,
check:rpc-typing, check:wallclock-brand, check:journey-grid). None read files this branch touches (e.g. journey-grid:
a spec not listed in test:e2e; no-social-word: classesTwoDoors.test.tsx); not re-run on a clean main, so "pre-existing" is
inferred, not proven. Both flag-expiry links passed; every link ran. check:mojibake clean.
tsc not run (only .mjs/.json/docs changed).

Fix for PR #3281 red CI (brief flag-expiry-sweep-s1-fix): added `check:flag-expiry:self-test` and `check:flag-expiry` to CHECKS in `scripts/pre-ship.mjs` after `check:rpc-typing` (same order as the lint chain); added `scripts/check-flag-expiry.mjs` to TARGETS in `scripts/prove-entry-point-dispatch.mjs`. `npx vitest run tests/reviewScope.test.ts tests/entryPointCoverage.test.ts tests/lintChain.test.ts`: 3 files, 176 tests pass. `unit-shard` file `newNightGaps.test.tsx` passes locally (15/15) on this branch; not run on a clean main. `npm run check:mojibake`: clean.
