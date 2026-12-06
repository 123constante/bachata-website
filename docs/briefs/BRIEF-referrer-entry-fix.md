# BRIEF: wire referrer capture into the LIVE app entry (Website, follow-up to #2888)

Size: 2 files, 40 lines
Lane: careful (write path). Branch: claude/referrer-entry-fix. Owner "Pro" go-ahead 2026-12-06 (referrer step); this is a bug in what #2888 shipped.

## Why
Found in the flag-on preview walk (Dell, 2026-12-06): with VITE_ENABLE_REFERRER_CAPTURE=true and a google.com referrer, `sessionStorage.bc_entry_referrer` stayed null. Cause: #2888 put `captureEntryReferrer()` in `src/main.tsx`, which is DEAD in production. The live browser entry is `app/entry.client.tsx` (React Router 7; its own header comment says it "carries over every browser-only side effect from src/main.tsx"). The built `entry.client-*.js` has no capture call.

## Build
1. `app/entry.client.tsx`: inside the existing `if (typeof window !== "undefined") {` block, BEFORE the `vite:preloadError` listener, add `if (flags.referrerCapture) captureEntryReferrer();` with imports `captureEntryReferrer` from `@/lib/entryReferrer` and `flags` from `@/lib/featureFlags`. Flag OFF means no call, no storage write: behaviour identical to today. Add a one-line comment saying src/main.tsx also calls it but is dead here.
2. New test `app/entryClientReferrer.test.ts` (vitest): reads `app/entry.client.tsx` as text; asserts the line `if (flags.referrerCapture) captureEntryReferrer();` is present and both imports exist.
3. File-write rule: `app/entry.client.tsx` is over 2 KB, use `scripts/safe-edit.py`.

## Do not
Turn the switch on anywhere. Touch `src/main.tsx`, `src/lib/entryReferrer.ts` or the hook. Add `captureRefCode` to the live entry (it is also missing there; separate open problem, not this PR). Change any screen, copy or CSS.

## Definition of done
Unit test green; `npm run lint` chain; PR body "Verified on real data" block saying honestly: not walked in a browser by the worker, the walk runs after merge on a flag-on preview. Handover: files, test names, Not verified.
