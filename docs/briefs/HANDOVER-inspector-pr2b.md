# HANDOVER: inspector PR 2b

Done: assertGotoPath rejects control chars, whitespace, `@`, `%2f`, `%5c`, `..` segments; DESTRUCTIVE widened (cancel\s+event|order|ticket|booking, void, deactivate, disconnect); Stripe block moved to page.context().route; 7 new test cases.

Verified: new cases ran against unfixed code first: 2 test groups failed (goto hardening, destructive widening); after the fix vitest 16/16 pass. eslint on touched files clean. check:mojibake clean. tsc run on branch head: 0 errors in branch files.

Not verified: npm run lint (full chain), npm run pre-ship, PR checks, browser run of inspect.spec.ts. PR not opened (gh pr is refused here): open from claude/inspector-pr2b; docs/tests-only so delete the Phone QA section.
