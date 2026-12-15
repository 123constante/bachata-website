# BRIEF dancer-restore W5a-fix: styles grouping crash on inherited keys

Size: 2 files, 40 lines
Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; source on this branch)

Work on the EXISTING branch claude/dancer-restore-w5a (PR #3256). Check it out from origin, do not create a new branch or PR.

Independent review found one blocker in `src/modules/person-page/restore/DancerCards.tsx`, `styleFamilies`:
a saved style "constructor" or "__proto__" passes `k in BARE_BACHATA` (inherited key), `BARE_BACHATA[k]` is a function, `cap()` throws, the whole page crashes.

Do exactly:
1. Replace the `k in BARE_BACHATA` check with an own-key check (`Object.hasOwn(BARE_BACHATA, k)`, or build the table as a `Map`). Same for any other lookup table in that function keyed by user text.
2. Make the prefix rule word-bounded: a name is Bachata-prefixed only if lower-cased trimmed name matches `^bachata(\s|$)`; same for salsa `^salsa(\s|$)`. So "Bachatango" and "Salsation" fall to Other dances, not Bachata: "Ngo".
3. Tests in `src/modules/person-page/__tests__/restoreDancerPage.test.tsx`: add rows to the existing table: ['inherited keys', ['constructor', '__proto__', 'toString'], Other dances with Constructor, __proto__ capitalised as the cap rule gives, ToString]; ['word break', ['Bachatango', 'Salsation'], both under Other dances]; ['bare extras', ['Dominican', 'Influence', 'Body movement', 'Shines', 'Technique'], Bachata: Dominican, Influence; Skills: Body movement, Shines, Technique]. Make expected values match the brief rules; the first row must fail on the old code.
4. Do not touch anything else. No new files except an update to docs/handover/dancer-restore-w5a.md (one line: fix done).

Done: vitest src/modules/person-page green, tsc 0 errors in touched files, check:mojibake. Update PR #3256 body only if a section is wrong (labels must stay exact).
