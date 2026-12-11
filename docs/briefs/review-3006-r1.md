# Review website#3006 (read-only review, write one file)

Review PR 123constante/bachata-website#3006 at head 298628023e11002450b0a3e1d01ff48689ed91d1 (branch claude/seo-w1a-title-builder).
Files: app/lib/eventSeoText.ts (new, pure builders), app/lib/eventSeoText.test.ts (new). Not wired in anywhere yet.

Plan: plans/FEATURE-event-titles-data.md in the owner's plans dir is not available to you; the rule is: title style C = "Name | Area, City | Bachata Calendar"; "city stays whenever area stays"; country-only festival titles; description falls back to "Name, Area, City." style.

Check:
1. Title and description rules above are what the code does, for every input shape (null/empty area, null city, country only, very long name, emoji, ellipsis char, diacritics, whitespace).
2. Known hints: buildEventFallbackDescription with no venue gives "Name, Area, City."; NFKC turns the ellipsis char into "..." (is that intended and length-safe?).
3. Truncation never cuts mid-word badly or exceeds the stated limits; no output ever contains "undefined", "null", double separators or trailing separators.
4. Tests assert real outputs (not tautologies); run `npx vitest run app/lib/eventSeoText.test.ts`; mutate two rules and confirm a test fails.
5. Pure: no imports of browser/server-only code, no side effects.

Output: write docs/review/3006-r1.md with verdict PASS / PASS WITH NITS / FAIL, findings by file:line. Do not change app code.
