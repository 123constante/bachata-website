# Handover: top nav v2 W3 fix1 (PR #2567)

Done: F1 (rows use `replace`), F2 (real BrowserRouter row-tap tests, person + event; both FAIL on the previous head: history grew a dead step), F3 (HeaderSearch focus test, navV2 x phone/computer), F4 (dismissing guard, two fast X = one history.back), F5 (entry removed once if open goes false elsewhere), F6 (pushState keeps router state), F7 (hint stop observed via clearInterval + no advance after 10 s), F8 (dead skipFocus branch removed), X is 44px with navV2 on (h-8 w-8 off).

Checks: vitest src/components/search 22/22; GlobalHeader* + accountRouting 138/138; check:mojibake clean; tsc -p tsconfig.app.json: 0 errors in src/components/search.

Not verified: 390x844 browser walk (no local navV2 browser walk done in this cloud run), F6 network-panel loader refetch check, Vercel preview, CI jobs. PR #2567 body NOT updated (gh api barred): owner/orchestrator should add a "fix1" line listing F1-F8 + X size and the Not verified list above, then run both body check scripts.
