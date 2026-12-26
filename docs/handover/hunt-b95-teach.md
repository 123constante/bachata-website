# Handover: hunt-b95-teach

- Code complete and pushed. **No PR is open**: the brief (#3726) forbids `gh api`, the only way to open one from this cloud session.
- Next: open a PR into `main` titled "fix: failed teacher requests are not 'no requests' (B95)" with the body below, then read CI.

---

## Summary
A failed read of teacher requests is no longer shown as "no requests" (B95).

- `myTeachRequests` and `organiserTeachRequests` now throw on an error or a non-list reply.
- "I&rsquo;m teaching this" is not offered while the state is unknown. A failed read shows "Try again"; a failed Undo says so; a successful Undo stays undone even if the reload fails.
- Organiser Home shows a retry line instead of hiding waiting requests. Rows already on screen stay.
- The normal state is unchanged.

## Verified on real data
- Shapes surveyed (read-only, counts): none, no database access used in this run
- Checks run: new tests in `r4HomeTeachRequests.test.tsx` (3 failed before the fix); 35 r4Home and schedule block test files, 398 passed; typecheck and eslint on changed files exit 0; unit tests and full lint run in GitHub CI
- NOT verified: real RPC replies (an empty result is assumed to be `[]`, not null), browser walk, a real phone

## Phone QA
- Sizes checked: none in a browser (component tests only, not 390x844)
- Walked: nothing
- Not verified: layout of the retry lines on a phone

Brief: #3726
