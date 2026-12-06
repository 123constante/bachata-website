# Handover: referrer-entry-fix

Files: app/entry.client.tsx (flag-gated captureEntryReferrer call + 2 imports), app/entryClientReferrer.test.ts (new).
Tests: "calls captureEntryReferrer behind the flag", "imports captureEntryReferrer and flags" (green).
Checks: typecheck 0 errors in branch files; check:mojibake clean.
Not verified: no browser walk (runs after merge on a flag-on preview); full lint chain and pre-ship not run; PR not opened (worker may not use gh api).
