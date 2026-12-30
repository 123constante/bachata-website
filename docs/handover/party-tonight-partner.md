# Handover: partner step overlay (dt_9120de41227b)

- Done: everything in the brief. Code complete at 9d2bfbe.
- tsc run on 9d2bfbe: 0 errors in branch files.
- Left: the PR description. The bot opens the PR with placeholders; this session could not edit it (gh pr is refused in cloud sessions and the ticket forbids gh api). Paste everything below the line into the PR.
- Git hooks did not run in this sandbox (hook files are not executable there); the checks were run by hand.
- Next: the Tonight page renders PartnerStepOverlay with start="sheet" and backLabel="Back to Tonight". The parent unmounts it on onSaved or onClose.

---

## Summary
- Edit profile has a new "Dance partner" row. It shows what you want ("Looking for a leader for classes"), "Looking for a partner", "Not looking" or "Pick an answer", and opens the sign-up partner step on top of the page.
- The step is a reusable overlay, `screens/partner/PartnerStepOverlay.tsx`, for the Tonight page to use next. It saves only the partner fields.
- Unsaved profile edits survive the step, phone Back, and a reload while the step is open.

## Differences from the mockup and brief
- Toasts do not start with "Saved.": an existing owner-rule test bans that word in the dancer app. The rest of the words are the mockup's.
- Saving a Yes with nothing changed sends no request (CLAUDE.md rule).
- A saved role and kind with no year limits shows as "Any". One retired kind ("Competition prep") is dropped, so it cannot count as a pick nobody can see.
- Sign-up's PosterSteps is untouched. Its footer always says "Continue" and its sheet has no error line, so the overlay hides that footer and draws its own.
- About 650 added lines against the brief's 600.

## For the owner
- The note "Dancers looking for a partner can see you." shows to everyone who is looking, as drawn. Production has 46 looking but 35 visible, so it is not true for about 11 people.

## Verified on real data
- Shapes surveyed: 2026-12-30 prod shapes, counts only: 46 looking, 399 No, 35 visible lookers, 5 looking with no role. Also lookers with no year limits, one retired kind, and one No with answers still saved.
- Checks run: 31 new tests cover those shapes; code review, no important findings; browser walk; per-job table below.
- NOT verified: a real signed-in save against production; bundle size and first-load budgets (the guards cannot measure in this sandbox, the same on main); Lighthouse and doc weight (need a preview).

| CI job | Result here |
|---|---|
| typecheck | tsc 0 errors; rpc-typing and wallclock-brand red, output identical on main |
| unit-tests | 48,230 passed, 17 failed: 12 need a live database key, 5 need a sandbox without TypeScript above the temp folder |
| dancer-area isolation, knip, mojibake, integrity | pass |
| legacy-tables, legacy-program-rpcs, chunk-cycles, build | pass |
| lint:architecture, check:images (strict), lazy-route-css, bundle-budget, first-load-requests | red, output identical on main |
| e2e smoke | 148 passed, 7 failed; the same 7 fail on main |
| e2e p3 | not run |

## Phone QA
- Sizes checked: 390x844 and 320x568, Chromium, mocked server, poster look on
- Walked: every row value, question (yes, no, never answered, failed), sheet (filled, failed), retry, Escape, phone Back, reload with the step open, unsaved edits kept, nothing spills sideways
- Not verified: a real phone; screen reader

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiDqwgRBmn8qPSk1JNn
