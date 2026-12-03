# Teacher and DJ dashboard rebuild: owner decisions, 2026-12-03

Options page: https://claude.ai/artifact/1kvwueJYGw3NqLuMpVKsqT
Research: docs/research/performer-dashboards-2026-12-03.md (in the main folder, untracked)

Owner taps (all the recommended option):

1. Big number = events coming up. Each event counts once; a weekly series is 1.
2. One orange button = "Share my page", always. "Edit details" becomes a quiet text link.
3. Details count = nudge only when a required detail is missing (orange note at top); when complete, one small grey "7 of 7 details" line. No bar.

Why: the screen mixes a white header with a dark body (`AreaFrame.tsx`, `org-theme`), which `.claude/rules/dashboard-look.md` forbids. Both roles share `RoleAreaPage.tsx`, so one change covers both.

Real shapes (prod, counts only): 43 teachers and 17 DJs have upcoming line-ups; 37 of 43 teachers and 11 of 17 DJs are on one series; max 3 series (teacher) and 4 (DJ); one teacher has 105 upcoming dates, one DJ 170. 15 of 32 teachers have no styles, 12 of 27 DJs have no genres.

Open for the mockup step: what "Share my page" does (needs the person's public page URL), the "See all" destination, and the empty state.

Status: METHOD step 4 done. Next: situations and failures list, plan check, mockup, then the owner says "build this". No code change before that.
