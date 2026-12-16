# BRIEF: Years dancing ladder W1 (one shared module, the switch, the guard)

Brief-version: 1
Size: 5 files, 300 lines
Design: https://claude.ai/artifact/KtKEZrvxXCzF5CwPe53b6D (FROZEN mockup v7). Spec: docs/briefs/years-dancing/spec/ladder.md (exact px, colours, text) + spec/ladder-mockup.md (the CSS, incl. the .row.on::before tick). Build from the spec numbers, never from a description. Behaviour + decisions S1-S12: docs/briefs/years-dancing/FEATURE.md (read it all first).
Repo: 123constante/bachata-website. Base: origin/main. One PR. Stop after the push and report. Never merge or approve. Everything behind flags.yearsLadder (env VITE_ENABLE_YEARS_LADDER, OFF = today byte-for-byte). Expiry: release + 14 days (saves). No change to partner years. Use HTML entities in JSX, not raw Unicode punctuation. Source files over 2 KB: scripts/safe-edit.py / safe-write.py.

FIRST write docs/handover/years-dancing-w1-INVENTORY.md: every field, state and option of the current Website screens and public page this slice touches (and the admin app readers of dance_started_year), file:line cited, GAPs listed against the mockup spec, ending with a coverage count. Then build.

BUILD:
1. src/lib/featureFlags.ts: add `yearsLadder: import.meta.env.VITE_ENABLE_YEARS_LADDER === 'true',` with the same comment style as pauseUntil ("Years dancing ladder (years-dancing W1). OFF = today. Remove by <release+14d>").
2. NEW src/lib/yearsDancing.ts, pure, no React. Exports: `validStartYear(y: unknown, now?: number): number | null` (integer, 1950..now, else null: junk/future/pre-1950/non-integer/string = null); `yearsAgo(startYear, now?)` (now - year, or null if not valid); `yearsDancingText(startYear, now?)` returns 'Under 1 year' (0), '1 year' (1), 'N years' (2..76), or null when nothing valid (never "0", never "0 years"); `ladderRows(now?)` returns rows N=0..now-1950 as {n, label ('Less than a year' | '1 year ago' | 'N years ago'), year: now-n}; `startYearForRow(n, now?)` = now - n; `rowForStartYear(y, now?)` = n or null when invalid. "now" defaults to the browser year (new Date().getFullYear()), callers may pass the server year; clamp so now never exceeds it.
3. NEW src/lib/__tests__/yearsDancing.test.ts: table-driven: stored 2026/2025/2024/2000/1950 (now 2026) -> Under 1 year / 1 year / 2 years / 26 years / 76 years; 1949, 2027, 2026.5, '2020', null, NaN -> null text and no row; January rollover (same stored year, now+1 -> number grows by one); rows count = now-1950+1 (77 in 2026), first/last labels exact; old stored 4/8 years ago map to rows 4 and 8.
4. NEW scripts/check-years-dancing-formatter.mjs (follow the six rules in docs/ci-guard-notes.md and scripts/check-script-conventions.mjs, read those first; has a self-test canary): fails if any src file except src/lib/yearsDancing.ts (and tests) builds the public years text itself: patterns `'Under 1 year'`, `years === 1 ? 'year'`/`plural(.*'year')` near "dancing", `currentYear - .*dance_started_year`, `getFullYear() - .*years` used for display. Start with an ALLOWLIST of the existing printers that W4 will migrate (list each file:line in the script as "debt, remove in W4"); the check fails on any NEW file. Wire into package.json scripts + the lint chain like its siblings.
5. S3: find the code that treats a stored current year as unanswered (grep dance_started_year across src/modules/person-page and src/modules/dancer-app/public-page for "=== new Date().getFullYear()" style checks; docs/handover/w1-s2-rolepages.md:16 is the note). Behind the flag ON make a stored current year count as answered. If no such code exists in src, say so in the handover with the grep.
Handover docs/handover/years-dancing-w1.md with Verified / Not verified. Tests: npx vitest run src/lib/__tests__/yearsDancing.test.ts plus the new check script run twice (green, then red on a planted violation).

## Files
- src/lib/featureFlags.ts
- src/lib/yearsDancing.ts
- src/lib/__tests__/yearsDancing.test.ts
- scripts/check-years-dancing-formatter.mjs
- package.json

## What main lacks
- extends: no single years-dancing formatter or switch exists; seven printers each format it themselves. -- src/lib/yearsDancing.ts
