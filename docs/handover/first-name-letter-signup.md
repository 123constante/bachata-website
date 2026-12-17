# First name needs a letter (P497) handover

Done: shared rule `src/lib/firstNameRule.ts` (`/\p{L}/u` on the trimmed name, message "First name needs at least one letter."). Used by Auth.tsx (sign-up gate, details Continue, field error; empty keeps "First name is required."), NameCard, PosterName, NameNeon (empty keeps the disabled button and reason; no-letter disables and shows the new message in the reason slot). Typed text is untouched.
Inventory coverage: 4 screens x 3 states (empty, no letter, valid) = 12 states, 12 handled, 0 GAP. INVENTORY.md not committed.
Tests: tests/client/firstNameLetter.test.tsx (28 pass): 7 situations x 3 cards + rule. Full tests/client: 73 files pass.
tsc (tsconfig.app.json) run: 0 errors in branch files. check:mojibake clean.
Not verified: Auth.tsx has no render test of its own (same helper, covered by the rule test); no 390x844 browser walk; no prod shape survey; no PR opened (gh pr unavailable, gh api forbidden); full pre-ship not run.
