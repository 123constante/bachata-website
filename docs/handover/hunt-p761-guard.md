# Handover: hunt P761 guard (dt_92968788d54c)

PR: NOT OPENED. gh pr create is refused (GraphQL) and the task forbids gh api.
Open it from claude/hunt-p761-guard into main, title "fix(organiser): phone Back on a saved draft saves it all (P761)", with the body below.
Both PR body checks (real-data, phone QA) exit 0 on it. Not run: CI jobs other than those named below, and no preview URL.
tsc run on b59f580: 0 errors in branch files.

---

## Summary
P761: on a real phone, Back on a saved draft could still leave with nothing saved.

- **Guard entry decided from history, not a ref.** `pushLeaveGuard()` pushes unless the current entry already is the guard (including one the router has since replaced, so two are never stacked). Used by `CreateStepsV2` and `CreateFlow`.
- **A saved draft is guarded on every step.** The brief's cause was only half of it: from step 2, phone Back returns to the earlier kind-picker route (not this screen's step 1), which drops the screen with no listener. Now it goes to step 1; the next Back saves everything, then My events.
- **A second Back while saving stays on the screen** (the guard goes back on when the save starts).

**Changed test, and why:** `createStepsV2.closeFlush` "second phone back at step 2" expected the press to stay on step 2. That was the dead press the stale guard left behind. It now expects step 1; the `sid`, reload and one-create checks are kept, the `history.length` check is gone (step-to-step Back adds entries).

Preview URL: not available from this sandbox (api.vercel.com is blocked); see the Vercel check on this PR.

## Verified on real data
- Shapes surveyed: draft series by format, counts only (one_off 8, recurring 5, festival 1); no read, write or data shape changes
- Checks run: new real-history tests in kindKeep (the first one failed before the fix); 964 create-flow tests; tsc and typecheck 0 errors; knip, dancer-area isolation and mojibake pass; full unit run 44200 passed, 17 failed in 5 contract/integrity files that fail the same way on main; browser walk at 390x844 against the fake Supabase with the create flags on
- NOT verified: production data; a physical phone

## Phone QA
- Sizes checked: 390x844 (no layout or wording change, so 320 was not re-walked)
- Walked: kind picker, tile, name and date, saved draft, phone Back to step 1, phone Back to My events (programme sent)
- Not verified: a physical phone, Safari swipe back

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAixfWMjmuihmjVzJz
