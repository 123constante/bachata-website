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
