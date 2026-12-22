# Handover: sweep VITE_ENABLE_TEACHER_OTHER_CITIES (P471)

PR #3532. Code head: d9e43c3.

## Done
Switch and OFF paths deleted (brief files 1-7), plus teachersCity.matrix.test.tsx (inactive-city note expectation).

## Ran
- grep for the switch outside docs/: nothing.
- check-flag-expiry: exit 0. Teachers-related tests: 292/292. tsc run on d9e43c3: 0 errors. npm run build (after npm ci): ok.
- check:mojibake, check-knip: pass. code-review (low): no findings.
- 390x844 walk, local dev against production data with browser writes blocked: ok.
- eslint on Teachers.tsx reports 3 memoization errors; origin/main reports 3 errors too.

## Not done / not verified
- Full unit suite did not finish locally (timed out at about 9 min). The one failing file seen, tests/integrityCouldNotRun.test.ts, is not among the changed files; not checked against main.
- PR body NOT updated: gh pr edit is refused here and the task forbids gh api. CI checks on the body will stay red until it is pasted (below).
- CI results not read. Vercel preview not opened (no URL; api.vercel.com blocked).
- Optional: remove VITE_ENABLE_TEACHER_OTHER_CITIES from Vercel env (not touched).

## PR body to paste into #3532
```
## Summary
Sweeps the switch VITE_ENABLE_TEACHER_OTHER_CITIES (P471), ON in production since 2026-12-15. The switch and its OFF paths are deleted; the page behaves as it did with the switch ON.
One file beyond the brief: teachersCity.matrix.test.tsx expected the old switch-off note for an inactive city.

## Verified on real data
- Shapes surveyed: read-only counts from the two list RPCs: London 51 teachers, other cities 35 across 8 cities, none missing photo or city.
- Checks run: Teachers-related tests 292/292; tsc 0 errors; npm run build; check-flag-expiry; check:mojibake; check-knip; browser walk at 390x844 against production data (writes blocked).
- NOT verified: the full unit suite did not finish locally; Vercel preview not opened; photos blocked by this session's network policy.

## Phone QA
- Sizes checked: 390x844
- Walked: /city/london-gb/teachers, /city/madrid-es/teachers, unknown city slug: 86 cards, London and Other cities headings, correct notes, no sideways scroll, no page errors.
- Not verified: real phone; Vercel preview.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAX91teJoWmZduA3Ea
```
