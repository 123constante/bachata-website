# BRIEF dancer-restore W5b: "Gig" word on the DJ page

Size: 2 files, 80 lines. Branch: claude/dancer-restore-w5b. Switch: `dancerRestore && personTemplate`; switch off = exactly today. Independent of W5a.

Design: https://claude.ai/artifact/JMCMkgHDDAxwSPNDPNw3VH (frozen; source on this branch)

## Do
1. `template/model.ts` ~line 200 names an unnamed DJ event "Gig". The DJ page must never say "gig" (owner rule). Do NOT edit `template/model.ts` (the old page, switch off, still uses it). In `restore/TeacherDjCards.tsx` `DjCards`, show an unnamed event as "Event" (an event whose name is exactly the fallback `Gig` is the unnamed one).
2. Tests (extend `__tests__/restoreRolePages.test.tsx`): unnamed event shows "Event"; a named event keeps its name; the page text contains no "gig" (case-insensitive) in any DJ state.

## Rules
Read `docs/briefs/BRIEF-dancer-restore-w4.md` "Rules (all dancer-restore briefs)" and obey them. Max 5 files / 400 lines. Never merge. PR body from the template with "## Verified" and "## Not verified". Touch nothing else (no header change).
Done when: `npx vitest run` for touched areas, `npm run typecheck`, `npm run check:dancer-area-isolation`, `node scripts/check-knip.mjs`, `npm run lint` chain.
