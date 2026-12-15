# BRIEF dancer-restore W6: page font must resolve to the self-hosted Inter

Size: 2 files, 10 lines
Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; its text is Inter at weights 600/700)

New branch from origin/main: claude/dancer-restore-w6-font. One PR. Flag `dancerRestore` stays off in prod; this only changes the restore page.

Problem found in the flag-on walk at 390x844: the restore page text is drawn in a system fallback font, not Inter, so the name, box titles, values and the sign-up question look regular weight where the drawing is bold. Cause: `src/modules/person-page/restore/tokens.ts` line `fonts: { body: 'Inter, system-ui, sans-serif', heading: '"Space Grotesk", Inter, system-ui, sans-serif' }`. The site self-hosts Inter through `@fontsource-variable/inter` (imported in src/main.tsx), whose family name is `Inter Variable`, not `Inter`. Other screens already write `"Inter Variable",Inter,sans-serif`.

Do exactly:
1. In `src/modules/person-page/restore/tokens.ts` change the two font strings to `'"Inter Variable", Inter, system-ui, sans-serif'` (body) and `'"Space Grotesk", "Inter Variable", Inter, system-ui, sans-serif'` (heading). Nothing else in that file.
2. Search `src/modules/person-page/restore/` and its tests for any other hard-coded `Inter` font string or test that pins the old font string; make them use the token / the new string. Do not touch files outside `src/modules/person-page/`.
3. Do not change sizes, weights, colours or text.
4. Add a one-line note to docs/handover/dancer-restore-w5b.md or a new docs/handover/dancer-restore-w6.md: what changed and why.

Done: vitest src/modules/person-page green, tsc 0 errors in touched files, check:mojibake clean. PR body: use the repo template, fill Verified-on-real-data honestly (not verified: 390x844 walk; the owner-side walk is done by the planner).
